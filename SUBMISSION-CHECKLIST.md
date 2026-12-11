# Submission checklist — Zama Developer Program S5: Confidential Rummy

**Form:** https://forms.zama.org/zama-developer-program-mainnet-season-5-confidential-gaming
**Deadline:** Mon Dec 14, 2026, 23:59 AOE = Tue Dec 15, 4:59 PM PKT / 3:59 AM PT
**Prize:** 5,000 cUSDT (1st 2,500 / 2nd 1,500 / 3rd 1,000) — token, NOT cash.
**Filing needs Umar's final GO. File nothing until every box below is ticked.**

## Build (done by agent, Dec 11, 2026)

- [x] Contract `ConfidentialRummy.sol` — compiles (Solidity 0.8.27, FHEVM 0.11.1)
- [x] Tests — 4/4 passing (mock FHEVM)
- [x] Frontend — Next.js builds, serves HTTP 200, demo mode works
- [x] README + DEPLOY.md + VIDEO-SCRIPT.md + X-POST.md written
- [ ] Full-game win path verified on Sepolia (needs deploy + 2 wallets — see below)

## Deploy (Umar's steps — DEPLOY.md)

- [ ] Repo pushed to public GitHub: ___________________________
- [ ] Sepolia ETH in wallet (free faucet)
- [ ] Contract deployed on Sepolia: 0x___________________________
- [ ] Contract verified on Sepolia Etherscan
- [ ] Full game played on Sepolia with a 2nd wallet (create → join → deal → draw → meld → win → reveal)
- [ ] Frontend deployed (Vercel): ___________________________
- [ ] Frontend verified in a private window (Sepolia mode, wallet connect, game creation)

## Video + X (Umar's steps)

- [ ] 3-min REAL-PERSON video recorded (VIDEO-SCRIPT.md) — face on camera, live Sepolia game shown
- [ ] Video uploaded (YouTube unlisted / Loom): ___________________________
- [ ] X thread posted (X-POST.md, placeholders replaced): ___________________________

## Filing (needs his GO)

- [ ] Form submitted with: GitHub repo link, contract address, frontend URL, video link, X post link
- [ ] Confirmation / screenshot saved
- [ ] README status line updated with real addresses + URLs

## Known risks before filing

1. **Time:** ~3.5 days left at build time (Dec 11). Deploy + full-game test + video + X post ≈ 3–4h of his time. Do the deploy by Sat Dec 12.
2. **Sepolia relayer:** frontend decryption wiring is written from the documented SDK pattern and type-checked, NOT yet run live. If `userDecrypt`/`publicDecrypt` misbehaves on Sepolia, the video demo is at risk — test it the moment the contract is live.
3. **Pakistan eligibility:** the official S5 page lists no country restriction; an aggregator lists the bounty as "Worldwide". No Pakistan-specific statement found — treat as UNCONFIRMED, not excluded. Payout (cUSDT) would need a wallet that can receive ERC-7984 confidential tokens; KYC terms, if any, are not stated on the S5 page.
