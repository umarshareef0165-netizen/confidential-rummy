# Video pitch script — Confidential Rummy (3 minutes, REAL PERSON, Umar's voice)

**Rules:** real-person pitch only — AI-generated video or voice will NOT be considered. Record yourself on camera, in English, ~3 minutes (aim 2:45–3:00). Show your face, then screen-record the live game. Do NOT use an AI voiceover or avatar.
**Before recording:** the contract must be deployed on Sepolia and the frontend live (DEPLOY.md). The video must show a real game being played on Sepolia, not just the demo mode — say out loud which mode is on screen.

## Script (timed, ~175 seconds)

**[0:00–0:20] Hook — the problem**
> "Hi, I'm Umar Shareef, a computer science student and full-stack developer. Here's a problem with card games on the blockchain: everything is public. In Rummy, if everyone can see your hand, the game is over before it starts. You literally cannot play Rummy on a transparent blockchain."

**[0:20–0:50] The idea**
> "So I built Confidential Rummy — a two-player Rummy game on Sepolia where every hand is encrypted with Fully Homomorphic Encryption, using the Zama Protocol. Your cards are encrypted on-chain. Your opponent can't see them, nobody reading the blockchain can see them — only you can decrypt your own hand. The game only works BECAUSE the hands are hidden. That's the whole point."

**[0:50–1:40] Live demo (screen share, Sepolia mode)**
> "Let me show you. I create a game, my opponent joins, and the contract deals seven encrypted cards to each of us — the randomness comes from the FHE coprocessor on-chain, so there's no dealer to trust. [Show your hand decrypting; opponent's cards stay face-down.] I can see my cards. My opponent sees seven face-down cards. Now I draw — [click Draw] — one more encrypted card. And now I'll claim a meld: these three cards. [Select 3, click Claim.] The contract checks my meld on the encrypted data — it never sees my cards — and only the answer, valid or not, becomes public. [Show the verdict.] That's a set — first to two melds wins."

**[1:40–2:20] Fairness + reveal**
> "And it's fair by construction: the draw is on-chain encrypted randomness, so anyone can verify a draw happened and nobody can spy on what was drawn. When the game ends, both hands are revealed on-chain, so anyone can verify the winner really had those cards. Nothing to trust, everything to verify."

**[2:20–2:50] What I built + honest limits**
> "It's a Solidity contract on FHEVM, a Next.js frontend, deployed on Sepolia and Vercel, open source on GitHub. I'll be honest about the limits: draws are with replacement in this version, so a duplicate card is theoretically possible — a duplicate-free encrypted deck is my next step — and the meld result is finalized through the public decryption, which anyone can check. The game is fully playable end to end today."

**[2:50–3:00] Close**
> "Confidential Rummy: a real game that couldn't exist on a public blockchain. Thank you — links are in the description."

## Recording checklist

- [ ] Face on camera for the intro/outro (not just screen).
- [ ] Screen shows the LIVE Sepolia game (say "Sepolia mode" out loud); demo mode only as a clearly-labelled fallback if Sepolia is down.
- [ ] Your hand visibly decrypts; opponent's cards visibly stay face-down.
- [ ] One meld claim shown end-to-end (claim → verdict → counted).
- [ ] Total 2:45–3:00. Upload to YouTube (unlisted is fine) or Loom — link goes in the form.
