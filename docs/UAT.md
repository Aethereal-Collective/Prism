# Prism: User Acceptance Testing (UAT), Unit Test & E2E Report

**Product:** Prism (`prism.aethereal.top`)
**Organization:** Aethereal Collective
**Test Date:** 2026-12-08
**Overall Verdict:** **PASS (25 / 25 Automated Checks Passed, 0 Console/Page Errors)**

---

## 1. Go Backend Unit Tests (`backend/advisor_test.go`)

Command: `cd backend && go test -v ./...`

| Test Name | Scope | Result |
|---|---|---|
| `TestTTLCache` | Cache set/get & TTL expiration | **PASS** |
| `TestComputeSignal` | Breakout, High Dilution, Thin Liquidity, Healthy classification | **PASS** |
| `TestNormalizeYieldAsset` | Wrapped/staked token normalization (`WETH`, `stETH`, `jitoSOL`, `USDC.e`, `WBTC`) | **PASS** |
| `TestFindBestPoolForAsset` | Best audited yield pool discovery | **PASS** |
| `TestEvaluatePerpVenueLongVsShort` | Long vs Short optimal perp venue selection & monthly savings | **PASS** |
| `TestComputeNetYield` | Daily, monthly, and yearly net DeFi yield math | **PASS** |
| `TestBuildAIAdviceScoringAndMovers` | Health Score penalty, Gainers/Losers, MarketRegime, DilutionAudit | **PASS** |
| `TestCMCProOfficialDocSchemas` | Official CMC Pro API JSON schema parsing (`/v3/fear-and-greed/latest`, `/v1/global-metrics/quotes/latest`) | **PASS** |

**Summary:** `8 / 8 PASS`

---

## 2. Full Playwright End-to-End Test Suite (`tests/e2e_prism.py`)

Command: `python -u tests/e2e_prism.py`

| Test ID | Feature / Scenario Tested | Verification Details | Result |
|---|---|---|---|
| `TC-E2E-01` | Backend Live APIs | `/health`, `/api/proof` (`200` coins, live official CMC Pro endpoints & full 64-char SHA-256 receipts), `/api/rwa/tokens` (CMC Pro v5 RWA catalog), `/api/crypto/tokens?q=pendle`, `/api/wallet` (multi-chain activities), `/api/ai/analyze` (`10` CEX & DEX venues + Regime + Sector Rotation + Dilution + Gold Parity), `/api/proxy/icon` | **PASS** |
| `TC-E2E-02` | Backend Auth Lifecycle | Register (`201`) -> Duplicate Conflict (`409`) -> Invalid Password (`401`) -> Valid Login (`200`) -> `/api/auth/me` with Bearer token (`200`) -> Unauthorized without token (`401`) | **PASS** |
| `TC-E2E-03` | Landing Page & Showcase | Hero mockups, 4-tab showcase (`Portfolio`, `Opportunity Finder`, `Perp Opportunities`), carousel controls, Aethereal footer | **PASS** |
| `TC-E2E-04` | Auth UI Flows | Sign In, Create Account (`prism.aethereal.top/u/`), Forgot Password, Back to Landing | **PASS** |
| `TC-E2E-05` | Real Sign In & 5 Core Tabs | Email/password login, all 5 tabs (`Portfolio`, `AI Advisor`, `DeFi Risk`, `Activity`, `Tax`), zero `$0.0000000` artifacts | **PASS** |
| `TC-E2E-06` | Multi-Wallet Management | Invalid address validation, adding labeled wallet (`HL Trader`), blocking `SyncOverlay`, instant switch | **PASS** |
| `TC-E2E-07` | Portfolio Category Filters | Switching `All Assets`, `Perps`, `Wallet`, `DeFi`, `Cash & RWA` tabs | **PASS** |
| `TC-E2E-08` | Global Currency Modal | Searchable modal across ~162 world currencies with country flags (`USD` -> `EUR` -> `USD`) | **PASS** |
| `TC-E2E-09` | Add Asset Modal (4 Tabs) | `Crypto` live search, `RWA` tokenized assets, `Cash` thousand-separator (`5,000,000`), `Metals` Physical Gold auto-merge (`1 g + 1 g = 2 g` in 1 row) & delete | **PASS** |
| `TC-E2E-10` | AI Advisor Intelligence | Market Regime & Alignment, Liquidity & Dilution Audit, Tokenized Gold Parity, 10 Live CEX & DEX Perp Matrix | **PASS** |
| `TC-E2E-11` | DeFi Risk & Guard | Conditional Stress Simulator hidden when no active borrow positions exist | **PASS** |
| `TC-E2E-12` | DeBank-Style Activity | Multi-chain filter pills, category filters (`Perps`, `All`), live search box, Explorer links | **PASS** |
| `TC-E2E-13` | Global Tax Center | Jurisdiction presets, `FIFO`/`LIFO`/`AVG` cost basis, Tax Year selector, verified `.csv` & `.json` file downloads | **PASS** |
| `TC-E2E-14` | Verifiable CMC API Proof | Modal opens cleanly, displays `Recorded Call Receipts` & raw JSON payload | **PASS** |
| `TC-E2E-15` | Portfolio Flex Card | `Obsidian`, `Carbon`, `Receipt` themes, `Hide $` privacy mask, bespoke Prism icons, zero overexplaining eyebrows | **PASS** |
| `TC-E2E-16` | Logout Flow | Sign out button clears `prism_token` from `localStorage` and returns cleanly to Landing Page | **PASS** |
| `TC-E2E-17` | Runtime Stability | Zero uncaught browser `console.error` or `pageerror` events across entire E2E run | **PASS** |

**Summary:** `17 / 17 PASS`
