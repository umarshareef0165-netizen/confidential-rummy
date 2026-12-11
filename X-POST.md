# X post — Confidential Rummy

**Rules:** the submission needs "a thread or article published on X introducing your project". Post this AFTER the Sepolia deploy + frontend are live, so the links are real. Tag @zama and use #ZamaDeveloperProgram (S3's page asked for exactly that tag; S5's form asks for a thread/article — tagging is safe and visible).
**Do NOT post before deploy** — replace the [PLACEHOLDERS] first.

## Thread (post as a thread, 1/5 first)

**1/5**
I built Confidential Rummy — a 2-player Rummy game where every hand is encrypted with Fully Homomorphic Encryption on @zama's FHEVM (Sepolia).

On a transparent chain, Rummy is unplayable: everyone sees your hand. So I made the hidden hand the whole game. 🃏🔒

**2/5**
How it works:
• Contract deals 7 encrypted cards each — randomness from the FHE coprocessor on-chain, no dealer to trust
• Only YOU can decrypt your hand (EIP-712 user decryption)
• Opponent sees 7 face-down cards. Etherscan sees ciphertext.

**3/5**
Melds are verified ON encrypted data. You claim 3 slots — never card values — and the contract checks set/run homomorphically. Only the yes/no verdict becomes public. The cards stay secret until the end-of-game reveal, when anyone can verify the winner's hand.

**4/5**
First to 2 melds wins. Fully playable end to end on Sepolia:
🎮 Live demo: [FRONTEND URL]
📜 Contract: [SEPOLIA ETHERSCAN URL]
💻 Code: [GITHUB REPO URL]

Built for @zama Developer Program S5 — Confidential Gaming.

**5/5**
Honest limits (v1): draws are with replacement, and the meld verdict is finalized via public decryption anyone can check. A duplicate-free encrypted deck is next.

A real game that couldn't exist on a public blockchain. #ZamaDeveloperProgram

## Single-post fallback (if you prefer one post over a thread)

I built Confidential Rummy for @zama Developer Program S5: 2-player Rummy on Sepolia where every hand is FHE-encrypted — opponents and block explorers see ciphertext, only you can decrypt your cards. Melds are verified on encrypted data; only the verdict goes public. Play it: [FRONTEND URL] | Code: [GITHUB URL] #ZamaDeveloperProgram
