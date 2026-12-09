# DoraHacks Submission Checklist: Build with CMC API Hackathon (Plushie)

**Hackathon:** Build with CMC: API Hackathon (Plushie)
**Deadline:** Wed 9 Dec 2026, 23:59 UTC (`2026/12/10 07:00 UTC+7`)
**Selected Track:** `Markets and Trading Tools`
**Repository:** `https://github.com/Aethereal-Collective/Prism` (verify repo visibility is **Public**)

---

## Mandatory Submission Checklist

- [x] **Public GitHub Repository** with clean `README.md`, `LICENSE` (MIT), and `.env.example`
- [x] **Zero Leaked API Keys** (`backend/.env` and `web/.env` strictly gitignored; verified 0 secrets in tracked files)
- [x] **Demo Video Ready:** `demo/prism_demo.mp4` (`1920x1080`, `30fps`, `03:20`, visible white cursor, synced burned-in subtitles, mastered ElevenLabs voiceover)
- [x] **Explicitly Named CoinMarketCap API Endpoints (9 Pro Endpoints)** documented in `README.md`:
  1. `GET /v1/cryptocurrency/listings/latest?limit=200&convert=USD`
  2. `GET /v2/cryptocurrency/quotes/latest?symbol=...`
  3. `GET /v2/cryptocurrency/info?symbol=...`
  4. `GET /v1/cryptocurrency/map?listing_status=active&limit=5000`
  5. `GET /v1/cryptocurrency/categories?limit=18`
  6. `GET /v1/global-metrics/quotes/latest`
  7. `GET /v3/fear-and-greed/latest`
  8. `GET /v5/real-world-assets/assets/list?limit=100`
  9. `GET /v1/key/info`
- [x] **Visible Evidence of Real API Calls (Code + Response):** Included in `README.md`, live endpoint `GET /api/proof`, and in-app **API Proof** modal with HTTP status, latency, and SHA-256 payload hashes
- [x] **CoinMarketCap API Developer Feedback Note:** Included in `README.md`
- [x] **Automated QA Verified:** Go Unit Tests (`8/8 PASS`) + Playwright E2E (`17/17 PASS`, 0 console/page errors)
- [ ] **Upload Demo Video** (`demo/prism_demo.mp4`) to YouTube / DoraHacks and attach to BUIDL submission
- [ ] **Publish X (Twitter) Post** with `#BuildwithCMC` + DoraHacks BUIDL link + demo video, then paste the X post URL into the DoraHacks submission form

---

## Ready-to-Post X (Twitter) Copy (Required by Hackathon Rules)

> Built **Prism** for the #BuildwithCMC API Hackathon!
>
> Prism is an all-in-one multi-chain asset dashboard, AI portfolio intelligence engine, and opportunity finder powered by the @CoinMarketCap API.
>
> With one consistent CoinMarketCap API schema (listings, quotes, global metrics, and Fear & Greed), Prism lets traders:
> - Track 7 EVM & Solana chains + Hyperliquid perps + off-chain cash, RWA, and physical gold
> - Audit token dilution (float/FDV), liquidity depth, and tokenized gold spot parity
> - Align perp leverage against live market regime & benchmark funding across 10 CEX/DEX venues
> - Export global crypto tax reports (FIFO/LIFO/AVG) & HD Portfolio Flex Cards
>
> Submission: <PASTE_YOUR_DORAHACKS_BUIDL_URL_HERE>
> GitHub: https://github.com/Aethereal-Collective/Prism
>
> #BuildwithCMC #CoinMarketCap #Crypto #Web3

*(Attach `demo/prism_demo.mp4` directly to the X post so the video auto-plays in the timeline.)*
