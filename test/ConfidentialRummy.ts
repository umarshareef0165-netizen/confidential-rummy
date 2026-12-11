import { FhevmType } from "@fhevm/hardhat-plugin";
import { expect } from "chai";
import { ethers } from "ethers";
import * as hre from "hardhat";

// Hands are dealt from on-chain encrypted randomness, so no test can assume
// a particular hand. Every assertion below is computed from the DECRYPTED
// ground truth of the actual dealt hand — the test is deterministic for any
// random deal. The full-game win path (2 melds -> GameWon) is verified
// manually on Sepolia per DEPLOY.md, because reaching 2 melds needs luck.

async function deployFixture() {
  const [alice, bob] = await hre.ethers.getSigners();
  const factory = await hre.ethers.getContractFactory("ConfidentialRummy");
  const contract = await factory.connect(alice).deploy();
  await contract.waitForDeployment();
  await hre.fhevm.assertCoprocessorInitialized(contract, "ConfidentialRummy");
  return { contract, address: await contract.getAddress(), alice, bob };
}

type Card = { rank: number; suit: number };

async function decryptHand(contract: any, address: string, player: any): Promise<Card[]> {
  const [rankHandles, suitHandles] = await contract.getHandHandles(0, player.address);
  const cards: Card[] = [];
  for (let s = 0; s < rankHandles.length; s++) {
    const rank = await hre.fhevm.userDecryptEuint(
      FhevmType.euint8,
      rankHandles[s],
      address,
      player as unknown as ethers.Signer,
    );
    const suit = await hre.fhevm.userDecryptEuint(
      FhevmType.euint8,
      suitHandles[s],
      address,
      player as unknown as ethers.Signer,
    );
    cards.push({ rank: Number(rank), suit: Number(suit) });
  }
  return cards;
}

function isSet(a: Card, b: Card, c: Card): boolean {
  return a.rank === b.rank && b.rank === c.rank;
}
function isRun(a: Card, b: Card, c: Card): boolean {
  // Contract checks submitted order: ranks n, n+1, n+2, same suit.
  const sorted = [a, b, c].sort((x, y) => x.rank - y.rank);
  return (
    sorted[0].suit === sorted[1].suit &&
    sorted[1].suit === sorted[2].suit &&
    sorted[1].rank === sorted[0].rank + 1 &&
    sorted[2].rank === sorted[0].rank + 2
  );
}
function findTriple(cards: Card[]): [number, number, number] {
  for (let i = 0; i < cards.length; i++)
    for (let j = i + 1; j < cards.length; j++)
      for (let k = j + 1; k < cards.length; k++) {
        const [a, b, c] = [cards[i], cards[j], cards[k]];
        if (isSet(a, b, c)) return [i, j, k];
        const sorted = [a, b, c].sort((x, y) => x.rank - y.rank);
        if (isRun(sorted[0], sorted[1], sorted[2])) {
          // submit in rank order so the contract's consecutive check passes
          const idx = [i, j, k].sort((p, q) => cards[p].rank - cards[q].rank);
          return [idx[0], idx[1], idx[2]];
        }
      }
  return [0, 1, 2]; // no meld in hand: claim an invalid triple on purpose
}

describe("ConfidentialRummy", function () {
  it("create / join guards", async function () {
    const { contract, alice, bob } = await deployFixture();
    await (await contract.connect(alice).createGame()).wait();
    await expect(contract.connect(alice).joinGame(0)).to.be.revertedWith("cannot play yourself");
    await expect(contract.connect(alice).startGame(0)).to.be.revertedWith("waiting for player 2");
    await (await contract.connect(bob).joinGame(0)).wait();
    const g = await contract.getGame(0);
    expect(g.player1).to.eq(alice.address);
    expect(g.player2).to.eq(bob.address);
    expect(Number(g.state)).to.eq(0); // Waiting
  });

  it("deals 7 encrypted cards each; only the owner can decrypt their hand", async function () {
    const { contract, address, alice, bob } = await deployFixture();
    await (await contract.connect(alice).createGame()).wait();
    await (await contract.connect(bob).joinGame(0)).wait();
    await (await contract.connect(alice).startGame(0)).wait();

    const aliceCards = await decryptHand(contract, address, alice);
    const bobCards = await decryptHand(contract, address, bob);
    expect(aliceCards).to.have.length(7);
    expect(bobCards).to.have.length(7);
    for (const c of [...aliceCards, ...bobCards]) {
      expect(c.rank).to.be.within(0, 12);
      expect(c.suit).to.be.within(0, 3);
    }
    const g = await contract.getGame(0);
    expect(Number(g.state)).to.eq(1); // Playing
    expect(g.turn).to.eq(alice.address);
  });

  it("draw + meld claim round-trip matches decrypted ground truth", async function () {
    const { contract, address, alice, bob } = await deployFixture();
    await (await contract.connect(alice).createGame()).wait();
    await (await contract.connect(bob).joinGame(0)).wait();
    await (await contract.connect(alice).startGame(0)).wait();

    // Alice draws (turn -> Bob), then Bob draws is out of order; instead:
    // Alice claims a meld first (her turn), then Bob draws.
    const aliceCards = await decryptHand(contract, address, alice);
    const [i, j, k] = findTriple(aliceCards);
    const expectedValid =
      isSet(aliceCards[i], aliceCards[j], aliceCards[k]) ||
      isRun(aliceCards[i], aliceCards[j], aliceCards[k]);

    await (await contract.connect(alice).claimMeld(0, i, j, k)).wait();
    const handle = await contract.lastMeldHandle(0);
    const decryptedValid = await hre.fhevm.publicDecryptEbool(handle);
    expect(decryptedValid).to.eq(expectedValid);

    await (await contract.connect(alice).finalizeMeld(0, i, j, k, decryptedValid)).wait();
    const g = await contract.getGame(0);
    expect(Number(g.melds1)).to.eq(expectedValid ? 1 : 0);
    expect(g.turn).to.eq(bob.address);

    // Bob draws: hand 7 -> 8, turn back to Alice.
    await (await contract.connect(bob).drawCard(0)).wait();
    const [, , , size] = await contract.getHandHandles(0, bob.address);
    expect(size).to.eq(8);
    const g2 = await contract.getGame(0);
    expect(g2.turn).to.eq(alice.address);
  });

  it("turn + pending-meld guards", async function () {
    const { contract, alice, bob } = await deployFixture();
    await (await contract.connect(alice).createGame()).wait();
    await (await contract.connect(bob).joinGame(0)).wait();
    await (await contract.connect(alice).startGame(0)).wait();

    await expect(contract.connect(bob).drawCard(0)).to.be.revertedWith("not your turn");
    await (await contract.connect(alice).claimMeld(0, 0, 1, 2)).wait();
    // While a meld awaits finalization, no other move is possible.
    await expect(contract.connect(bob).drawCard(0)).to.be.revertedWith("finalize pending meld first");
    await expect(contract.connect(alice).finalizeMeld(0, 0, 1, 3, false)).to.be.revertedWith(
      "slots must match the claim",
    );
    await (await contract.connect(alice).finalizeMeld(0, 0, 1, 2, false)).wait();
    await expect(contract.connect(alice).revealHands(0)).to.be.revertedWith("game not finished");
  });
});
