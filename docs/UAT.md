# Prism (`prism.aethereal.top`) User Acceptance Testing (UAT) Report

**Product:** Prism All-in-One Asset Dashboard, AI Analytics & Opportunity Finder  
**Organization:** Aethereal Collective (`https://aethereal.top/`)  
**Test Date:** 2026-12-05  
**Environment:** Local Production Build (`http://localhost:5173`, Go Backend `:8080`, Live Supabase Postgres + Auth, Live OpenCode Go `deepseek-v4.1-flash`)

---

## 1. Automated Test Summary

| Suite | Command | Result |
|---|---|---|
| **Go Backend Unit Tests** | `cd backend && go test -v ./...` | **7/7 PASS** (`1.458s`) |
| **Playwright E2E Tests** | `python tests/e2e_prism.py` | **8/8 PASS** (0 console/page errors) |
| **Frontend Production Build** | `cd web && npm.cmd run build` | **PASS** (`tsc -b && vite build`, PWA v0.21.2) |

---

## 2. User Acceptance Test Matrix

| UAT ID | Module | Test Scenario | Steps | Expected Result | Actual Result | Status |
|---|---|---|---|---|---|---|
| **UAT-01** | Landing Page | Visual layout, 3D angled mockups, 4-Tab Showcase, Carousel, FAQ & Aethereal footer | Open `/`, click `Opportunity Finder` & `Perp Opportunities` tabs, click `Next slide`, scroll to footer | All 4 screenshots render crisply with logos, zero layout jump across carousel slides, Aethereal official footer visible | Verified via `TC-E2E-01` | **PASS** |
| **UAT-02** | Authentication | Sign In, Create Account & Forgot Password UI + Supabase Auth | Click `Sign in`, switch to `Create Account` (`prism.aethereal.top/u/`), switch to `Forgot password?` | All 3 modes render with validation, connected to live Supabase Auth (`200 OK`, `email: True`) | Verified via `TC-E2E-02` & Supabase Auth settings probe | **PASS** |
| **UAT-03** | Dashboard Navigation | 4 core tabs & sticky sidebar | Enter workspace, click `Portfolio`, `AI Advisor`, `DeFi Risk`, `Activity`; verify `Whales`, `Explore`, `Alerts` are removed | Only 4 core tabs exist, sidebar stays sticky on scroll, zero console errors | Verified via `TC-E2E-03` & `TC-E2E-08` | **PASS** |
| **UAT-04** | Multi-Wallet Management | Add labeled EVM/Solana address, validation, instant switch & Supabase sync | Click `+ Add` in sidebar, test invalid address, then add `HL Trader` (`0x7b7f72a28fe109fa703eeed7984f2a8a68fedee2`) | Invalid address rejected; valid address saved, highlighted immediately (0ms), cached for instant switching | Verified via `TC-E2E-04` & live `saved_wallets` table (`200 OK`) | **PASS** |
| **UAT-05** | AI Analytics & Opportunity Finder | Live DeepSeek V4.1 Flash summary, 24h Gainers/Losers, Yield Finder & 4-Venue Perp Matrix | Call `/api/ai/analyze` and inspect `AI Advisor` tab | Returns Health Score (`0-100`), live `deepseek-v4.1-flash` summary, DeFiLlama yields (`TVL > $5M`), and 4 live perp venues (`Hyperliquid`, `Binance`, `Bybit`, `dYdX`) | Verified via `TC-E2E-07` (`score=88, perps=5`) & live OpenCode Go test | **PASS** |
| **UAT-06** | DeFi Risk Audit | Conditional liquidation stress simulator | Open `DeFi Risk` tab on wallet with 0 borrow positions | Empty state displayed (`No active DeFi positions detected on this wallet.`), stress test slider hidden | Verified via `TC-E2E-05` | **PASS** |
| **UAT-07** | PnL Share Card | Theme switching (`Obsidian`, `Carbon`, `Receipt`), `Hide $` toggle & PNG download | Click `Share`, switch all 3 themes, toggle `Hide $` | Card renders all 3 themes with `prism.aethereal.top` & `æthereal` branding; `Hide $` masks balances (`••••••`) | Verified via `TC-E2E-06` | **PASS** |
| **UAT-08** | Backend Quantitative Engine | Signal classification, yield normalization, LONG/SHORT perp scoring, net yield & TTL cache | Run `go test -v ./...` | All 7 unit tests pass deterministically | 7/7 PASS (`1.458s`) | **PASS** |

---

## 3. Defects Found & Resolved During Testing

1. **Demo User UUID Mismatch (`400 Bad Request` on `saved_wallets`):**
   - **Cause:** Demo account `u_demo` triggered Supabase `saved_wallets.upsert` with non-UUID `user_id`.
   - **Fix:** Added UUID regex guard (`/^[0-9a-f-]{36}$/i`) in `web/src/App.tsx` so Supabase table writes only run for real Supabase Auth UUID users, falling back cleanly to `/api/wallets` in demo mode.
   - **Retest:** `TC-E2E-08` now passes with 0 browser console/page errors.

---

## 4. How to Re-Run Tests

```powershell
# 1. Go Backend Unit Tests
cd d:\Project\aethereal\reality-check\backend
go test -v ./...

# 2. Playwright E2E Suite (requires backend :8080 & frontend :5173 running)
python d:\Project\aethereal\reality-check\tests\e2e_prism.py
```
