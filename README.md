# Confidential Rummy — Zama Developer Program Season 5

**A 2-player Rummy game where every hand is encrypted with Fully Homomorphic Encryption (Zama FHEVM, Sepolia testnet).**

Neither player — nor anyone reading the blockchain — can see the other's cards until the end-of-game reveal. The draw is on-chain encrypted randomness, so anyone can verify a draw happened and nobody can spy on what was drawn.

- **Season:** Zama Developer Program Mainnet S5 — Confidential Gaming
- **Prize:** 5,000 cUSDT total (1st 2,500 / 2nd 1,500 / 3rd 1,000)
- **Deadline:** Mon Dec 14, 2026, 23:59 AOE (= Tue Dec 15, 4:59 PM PKT / 3:59 AM PT)
- **Official page:** https://www.zama.org/post/zama-developer-program-mainnet-season-5-confidential-gaming
- **Submission form:** https://forms.zama.org/zama-developer-program-mainnet-season-5-confidential-gaming
- **Status:** contract compiles, 4/4 mock-FHEVM tests pass. Repo public: https://github.com/umarshareef0165-netizen/confidential-rummy. Frontend LIVE: https://confidential-rummy.vercel.app/ (demo mode, honestly labelled). **NOT yet deployed to Sepolia** — that needs Umar's wallet (see DEPLOY.md).

## Why confidentiality is load-bearing (not a garnish)

On a transparent chain, Rummy is unplayable: every hand is public, so the game is over before it starts. Here the hidden information IS the game:

| What | Where it lives | Who can see it |
|---|---|---|
| Each card (rank + suit) | `euint8` on-chain | Only its owner, via user-decryption (EIP-712) |
| The draw | `FHE.randEuint8` on-chain | Nobody — the coprocessor draws encrypted randomness; the event log proves a draw happened |
| Meld claim | 3 slot indices only (never card values) | Everyone sees *which slots* were claimed, never *what they are* |
| Meld verdict | `ebool`, made publicly decryptable | Everyone — the yes/no is public, the cards stay secret |
| Hands at game end | `revealHands()` marks all cards publicly decryptable | Everyone — the reveal is the verification moment |

## How a game flows

1. Player 1 `createGame()`, Player 2 `joinGame(id)`, either `startGame(id)` — the contract deals 7 encrypted cards each from `FHE.randEuint8` (no off-chain dealer).
2. Turns alternate. On your turn: `drawCard()` (hand 7 → 8, encrypted draw) **or** `claimMeld(id, i, j, k)` (3 slots).
3. The contract checks the meld **on encrypted data**: set (same rank) or run (same suit, ranks n, n+1, n+2). Only the boolean result is publicly decrypted via the relayer; the player then calls `finalizeMeld(id, i, j, k, wasValid)` to count it. An invalid claim costs the turn (no free guessing).
4. First to 2 melds wins (`GameWon`). Either player calls `revealHands(id)` — every card becomes publicly decryptable so anyone can verify the winner's hand.

## Architecture

```
confidential-rummy/
├── contracts/ConfidentialRummy.sol   # FHEVM 0.11.1, Solidity 0.8.27, ZamaEthereumConfig
├── test/ConfidentialRummy.ts         # 4 mock-FHEVM tests (see below)
├── scripts/deploy.ts                 # Sepolia deploy
├── hardhat.config.ts                 # Hardhat 2.28.6, Cancun, Sepolia via `hardhat vars`
├── frontend/                         # Next.js 14 + @zama-fhe/relayer-sdk 0.4.1
│   ├── lib/fhe.ts                    # wallet connect, user/public decrypt, contract calls
│   ├── lib/demo.ts                   # honest local simulation (labelled in the UI)
│   ├── components/GameBoard.tsx      # demo mode + Sepolia mode
│   └── app/                          # page, layout, styles
├── DEPLOY.md                         # exact laptop commands (Sepolia + Vercel)
├── VIDEO-SCRIPT.md                   # 3-min real-person pitch script (Umar records)
├── X-POST.md                         # X thread text
└── SUBMISSION-CHECKLIST.md           # filing checklist (needs his GO)
```

## Toolchain (pinned, verified Dec 11, 2026)

Solidity 0.8.27 · `@fhevm/solidity` **0.11.1** · `@fhevm/hardhat-plugin` **0.4.2** · `@zama-fhe/relayer-sdk` **0.4.1** (exact) · Hardhat 2.28.6 · ethers 6.16 · Node ≥ 20. All pins were read from the installed packages and the S5 starter-template lineage (a fellow S5 entry, Shadow Fleet, uses the identical pins).

## Run locally

```bash
cd confidential-rummy
npm install --legacy-peer-deps
npx hardhat compile          # compiles
npx hardhat test             # 4 passing (mock FHEVM — no Sepolia needed)
cd frontend && npm install && npm run build && npm run dev   # http://localhost:3000
```

The frontend opens in **Demo Mode**: a clearly-labelled local simulation (bot opponent) so the flow can be tried without a wallet. Real FHE only happens in Sepolia mode after the contract is deployed.

## Tests (mock FHEVM, run Dec 11, 2026 — 4/4 passing)

1. **create / join guards** — can't play yourself, can't start before player 2 joins.
2. **Deal** — 7 encrypted cards each; owner decrypts ranks 0–12, suits 0–3; turn = player 1.
3. **Draw + meld round-trip** — claim any 3 slots; the publicly-decrypted verdict matches the verdict computed from the decrypted ground-truth hand; `finalizeMeld` counts it iff valid; turn passes; draw grows hand 7 → 8.
4. **Turn + pending-meld guards** — out-of-turn draw reverts; no move while a meld awaits finalization; wrong slots on finalize revert; reveal before finish reverts.

Tests are deterministic for ANY random deal: expected meld validity is computed from the decrypted hand, not assumed.

## Honest limits (v1 — stated in the submission, not hidden)

1. **Draws are with replacement.** Two players can in principle be dealt the same rank+suit. A duplicate-free deck needs an on-chain permutation over encrypted values — out of scope for this window. Next step: encrypted deck shuffle with uniqueness proofs.
2. **Rank distribution has a tiny modulo bias.** `FHE.randEuint8` bounds must be powers of two, so rank = `rand(0..255) mod 13`: ranks 0–8 occur 20/256, ranks 9–12 occur 19/256. Unbiased rejection sampling would need a decryption round-trip per card.
3. **`finalizeMeld` trusts the caller to report the public-decryption result honestly.** The `wasValid` boolean is publicly decryptable through the relayer, so a lie is immediately visible to anyone who checks the handle — but the contract does not verify the KMS signature on-chain in v1. Strict version: an on-chain decryption callback with signature verification (named next step).
4. **Runs must be submitted in rank order** (the UI sorts the 3 selected slots by rank before submitting).
5. **Frontend Sepolia wiring is written from the documented SDK pattern and type-checked against the installed SDK** (`generateKeypair → createEIP712 → signTypedData → userDecrypt`, `publicDecrypt`), but has **not yet been run against Sepolia** — that needs a wallet + deployed contract (DEPLOY.md §4).

## S4 winner pattern applied

S4 winners (SaveTogether, CachePot, confipool) rebuilt a KNOWN real product with confidentiality as the load-bearing feature, deployed on Sepolia, open-sourced, live prototype + frontend. Confidential Rummy does the same for a known real game: Rummy only works if hands are hidden, and FHE is what hides them.
