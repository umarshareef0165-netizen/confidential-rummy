"use client";
import { useEffect, useState } from "react";
import {
  cardLabel,
  decryptMyHand,
  getContract,
  connectWallet,
  publicDecryptBool,
  publicDecryptCards,
  CONTRACT_ADDRESS,
  type Card,
} from "../lib/fhe";
import { newDemoGame, demoDraw, demoClaimMeld, demoBotMove, type DemoState } from "../lib/demo";
import { ethers } from "ethers";

type Mode = "demo" | "sepolia";

export default function GameBoard() {
  const [mode, setMode] = useState<Mode>("demo");
  const [demo, setDemo] = useState<DemoState>(() => newDemoGame());
  const [selected, setSelected] = useState<number[]>([]);
  // Sepolia state
  const [address, setAddress] = useState("");
  const [signer, setSigner] = useState<ethers.Signer | null>(null);
  const [gameId, setGameId] = useState("");
  const [myHand, setMyHand] = useState<Card[]>([]);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  // Bot moves after the player in demo mode.
  useEffect(() => {
    if (mode !== "demo" || demo.turn !== "bot" || demo.winner) return;
    const t = setTimeout(() => setDemo((s) => demoBotMove(s)), 900);
    return () => clearTimeout(t);
  }, [demo, mode]);

  const toggleSelect = (idx: number) => {
    setSelected((prev) =>
      prev.includes(idx) ? prev.filter((x) => x !== idx) : prev.length >= 3 ? prev : [...prev, idx],
    );
  };

  const onDemoDraw = () => {
    setDemo((s) => demoDraw(s));
    setSelected([]);
  };
  const onDemoMeld = () => {
    if (selected.length !== 3) return;
    setDemo((s) => demoClaimMeld(s, [selected[0], selected[1], selected[2]]));
    setSelected([]);
  };

  const onConnect = async () => {
    try {
      const { address: addr } = await connectWallet();
      const provider = new ethers.BrowserProvider(
        (window as unknown as { ethereum: ethers.Eip1193Provider }).ethereum,
      );
      setSigner(await provider.getSigner());
      setAddress(addr);
      setMode("sepolia");
      setStatus(`Connected as ${addr.slice(0, 6)}…${addr.slice(-4)} on Sepolia.`);
    } catch (e) {
      setStatus(`Wallet error: ${(e as Error).message}`);
    }
  };

  const refreshHand = async (id: string) => {
    if (!signer) return;
    const contract = getContract(signer);
    const [ranks, suits, melded] = await contract.getHandHandles(BigInt(id), address);
    const cards = await decryptMyHand(CONTRACT_ADDRESS, address, ranks, suits, melded, signer);
    setMyHand(cards);
  };

  const run = async (fn: () => Promise<unknown>, msg: string) => {
    setBusy(true);
    setStatus(msg);
    try {
      await fn();
    } catch (e) {
      setStatus(`Error: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  const onCreate = async () => {
    if (!signer) return;
    await run(async () => {
      const contract = getContract(signer);
      const tx = await contract.createGame();
      const receipt = await tx.wait();
      const id = receipt.logs.length ? "see GameCreated event" : "?";
      setStatus(`Game created (tx ${tx.hash}). Note the gameId from the event, then share it with your opponent. ${id}`);
    }, "Creating game…");
  };

  const onJoinStart = async () => {
    if (!signer || !gameId) return;
    await run(async () => {
      const contract = getContract(signer);
      await (await contract.joinGame(BigInt(gameId))).wait();
      await (await contract.startGame(BigInt(gameId))).wait();
      await refreshHand(gameId);
      setStatus(`Game ${gameId} started — 7 encrypted cards dealt. Only you can decrypt your hand.`);
    }, "Joining and dealing…");
  };

  const onDraw = async () => {
    if (!signer || !gameId) return;
    await run(async () => {
      const contract = getContract(signer);
      await (await contract.drawCard(BigInt(gameId))).wait();
      await refreshHand(gameId);
      setStatus("Drew an encrypted card.");
    }, "Drawing…");
  };

  const onClaim = async () => {
    if (!signer || !gameId || selected.length !== 3) return;
    await run(async () => {
      const contract = getContract(signer);
      const [a, b, c] = [...selected].sort((x, y) => myHand[x].rank - myHand[y].rank);
      await (await contract.claimMeld(BigInt(gameId), a, b, c)).wait();
      const handle = await contract.lastMeldHandle(BigInt(gameId));
      const valid = await publicDecryptBool(handle);
      await (await contract.finalizeMeld(BigInt(gameId), a, b, c, valid)).wait();
      await refreshHand(gameId);
      setStatus(valid ? "Meld VALID — counted!" : "Meld invalid — turn passed.");
    }, "Claiming meld (on-chain FHE check + public decrypt)…");
  };

  const onReveal = async () => {
    if (!signer || !gameId) return;
    await run(async () => {
      const contract = getContract(signer);
      await (await contract.revealHands(BigInt(gameId))).wait();
      const [ranks, suits] = await contract.getHandHandles(BigInt(gameId), address);
      const values = await publicDecryptCards([...ranks, ...suits]);
      setStatus(`Hands revealed — your cards (publicly decrypted): ${values.slice(0, ranks.length).map((r, s) => `${["A","2","3","4","5","6","7","8","9","10","J","Q","K"][r]}${["♠","♥","♦","♣"][values[ranks.length + s]]}`).join(", ")}`);
    }, "Revealing hands…");
  };

  const hand = mode === "demo" ? demo.yourHand : myHand;
  const melds = mode === "demo" ? demo.yourMelds : null;

  return (
    <div>
      <div className="banner">
        {mode === "demo" ? (
          <>DEMO MODE — simulated cards in your browser, NOT real FHE. Real confidentiality only happens on Sepolia (connect a wallet below).</>
        ) : (
          <>SEPOLIA MODE — real FHEVM. Your hand is encrypted on-chain; only you can decrypt it.</>
        )}
      </div>

      <div className="row">
        <button onClick={() => setMode("demo")} disabled={mode === "demo"}>Demo mode</button>
        <button onClick={onConnect} disabled={busy}>Connect wallet (Sepolia)</button>
        {address && <span className="addr">{address.slice(0, 6)}…{address.slice(-4)}</span>}
      </div>

      {mode === "sepolia" && (
        <div className="panel">
          <input value={gameId} onChange={(e) => setGameId(e.target.value)} placeholder="Game ID (number)" />
          <div className="row">
            <button onClick={onCreate} disabled={busy || !signer}>Create game</button>
            <button onClick={onJoinStart} disabled={busy || !signer || !gameId}>Join + deal</button>
            <button onClick={onDraw} disabled={busy || !signer || !gameId}>Draw card</button>
            <button onClick={onClaim} disabled={busy || !signer || !gameId || selected.length !== 3}>Claim meld (3 selected)</button>
            <button onClick={onReveal} disabled={busy || !signer || !gameId}>Reveal hands</button>
            <button onClick={() => refreshHand(gameId)} disabled={busy || !signer || !gameId}>Refresh hand</button>
          </div>
          <p className="status">{status}</p>
          {!CONTRACT_ADDRESS && <p className="warn">Contract not deployed yet — set NEXT_PUBLIC_CONTRACT_ADDRESS in .env.local after the Sepolia deploy.</p>}
        </div>
      )}

      {mode === "demo" && (
        <div className="panel">
          <p>First to 2 melds wins. A meld is 3 cards: same rank (set) or same suit in sequence (run). Select 3 cards, then claim.</p>
          <p>Melds: you {demo.yourMelds}/2 · bot {demo.botMelds}/2 · Turn: {demo.turn === "you" ? "you" : "bot…"}</p>
          {demo.winner && <p className="win">{demo.winner === "you" ? "You win!" : "Bot wins."} <button onClick={() => { setDemo(newDemoGame()); setSelected([]); }}>Play again</button></p>}
          <div className="row">
            <button onClick={onDemoDraw} disabled={demo.turn !== "you" || !!demo.winner || demo.yourHand.length >= 8}>Draw card</button>
            <button onClick={onDemoMeld} disabled={demo.turn !== "you" || !!demo.winner || selected.length !== 3}>Claim meld (3 selected)</button>
            <button onClick={() => { setDemo(newDemoGame()); setSelected([]); }}>New game</button>
          </div>
          <ul className="log">{demo.log.slice(-4).map((l, i) => <li key={i}>{l}</li>)}</ul>
        </div>
      )}

      <h2>{mode === "demo" ? "Your hand (simulated)" : "Your hand (decrypted — only you see this)"}</h2>
      <div className="hand">
        {hand.length === 0 && <p className="muted">{mode === "demo" ? "Dealing…" : "No cards yet — create/join a game and deal."}</p>}
        {hand.map((c, idx) => (
          <button
            key={idx}
            className={`card ${selected.includes(idx) ? "sel" : ""} ${c.melded ? "melded" : ""} ${(c.suit === 1 || c.suit === 2) ? "red" : ""}`}
            onClick={() => toggleSelect(idx)}
            disabled={c.melded}
          >
            {cardLabel(c)}
            {c.melded && <span> ✓</span>}
          </button>
        ))}
      </div>
      <p className="muted">Opponent&apos;s hand: 7 face-down cards — never visible until the end-of-game reveal. In Sepolia mode they are FHE-encrypted on-chain; in demo mode they are hidden by the UI.</p>
      <div className="hand">
        {Array.from({ length: 7 }).map((_, i) => (
          <span key={i} className="card back">🂠</span>
        ))}
      </div>
      {mode === "demo" && demo.revealed === false && demo.winner && (
        <p className="muted">Bot&apos;s hand (revealed at game end): {demo.botHand.map(cardLabel).join(", ")}</p>
      )}
    </div>
  );
}
