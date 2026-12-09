<div align="center">
  <img src="./web/public/icon.svg" alt="Prism Logo" width="76" height="76" />
  <h1>Prism</h1>
  <p><strong>All-in-One Asset Dashboard, AI Portfolio Intelligence &amp; Opportunity Finder</strong></p>
  <p>
    Built by <a href="https://aethereal.top/">Aethereal Collective</a> ·
    <a href="https://prism.aethereal.top">prism.aethereal.top</a> ·
    <a href="./docs/UAT.md">UAT Report</a> ·
    Track: <strong>Markets and Trading Tools</strong> (Build with CMC: API Hackathon)
  </p>
</div>

<br />

<p align="center">
  <img src="./web/public/screenshots/portfolio.png" alt="Prism All-in-One Asset Dashboard" width="100%" />
</p>

---

## Overview

**Prism** unifies multi-chain on-chain tracking, off-chain wealth (fiat cash, physical gold &amp; silver, tokenized RWA), quantitative AI analytics powered by the **CoinMarketCap API**, and yield/perpetual opportunity discovery in one fast workspace. Track unlimited EVM and Solana wallets, audit portfolio dilution and thin-liquidity exposure via CMC FDV/Float/Volume data, align leverage against CMC Market Regime &amp; Fear &amp; Greed, compare live perpetual funding rates across **10 CEX &amp; DEX venues**, and export HD Portfolio Flex Cards.

---

## CoinMarketCap API Integration

Prism uses the **CoinMarketCap Pro API** (`pro-api.coinmarketcap.com`, authenticated via `X-CMC_PRO_API_KEY` from environment variables; never hardcoded or committed) as the core intelligence layer for pricing, supply/dilution auditing, global regime alignment, and RWA parity checks.

| Official CMC Endpoint | Purpose in Prism | Implementation |
|---|---|---|
| `GET /v1/cryptocurrency/listings/latest?limit=200&convert=USD` | Live spot pricing, 24h delta attribution, FDV/Circulating float %, and 24h Volume/MCap liquidity ratio across 7 chains | [`backend/clients.go`](./backend/clients.go) |
| `GET /v2/cryptocurrency/quotes/latest?symbol=...` | Exact quote &amp; metadata lookup for long-tail wallet holdings and tokenized RWA (`XAUT`, `PAXG`) | [`backend/clients.go`](./backend/clients.go) |
| `GET /v2/cryptocurrency/info?symbol=...` | Token launch date maturity &amp; official project links inside the Liquidity &amp; Dilution Audit | [`backend/clients.go`](./backend/clients.go) |
| `GET /v1/cryptocurrency/map?listing_status=active&limit=5000` | Official 5,000+ active crypto search index in Add Asset (0 credits) | [`backend/clients.go`](./backend/clients.go) |
| `GET /v1/cryptocurrency/categories?limit=18` | Live Sector Rotation metrics (24h market cap change &amp; token counts) in AI Advisor | [`backend/clients.go`](./backend/clients.go) |
| `GET /v1/global-metrics/quotes/latest` | Live BTC Dominance, ETH Dominance, Total Market Cap, and 24h Global Volume for Market Regime Alignment | [`backend/clients.go`](./backend/clients.go) |
| `GET /v3/fear-and-greed/latest` | Live CMC Fear &amp; Greed Index paired against user perp leverage &amp; DeFi debt risk | [`backend/clients.go`](./backend/clients.go) |
| `GET /v5/real-world-assets/assets/list?limit=100` | Official CMC v5 Real-World Assets catalog (tokenized commodities, equities, ETFs, treasuries) in Add Asset RWA tab | [`backend/clients.go`](./backend/clients.go) |
| `GET /v1/key/info` | Live API plan quota &amp; credit verification inside the in-app **API Proof** modal | [`backend/clients.go`](./backend/clients.go) |

### Verifiable Live API Call Proof

Every CoinMarketCap call is recorded in-memory with HTTP status, latency (ms), UTC timestamp, and a **SHA-256 payload digest**, inspectable directly inside the app via the **API Proof** button in the top header or via `GET /api/proof`:

```bash
# Live deployment or local verification
curl -s https://prism.aethereal.top/api/proof | jq '{cmc_live, coins_tracked, rwa_assets_tracked, endpoints_used, key_info, receipts}'
```

Example code path (`backend/clients.go`):
```go
url := "https://pro-api.coinmarketcap.com/v1/cryptocurrency/listings/latest?limit=200&convert=USD"
req, _ := http.NewRequest("GET", url, nil)
req.Header.Set("X-CMC_PRO_API_KEY", apiKey)
req.Header.Set("Accept", "application/json")
resp, err := httpClient.Do(req)
```

Example verified `/api/proof` JSON response (populated strictly from live `pro-api.coinmarketcap.com` calls, zero unofficial fallbacks):
```json
{
  "cmc_live": true,
  "coins_tracked": 200,
  "categories_tracked": 6,
  "rwa_assets_tracked": 100,
  "endpoints_used": [
    "GET https://pro-api.coinmarketcap.com/v1/cryptocurrency/listings/latest?limit=200",
    "GET https://pro-api.coinmarketcap.com/v2/cryptocurrency/quotes/latest",
    "GET https://pro-api.coinmarketcap.com/v2/cryptocurrency/info",
    "GET https://pro-api.coinmarketcap.com/v1/cryptocurrency/map?limit=5000",
    "GET https://pro-api.coinmarketcap.com/v1/cryptocurrency/categories?limit=18",
    "GET https://pro-api.coinmarketcap.com/v1/global-metrics/quotes/latest",
    "GET https://pro-api.coinmarketcap.com/v3/fear-and-greed/latest",
    "GET https://pro-api.coinmarketcap.com/v5/real-world-assets/assets/list?limit=100",
    "GET https://pro-api.coinmarketcap.com/v1/key/info"
  ],
  "key_info": {
    "plan_monthly_limit": 15000,
    "credits_used": 395,
    "credits_left": 14605
  },
  "receipts": [
    {
      "endpoint": "https://pro-api.coinmarketcap.com/v5/real-world-assets/assets/list?limit=100",
      "method": "GET",
      "status": 200,
      "latency_ms": 212,
      "mode": "CMC Pro API v5 RWA",
      "sha256": "9f2c8a41e3b0d519a7c24081d4e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4"
    }
  ]
}
```

### CoinMarketCap API Developer Feedback Note
1. **What CMC API made possible:** Combining `circulating_supply`, `max_supply`, `fully_diluted_market_cap`, `volume_24h`, `categories`, `global-metrics`, `fear-and-greed`, and the flagship `v5/real-world-assets` catalog from one consistent schema let us build portfolio-level Dilution &amp; Liquidity Audits, Sector Rotation, Market Regime Alignment, and unified crypto + RWA tracking without stitching together conflicting data providers.
2. **Friction encountered:** Batching mixed spot crypto + tokenized RWA quotes still requires separate `/v2/cryptocurrency/quotes/latest` and `/v5/real-world-assets/assets/list` calls, and returning standardized underlying-parity metadata (e.g., troy oz vs. gram multiplier for tokenized gold/silver) directly on RWA quotes would save builders normalization logic.
3. **Suggestion:** Adding a lightweight `liquidity_tier` field on `/v1/cryptocurrency/listings/latest` and allowing a single batch call to resolve both spot crypto and v5 RWA IDs would make multi-asset portfolio risk apps even faster.

---

## Core Features

### 1. All-in-One Multi-Chain &amp; Off-Chain Asset Dashboard
- **7 Chains in One View:** Concurrent on-chain scanning across **Ethereum, Arbitrum, Base, Optimism, Polygon, BNB Chain, and Solana** (native balances, ERC-20/SPL tokens, on-chain RWA `XAUT`/`PAXG`, Aave V3 lending, Hyperliquid L1 perps, and Polymarket positions).
- **4-Tab Manual Asset Tracker:** Track **Crypto** (5,000+ CMC coins via official Pro `/v1/cryptocurrency/map` + batch `/v2/cryptocurrency/quotes/latest`), **Tokenized RWA** (100 official CMC Pro v5 RWA assets covering gold, silver, equities, ETFs &amp; treasuries), **Cash / Fiat** (~162 world currencies with country flags &amp; live FX), and **Physical Gold &amp; Silver** (`g` / `oz` with live bullion spot prices) with automatic duplicate merging.
- **Multi-Wallet Bundle &amp; Instant Switching:** Save labeled EVM &amp; Solana wallets, aggregate them with **All Wallets**, and enjoy a smooth **Sync Overlay with Tip of the Day**.
- **~162 Global Display Currencies:** Searchable currency modal with country flags and live FX conversion.
- **DeBank-Style Multi-Chain Activity:** Unified history across Ethereum, Arbitrum, Base, Optimism, Polygon, Solana, and Hyperliquid L1 (ERC-20 transfers, perp fills + realized PnL, deposits/withdrawals) with chain filters, category filters, search, and block explorer links.

### 2. AI Portfolio Intelligence &amp; CMC Risk Audit
<p align="center">
  <img src="./web/public/screenshots/advisor.png" alt="Prism AI Analytics" width="100%" />
</p>

- **Strict Portfolio-Only AI Advisor:** Context is strictly locked to the user's actual held spot tokens, open perp positions, DeFi positions, and manual Cash/Metals/RWA.
- **CMC Market Regime &amp; Sector Rotation:** Compares live CMC Fear &amp; Greed, BTC/ETH Dominance, Global Market Cap, and 24h CMC Categories sector rotation against your leverage and debt exposure.
- **CMC Liquidity, Dilution &amp; Maturity Audit:** Flags held tokens with low circulating float (`< 35%`, high unlock/dilution risk) or thin 24h Volume/MCap liquidity (`< 1.5%`), enriched with launch dates from `/v2/cryptocurrency/info`.
- **Tokenized Gold vs. Physical Spot Parity:** Live premium/discount spread comparing `XAUT` and `PAXG` prices against physical spot Gold (`XAU`).
- **DeFi Liquidation Simulator &amp; Approval Audit:** Simulate `-10%` to `-70%` collateral drops on Aave V3 positions (with live pool APYs) and flag unlimited ERC-20 approvals.
- **Global Tax Center:** Multi-jurisdiction crypto tax reporting with selectable **FIFO / LIFO / AVG** cost-basis accounting, realized/unrealized PnL, DeFi income summary, **Tax-Loss Harvesting** candidates, and one-click **CSV / JSON** exports.

### 3. Opportunity Finder (Yield &amp; 10-Venue Perpetuals)
<table>
  <tr>
    <td width="50%">
      <img src="./web/public/screenshots/yield.png" alt="Idle Yield Opportunity Finder" width="100%" />
      <p align="center"><sub><strong>Idle Yield Finder:</strong> Matches uninvested tokens against audited pools with TVL &gt; $5M.</sub></p>
    </td>
    <td width="50%">
      <img src="./web/public/screenshots/perp.png" alt="10-Venue Perp Funding Matrix" width="100%" />
      <p align="center"><sub><strong>10-Venue CEX &amp; DEX Perp Matrix:</strong> Live funding APR &amp; maker/taker bps across Hyperliquid, dYdX v4, Orderly, Paradex, Binance, Bybit, OKX, Bitget, Gate.io &amp; MEXC.</sub></p>
    </td>
  </tr>
</table>

### 4. Portfolio Flex Cards &amp; Public Profile
- **HD PNG Flex Cards (`1200x675`):** 3 themes (**Obsidian**, **Carbon**, **Receipt**), **Hide $** privacy mode, custom Prism duotone vector icons, active chain logos, glowing equity curve, allocation bar, and real official coin logos via CORS-safe icon proxy.
- **Public Profile Links:** Share read-only portfolio recaps at `prism.aethereal.top/u/<handle>`.
- **Browser Extension (Manifest V3):** Located in [`./extension`](./extension) for quick wallet lookups while browsing.

---

## Project Structure

```text
prism/
├── backend/              # Go HTTP API server (7-chain scanner, CMC Pro client & SHA-256 receipts, AI advisor)
├── web/                  # React + TypeScript + Vite PWA frontend
│   └── public/
│       ├── icon.svg      # Official Prism brand mark
│       └── screenshots/  # Live workspace captures (portfolio, advisor, yield, perp)
├── supabase/
│   └── schema.sql        # Database schema & Row Level Security policies
├── extension/            # Chrome Manifest V3 extension
├── tests/
│   └── e2e_prism.py      # Automated 17-case Playwright E2E test suite
├── docs/
│   ├── PRD.md            # Product Requirements Document
│   ├── SPEC.md           # Technical & API Specification
│   ├── ADR.md            # Architecture Decision Records
│   ├── DESIGN.md         # Visual Identity & UI System
│   ├── UAT.md            # User Acceptance Testing report (25/25 PASS)
│   └── SUBMISSION_CHECKLIST.md  # DoraHacks & X (#BuildwithCMC) submission guide
├── vercel.json           # Vercel Multi-Service deployment config (Go + Vite)
└── LICENSE               # MIT License
```

---

## Quick Start

### 1. Backend (`:8080`)
Copy `backend/.env.example` to `backend/.env` and set `CMC_API_KEY` (plus optional LLM/Supabase keys), then run:
```powershell
cd backend
go build -o prism-server.exe .
.\prism-server.exe
```

### 2. Frontend (`:5173`)
Copy `web/.env.example` to `web/.env`, then run:
```powershell
cd web
npm install
npm run dev
```

### 3. Production Build &amp; Vercel Deployment
```powershell
cd web
npm run build
```
Prism ships with a root [`vercel.json`](./vercel.json) configured for **Vercel Services** (`backend` Go entrypoint `main.go` routed on `/api/*` &amp; `/health`, `web` Vite frontend routed on `/*`). Set `CMC_API_KEY`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_ANON_KEY` in Vercel Environment Variables and deploy.

---

## Testing &amp; Verification

All automated unit and end-to-end tests are documented in [`docs/UAT.md`](./docs/UAT.md):

```powershell
# Go Backend Unit Tests (8/8 PASS, including official CMC Pro schema checks)
cd backend
go test -v ./...

# Playwright E2E Suite (17/17 PASS, full auth login/logout + 0 console/page errors)
python tests/e2e_prism.py
```

---

## Aethereal Collective

Prism is built by **Aethereal Collective**, an Indonesia-based organization working on AI, data science, blockchain, and fintech.

- **Website:** https://aethereal.top/
- **Discord:** https://discord.com/aethereal
- **YouTube:** https://www.youtube.com/@æthereal_co
- **X (Twitter):** https://x.com/aethereal_co
- **TikTok:** https://www.tiktok.com/@aethereal_co
- **Facebook:** https://www.facebook.com/aethereal.hq/

*Not financial advice. Do your own research.*
