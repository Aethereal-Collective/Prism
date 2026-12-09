# Prism: Product Requirements Document (PRD)

**Product:** Prism (`prism.aethereal.top`)
**Organization:** Aethereal Collective
**Track:** Markets and Trading Tools (Build with CMC: API Hackathon)

## 1. Problem Statement
Crypto traders and multi-asset investors fragment their portfolio across EVM wallets, Solana wallets, perpetual futures venues, DeFi lending protocols, tokenized RWAs, physical bullion, and fiat cash. Existing trackers either show raw balances without actionable risk context or rely on fragmented, inconsistent price feeds.

## 2. Solution
**Prism** is an all-in-one asset dashboard, AI portfolio intelligence engine, and opportunity finder powered by **9 official CoinMarketCap Pro API endpoints**.

## 3. Core Capabilities
1. **Unified Multi-Chain & Off-Chain Net Worth:**
   - Concurrent 7-chain wallet scanner (Ethereum, Arbitrum, Base, Optimism, Polygon, BNB Chain, Solana) plus Hyperliquid L1 perpetuals, Aave V3 lending, and Polymarket positions.
   - Multi-wallet saving, labeling, and **All Wallets** bundle aggregation with a progressive **Sync Overlay**.
   - 4-tab **Add Asset** modal: **Crypto** (5,000+ CMC coins), **Tokenized RWA** (100 official CMC Pro v5 RWA assets), **Cash** (~162 global currencies with thousand-separator formatting), and **Physical Metals** (Gold/Silver `g`/`oz` live spot pricing) with automatic duplicate merging.
   - Global display currency switcher (~162 currencies with country flags and live FX rates).
2. **CoinMarketCap AI Portfolio Intelligence:**
   - Strictly scoped to assets held by the user (spot, perps, DeFi, cash/metals/RWA).
   - **Market Regime & Portfolio Alignment** (CMC Fear & Greed v3 + Global Metrics BTC/ETH Dominance vs user leverage).
   - **Sector Rotation** (CMC Categories 24h market cap change & token counts).
   - **Liquidity, Dilution & Maturity Audit** (CMC float %, FDV ratio, 24h Volume/MCap, and launch year from `/v2/cryptocurrency/info`).
   - **Tokenized Gold Parity** (`XAUT` / `PAXG` spread vs physical spot Gold `XAU`).
   - **10-Venue CEX & DEX Perpetual Funding Matrix** (Hyperliquid, dYdX v4, Orderly, Paradex, Binance, Bybit, OKX, Bitget, Gate.io, MEXC).
   - **Idle Yield Discovery** (audited pools with TVL > $5M).
3. **DeFi Risk, Activity, Global Tax Center & Verifiable Proof:**
   - **DeFi Risk:** Token approval security audit + interactive Collateral Price Drop Simulator (`-10%` to `-70%`).
   - **Multi-Chain Activity:** Unified EVM, Solana, and Hyperliquid L1 history with chain/category filters, search, and block explorer links.
   - **Global Tax Center:** Multi-jurisdiction tax presets, `FIFO`/`LIFO`/`AVG` cost basis, Tax-Loss Harvesting detection, and CSV/JSON export.
   - **Verifiable CMC API Proof:** In-app modal and `GET /api/proof` returning live HTTP status, latency, quota info, and full 64-char SHA-256 payload hashes.
4. **Portfolio Flex Cards & Auth:**
   - Real email/password authentication (Create Account, Sign In, Sign Out) and public profile URLs (`prism.aethereal.top/u/<handle>`).
   - `1200x675` HD PNG Portfolio Flex Card generator (`Obsidian`, `Carbon`, `Receipt` themes + `Hide $` privacy mode).
