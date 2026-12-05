# Project Memory: Catalyst Radar

## Core Context
- **Project:** Catalyst Radar (Hackathon: Build with CMC: API Hackathon Round 2)
- **Track:** Markets and Trading Tools
- **Submission Deadline:** Wed 9 Dec 2026, 23:59 UTC (Dec 10, 07:00 UTC+7)
- **Workspace Root:** `d:\Project\aethereal\reality-check`

## Stack & Environment
- **Go:** `go1.26.6 windows/amd64`
- **Node:** `v24.12.0` (Note: PowerShell execution policy blocks `npm.ps1`; always use `npm.cmd` and `npx.cmd`)
- **Backend:** `d:\Project\aethereal\reality-check\backend` (Go REST API on `:8080`)
- **Web (PWA):** `d:\Project\aethereal\reality-check\web` (React + Vite + TS + Tailwind + shadcn/ui + GSAP + Framer Motion + PWA)
- **Extension:** `d:\Project\aethereal\reality-check\extension` (Chrome Extension Manifest V3)

## Key Product Decisions
- **Core Concept:** Pair live **Polymarket Gamma API** event probabilities with **CoinMarketCap Pro API & Official MCP** prices/sectors to detect **Priced-In Gaps** (`Lagging`, `Overextended`, `Aligned`).
- **Add-Ons:** 1-click Catalyst Paper Trade, Shareable Alpha/Flex Card (PNG), Telegram/Webhook Alerts, "Brief Me" CMC MCP summary, and API Proof Drawer.
- **Security:** Never commit `.env` or `CMC_API_KEY` to GitHub. Always use `.env.example`.

## Reference Repos Requested by User
- `kaankiziltug/logo-design-skill`
- `VoltAgent/awesome-design-md`
- `GoogleChrome/modern-web-guidance` (already installed)
- `multica-ai/andrej-karpathy-skills`
- `pbakaus/impeccable`
- `usestrix/strix`
- `emilkowalski/skills`
- `Nutlope/hallmark`
- `lochie/skullet`
