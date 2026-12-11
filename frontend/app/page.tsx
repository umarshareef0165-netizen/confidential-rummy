import dynamic from "next/dynamic";

// The board imports the Zama relayer SDK, which touches browser globals
// (`self`) at import time — it can only render on the client.
const GameBoard = dynamic(() => import("../components/GameBoard"), { ssr: false });

export default function Home() {
  return (
    <main>
      <h1>Confidential Rummy</h1>
      <p>
        2-player Rummy where every hand is encrypted with Fully Homomorphic Encryption (Zama FHEVM, Sepolia).
        Neither player — nor anyone reading the blockchain — can see the other&apos;s cards until the end-of-game reveal.
        The draw is on-chain encrypted randomness, so anyone can verify a draw happened and nobody can spy on what was drawn.
      </p>
      <p>
        <strong>How to win:</strong> first to 2 melds (3 cards: same rank, or same suit in sequence). Claim a meld and the
        contract checks it on encrypted data — only the yes/no answer ever becomes public.
      </p>
      <GameBoard />
      <footer>
        <p>Zama Developer Program Season 5 — Confidential Gaming. Contract: ConfidentialRummy.sol (Sepolia, address in .env.local after deploy). No real money: Sepolia test ETH only.</p>
      </footer>
    </main>
  );
}
