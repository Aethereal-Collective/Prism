# Product Requirements Document (PRD): Catalyst Radar

## 1. Overview
**Catalyst Radar** is an event-driven crypto market intelligence product combining real-money prediction market probabilities (**Polymarket**) with live crypto prices, sector liquidity, and market sentiment (**CoinMarketCap Pro API & Official MCP**).

- **Hackathon Track:** Markets and Trading Tools
- **Surfaces:** Progressive Web App (PWA) + Chrome Extension (Manifest V3) + Golang API Backend
- **Design Philosophy:** Clean, zero-noise, progressive disclosure UX with smooth GSAP and Framer Motion choreography.

## 2. Problem Statement
Crypto markets move on catalysts (Fed rate decisions, ETF approvals, regulatory shifts, price milestones). Currently, traders must manually check Polymarket for event odds and switch to CoinMarketCap or exchanges to check whether related assets have already priced in the move. There is no unified tool that measures **Odds vs Price Divergence** in real time.

## 3. Target Users
1. **Event-Driven Crypto Traders:** Looking for lagging assets when catalyst probabilities spike on Polymarket.
2. **Active CT (Crypto Twitter) Readers:** Wanting instant catalyst odds and live CMC price context while reading posts or news.
3. **Analysts & Community Creators:** Needing clean, verifiable catalyst cards and paper-trade receipts to share.

## 4. Core Features
### 4.1 Catalyst & Odds Feed (PWA Home)
- Displays active high-volume Polymarket crypto and macro events paired with linked CoinMarketCap assets.
- Computes a **Priced-In Gap** status (`Lagging`, `Overextended`, or `Aligned`) by comparing 24h odds shift against 24h/7d asset return.
- Category filters: `All`, `Macro & Fed`, `Crypto Targets`, `ETF & Policy`, `Divergence Alerts`.

### 4.2 Catalyst Detail Drawer (Progressive Disclosure)
- **Odds vs Price Divergence Chart:** 2-series comparison chart.
- **Affected Sector Basket:** Linked CMC tokens with live price, 24h/7d change, and Volume/Market Cap liquidity ratio.
- **Verify API Proof:** Transparent inspector showing the exact Polymarket and CMC API endpoints and live JSON payloads.

## 5. Add-On Features
1. **Catalyst Paper Trade ("Track This Call"):** 1-click virtual entry capturing the exact CMC price and Polymarket odds at entry time, tracking live virtual PnL.
2. **1-Click Shareable Alpha / Flex Card:** Clean PNG card export for X/Telegram showing the catalyst odds, CMC asset price, and paper PnL.
3. **Telegram / Webhook Catalyst Alert:** Automated alerts when event odds cross a user threshold or diverge >12% from CMC asset price.
4. **"Brief Me" Context Check (CMC Official MCP):** 3-bullet summary combining Fear & Greed Index, RSI/momentum, and latest news.

## 6. Chrome Extension (Manifest V3)
- **Inline Context Chip:** Subtle non-intrusive chip on X/Twitter and crypto news sites when `$BTC`, `$SOL`, `$ETH`, `Fed`, or `ETF` appears.
- **320px Clean Popup:** Top 5 24h Polymarket odds movers paired with linked CMC live prices and quick link to the PWA.

## 7. Non-Goals & Constraints
- No cluttered multi-panel dashboard on the landing view.
- Never expose `CMC_API_KEY` in frontend bundles, GitHub, or the Chrome Extension.
- All external API calls are proxied and cached by the Golang backend.
