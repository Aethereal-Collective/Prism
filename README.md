<div align="center">
  <img src="./web/public/icon.svg" alt="Prism Logo" width="76" height="76" />
  <h1>Prism</h1>
  <p><strong>All-in-One Asset Dashboard, AI Analytics &amp; Opportunity Finder</strong></p>
  <p>
    Built by <a href="https://aethereal.top/">Aethereal Collective</a> ·
    <a href="https://prism.aethereal.top">prism.aethereal.top</a> ·
    <a href="./docs/UAT.md">UAT Report</a>
  </p>
</div>

<br />

<p align="center">
  <img src="./web/public/screenshots/portfolio.png" alt="Prism All-in-One Asset Dashboard" width="100%" />
</p>

---

## Overview

**Prism** unifies multi-chain portfolio tracking, quantitative AI analytics, and yield/perpetual opportunity discovery in one fast workspace. Track unlimited EVM and Solana wallets, inspect 24h gainers and losers, audit DeFi Health Factors, uncover higher-APY pools for idle assets, and compare live perpetual funding rates and fees across four major venues.

---

## Core Features

### 1. All-in-One Multi-Chain Asset Dashboard
- **7 Chains in One View:** Scans Ethereum, Arbitrum, Base, Optimism, Polygon, BSC, and Solana balances, DeFi positions, perpetual futures, and prediction markets.
- **Multi-Address Bundle & Instant Switching:** Save labeled EVM and Solana wallets to your account, switch between addresses with 0ms cached state transitions, or click **All Wallets** to aggregate every address together.
- **6 Display Currencies:** Switch portfolio totals across `USD`, `EUR`, `GBP`, `JPY`, `SGD`, and `IDR`.
- **On-Chain Activity Feed:** View recent multi-chain transactions directly inside the workspace.

### 2. AI Portfolio Analytics & DeFi Risk Audit
<p align="center">
  <img src="./web/public/screenshots/advisor.png" alt="Prism AI Analytics" width="100%" />
</p>

- **Portfolio Health Score (0-100):** Evaluates DeFi collateral safety, perp liquidation distance, idle capital, and 24h spot drawdown.
- **Prioritized Action Queue:** Surfaces ranked recommendations with estimated annual dollar impact.
- **Portfolio Gainers & Losers (24h):** Ranks every token by exact 24h USD contribution and portfolio weight.
- **Conditional DeFi Stress Simulator:** Appears automatically when active borrow positions are detected, letting you simulate 5% to 60% collateral drops before liquidation.
- **Token Approval Security:** Flags high-risk unlimited ERC-20 allowances.

### 3. Opportunity Finder (Yield & Perpetuals)
<table>
  <tr>
    <td width="50%">
      <img src="./web/public/screenshots/yield.png" alt="Idle Yield Opportunity Finder" width="100%" />
      <p align="center"><sub><strong>Idle Yield Finder:</strong> Matches uninvested tokens against audited pools with TVL &gt; $5M.</sub></p>
    </td>
    <td width="50%">
      <img src="./web/public/screenshots/perp.png" alt="4-Venue Perp Funding Matrix" width="100%" />
      <p align="center"><sub><strong>Perp Funding &amp; Fee Matrix:</strong> Live funding APR &amp; maker/taker bps across Hyperliquid, Binance, Bybit &amp; dYdX.</sub></p>
    </td>
  </tr>
</table>

### 4. Shareable PnL Cards & Chrome Extension
- **3 PnL Card Themes:** Choose between **Obsidian**, **Carbon**, and **Receipt** styles, toggle **Hide $** for safe sharing, and export crisp `1200x675` PNG cards.
- **Public Profile Links:** Share verified portfolio recaps at `prism.aethereal.top/u/<handle>`.
- **Browser Extension (Manifest V3):** Located in [`./extension`](./extension) for quick wallet lookups while browsing.

---

## Project Structure

```text
reality-check/
├── backend/              # Go HTTP API server (multi-chain scanner, AI advisor, auth & wallet routes)
├── web/                  # React + TypeScript + Vite PWA frontend
│   └── public/
│       ├── icon.svg      # Official Prism brand mark
│       └── screenshots/  # Live workspace captures (portfolio, advisor, yield, perp)
├── supabase/
│   └── schema.sql        # Database schema & Row Level Security policies
├── extension/            # Chrome Manifest V3 extension
├── tests/
│   └── e2e_prism.py      # Automated Playwright E2E test suite
└── docs/
    └── UAT.md            # User Acceptance Testing report
```

---

## Quick Start

### 1. Database Setup
Run [`supabase/schema.sql`](./supabase/schema.sql) in your Supabase SQL Editor to create the `profiles`, `saved_wallets`, `holdings`, and `alerts` tables with Row Level Security.

### 2. Backend (`:8080`)
Copy `backend/.env.example` to `backend/.env`, fill in your environment variables, then run:
```powershell
cd backend
go build -o catalyst-radar.exe .
.\catalyst-radar.exe
```

### 3. Frontend (`:5173`)
Copy `web/.env.example` to `web/.env`, fill in your project keys, then run:
```powershell
cd web
npm install
npm run dev
```

### 4. Production Build
```powershell
cd web
npm run build
```

---

## Testing & Verification

All automated unit and end-to-end tests are documented in [`docs/UAT.md`](./docs/UAT.md):

```powershell
# Go Backend Unit Tests (7/7 PASS)
cd backend
go test -v ./...

# Playwright E2E Suite (8/8 PASS, 0 console/page errors)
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
