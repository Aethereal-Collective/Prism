# DoraHacks Submission Kit: Prism (Build with CMC: API Hackathon)

**Hackathon:** Build with CMC: API Hackathon (Plushie)
**Deadline:** Wed 9 Dec 2026, 23:59 UTC (`2026/12/10 07:00 UTC+7`)
**Selected Track:** `Markets and Trading Tools`
**Live App:** `https://prism.aethereal.top/`
**Live API Proof:** `https://prism.aethereal.top/api/proof`
**Repository:** `https://github.com/Aethereal-Collective/Prism`

---

## 1. DoraHacks Form Fields (Left Column)

- **Logo:** `web/public/icon.svg`
- **Name of your Build:** `Prism`
- **Brief Description:**
  ```text
  All-in-one multi-chain asset dashboard, AI portfolio intelligence & 10-venue perp optimizer powered by 9 CoinMarketCap Pro API endpoints.
  ```
- **Tags:** `CoinMarketCap`, `Trading`, `Portfolio`, `DeFi`, `RWA`, `AI`
- **Team Info:** `Aethereal Collective`
- **Project URL:** `https://prism.aethereal.top/`
- **GitHub Repo:** `https://github.com/Aethereal-Collective/Prism`
- **Demo Video:** `demo/prism_demo.mp4` (`1920x1080`, `30fps`, `03:20`, visible white cursor, synced burned-in subtitles, mastered ElevenLabs voiceover)
- **Website:** `https://aethereal.top/`
- **X (Twitter):** *(paste your `#BuildwithCMC` post URL after publishing)*

---

## 2. DoraHacks Build Description (Right Column Markdown — Copy-Paste Ready)

```markdown
# Prism: All-in-One Asset Dashboard, AI Portfolio Intelligence & Opportunity Finder

**Track:** Markets and Trading Tools  
**Live App:** https://prism.aethereal.top/  
**Live CMC API Proof Endpoint:** https://prism.aethereal.top/api/proof  
**GitHub:** https://github.com/Aethereal-Collective/Prism  
**Built by:** Aethereal Collective

## The Problem
Active crypto traders and multi-asset investors fragment their wealth across EVM wallets, Solana wallets, perpetual futures venues, DeFi lending protocols, tokenized RWAs, physical gold/silver, and fiat cash. Standard portfolio trackers show raw balances without actionable risk intelligence, supply dilution auditing, market-regime context, or cross-venue funding optimization.

## How It Works
**Prism** combines a concurrent Go 7-chain portfolio scanner with **9 official CoinMarketCap Pro API endpoints** (`pro-api.coinmarketcap.com`, zero unofficial fallbacks) and a portfolio-scoped AI intelligence engine. Every CoinMarketCap Pro API call is recorded in-memory with HTTP status, latency, UTC timestamp, and a full **64-character SHA-256 payload digest**, inspectable directly inside the app via **API Proof** or live at `https://prism.aethereal.top/api/proof`.

## Key Features
- **7-Chain On-Chain + Off-Chain Unified Net Worth:** Scans Ethereum, Arbitrum, Base, Optimism, Polygon, BNB Chain, and Solana concurrently alongside Hyperliquid L1 perpetuals, Aave V3 lending, and Polymarket positions. Includes multi-wallet **All Wallets** bundling and a 4-tab **Add Asset** tracker (5,000+ CMC Crypto, 100 official CMC v5 RWAs, ~162 global Fiat Cash currencies, and Physical Gold/Silver with automatic duplicate merging).
- **CoinMarketCap Portfolio Intelligence (AI Advisor):**
  - **Market Regime & Portfolio Alignment:** Pairs CMC Fear & Greed (`v3`) and Global Metrics (`BTC/ETH Dominance`) against your active perp leverage and DeFi debt.
  - **Sector Rotation:** Live 24h market cap delta across CMC Categories.
  - **Liquidity, Dilution & Maturity Audit:** Flags held tokens with low circulating float (`< 35%`) or thin 24h Volume/MCap (`< 1.5%`), enriched with launch dates from `/v2/cryptocurrency/info`.
  - **Tokenized Gold Parity:** Compares `XAUT` and `PAXG` against physical spot Gold (`XAU`).
- **10-Venue CEX & DEX Perp Funding Matrix & Idle Yield Finder:** Benchmarks live funding APR and maker/taker bps across Hyperliquid, dYdX v4, Orderly, Paradex, Binance, Bybit, OKX, Bitget, Gate.io, and MEXC, plus audited DeFi yield pools (`TVL > $5M`).
- **DeFi Risk, Multi-Chain Activity, Global Tax Center & HD Flex Cards:** Token approval audit + Collateral Drop Simulator, DeBank-style multi-chain activity with filters/search, multi-jurisdiction **FIFO/LIFO/AVG** tax reporting with CSV/JSON export, and `1200x675` PNG Portfolio Flex Cards (`Obsidian`, `Carbon`, `Receipt`, `Hide $`).

## CoinMarketCap Pro API Endpoints Used (9 Official Endpoints)
1. `GET /v1/cryptocurrency/listings/latest?limit=200&convert=USD` (spot pricing, 24h delta, FDV/float dilution, Vol/MCap liquidity)
2. `GET /v2/cryptocurrency/quotes/latest` (exact symbol lookup & batched ID hydration for crypto search)
3. `GET /v2/cryptocurrency/info` (token launch dates & official links for Dilution Audit)
4. `GET /v1/cryptocurrency/map?listing_status=active&limit=5000` (5,000+ active coin search index)
5. `GET /v1/cryptocurrency/categories?limit=18` (Sector Rotation 24h market cap metrics)
6. `GET /v1/global-metrics/quotes/latest` (BTC/ETH Dominance & Global Market Cap)
7. `GET /v3/fear-and-greed/latest` (CMC Fear & Greed Index for Market Regime Alignment)
8. `GET /v5/real-world-assets/assets/list?limit=100` (official CMC v5 RWA catalog)
9. `GET /v1/key/info` (live API quota verification in `/api/proof`)

### Live Evidence of Real API Calls (Code + Response)
Code (`backend/clients.go`):
```go
url := "https://pro-api.coinmarketcap.com/v1/cryptocurrency/listings/latest?limit=200&convert=USD"
req, _ := http.NewRequest("GET", url, nil)
req.Header.Set("X-CMC_PRO_API_KEY", apiKey)
req.Header.Set("Accept", "application/json")
resp, err := httpClient.Do(req)
```

Live verification endpoint (`GET https://prism.aethereal.top/api/proof`):
```json
{
  "cmc_live": true,
  "coins_tracked": 200,
  "categories_tracked": 6,
  "rwa_assets_tracked": 100,
  "endpoints_used": [
    "GET https://pro-api.coinmarketcap.com/v1/cryptocurrency/listings/latest?limit=200",
    "GET https://pro-api.coinmarketcap.com/v1/global-metrics/quotes/latest",
    "GET https://pro-api.coinmarketcap.com/v3/fear-and-greed/latest",
    "GET https://pro-api.coinmarketcap.com/v5/real-world-assets/assets/list?limit=100",
    "GET https://pro-api.coinmarketcap.com/v1/cryptocurrency/categories?limit=18",
    "GET https://pro-api.coinmarketcap.com/v1/cryptocurrency/map?limit=5000",
    "GET https://pro-api.coinmarketcap.com/v1/key/info"
  ],
  "receipts": [
    {
      "endpoint": "https://pro-api.coinmarketcap.com/v5/real-world-assets/assets/list?limit=100",
      "method": "GET",
      "status": 200,
      "mode": "CMC Pro API v5 RWA",
      "sha256": "<full-64-char-sha256-digest>"
    }
  ]
}
```

## CoinMarketCap API Developer Feedback
- **What CMC API made possible:** Combining `circulating_supply`, `max_supply`, `fully_diluted_market_cap`, `volume_24h`, `categories`, `global-metrics`, `fear-and-greed`, and the flagship `v5/real-world-assets` catalog under one consistent schema allowed us to build portfolio-level Dilution & Liquidity Audits, Sector Rotation, Market Regime Alignment, and unified crypto + RWA tracking without stitching together conflicting market data providers.
- **Friction & Suggestion:** Batching mixed spot crypto and tokenized RWA quotes currently requires separate `/v2/cryptocurrency/quotes/latest` and `/v5/real-world-assets/assets/list` calls. Adding standardized underlying-unit parity metadata (e.g., troy oz vs. gram multiplier for tokenized gold/silver) directly on RWA quotes and supporting mixed crypto + RWA ID batch lookups would simplify multi-asset portfolio apps.

## Tech Stack & Verification
- **Backend:** Go (`net/http`, concurrent goroutines, TTL cache, Vercel Go Service)
- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Framer Motion, PWA
- **Auth & Cloud Sync:** Email/Password Auth with Resend SMTP & cloud wallet persistence
- **Testing:** 8/8 Go unit tests + 17/17 Playwright E2E tests (documented in `docs/UAT.md`)
```

---

## 3. Ready-to-Post X (Twitter) Copy (Required by Hackathon Rules)

```text
Built Prism for the #BuildwithCMC API Hackathon!

Prism is an all-in-one multi-chain asset dashboard, AI portfolio intelligence engine, and opportunity finder powered by 9 official @CoinMarketCap Pro API endpoints (including v5 Real-World Assets, v3 Fear & Greed, Categories, and Global Metrics).

- Track 7 EVM & Solana chains + Hyperliquid perps + off-chain cash, RWA & physical gold
- Audit token dilution, liquidity depth, sector rotation & tokenized gold parity
- Benchmark perp funding across 10 CEX/DEX venues + export global FIFO/LIFO/AVG tax reports
- Verifiable 64-char SHA-256 CMC API receipts live at prism.aethereal.top/api/proof

Live App: https://prism.aethereal.top/
Submission: <PASTE_YOUR_DORAHACKS_BUIDL_URL_HERE>
GitHub: https://github.com/Aethereal-Collective/Prism

#BuildwithCMC #CoinMarketCap #Crypto #Web3
```
