# Deploy runbook — Confidential Rummy to Sepolia + Vercel

**Who does this:** Umar, on his laptop (needs his wallet + his accounts). An agent cannot do it: Sepolia deploy needs a private key / wallet signature, Vercel deploy needs his login.
**Time:** ~1–1.5h if everything works first try; budget 2h. Do it **by Sat Dec 12** so the video can show the live game.

## 0. Prerequisites (free, no real money)

- Node ≥ 20, npm, git.
- MetaMask (or any EVM wallet) with a Sepolia network entry.
- Sepolia test ETH (free): https://www.alchemy.com/faucets/ethereum-sepolia or https://sepoliafaucet.com — ~0.05 ETH is plenty (testnet gas only).
- The repo: this folder (`~/workspace/zama-s5/confidential-rummy/`). Push it to GitHub first (public repo — S4 winners were all open-sourced).

## 1. Contract — install + test (laptop)

```bash
cd confidential-rummy
npm install --legacy-peer-deps
npx hardhat compile
npx hardhat test        # expect: 4 passing
```

## 2. Secrets — Hardhat keystore (never a committed .env)

```bash
npx hardhat vars set MNEMONIC          # paste your wallet's 12-word mnemonic
npx hardhat vars set INFURA_API_KEY    # free Infura key (or skip: config falls back to publicnode RPC)
npx hardhat vars set ETHERSCAN_API_KEY # optional, for verification
```

Never paste a mnemonic/seed into chat, WhatsApp, or any file. If `hardhat vars` asks, it stores them in Hardhat's local keystore, not in the repo.

## 3. Deploy to Sepolia

```bash
npx hardhat run scripts/deploy.ts --network sepolia
# -> ConfidentialRummy deployed to: 0x...
npx hardhat verify --network sepolia <ADDRESS>   # optional but recommended
```

Copy the address. Check it on https://sepolia.etherscan.io/address/<ADDRESS>.

## 4. Full-game manual test on Sepolia (REQUIRED before the video)

You need a second wallet/address for player 2 (a second MetaMask account works — fund it with Sepolia ETH too).

1. Player 1: create game → note the gameId (from the `GameCreated` event / `gameCount`).
2. Player 2: join + start. Both players: read your hand via the frontend (user-decrypt — only you see your cards).
3. Play turns: draw / claim melds. After each `claimMeld`, wait for the relayer public-decrypt (a few seconds), then `finalizeMeld` with the shown result.
4. Play to 2 melds → `GameWon` event. Then `revealHands` → verify both hands decrypt publicly on Etherscan/relayer.
5. Record the tx hashes + contract address — they go in the submission form and the video.

**If a step fails:** stop, copy the exact error, and tell the agent — do not guess a fix on the live contract. The mock tests all pass, so a Sepolia failure is almost certainly a relayer/RPC issue, not contract logic.

## 5. Frontend — Vercel deploy

```bash
cd frontend
npm install
cp .env.example .env.local
# edit .env.local: NEXT_PUBLIC_CONTRACT_ADDRESS=<address from step 3>
npm run build && npm run dev     # local check: http://localhost:3000
```

Then deploy (Vercel dashboard → import the GitHub repo → set the same env var → deploy), or:

```bash
npx vercel --prod   # if Vercel CLI is already logged in as you
```

Verify in a private window: demo mode loads, wallet connect works on Sepolia, a game can be created. The demo URL goes in the submission form.

## 6. After deploy — fill in

- `README.md` status line: contract address + frontend URL.
- `SUBMISSION-CHECKLIST.md`: tick deploy boxes, paste the real addresses.
- Then: record the video (VIDEO-SCRIPT.md), post the X thread (X-POST.md), file the form (needs your final GO).
