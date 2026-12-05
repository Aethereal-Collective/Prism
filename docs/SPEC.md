# Technical Specification (SPEC): Catalyst Radar

## 1. System Architecture
```
[ PWA (React + Vite + shadcn/ui) ] <---> [ Golang API Server (:8080) ] <---> [ Polymarket Gamma API ]
[ Chrome Extension (MV3)         ] <--->                                 <---> [ CoinMarketCap Pro API ]
                                                                         <---> [ CMC Official MCP ]
                                                                         <---> [ Telegram Bot API ]
```

## 2. Backend (Golang 1.26)
- **Module:** `github.com/aethereal/catalyst-radar-backend`
- **Port:** `8080` (configurable via `PORT` env var)
- **CORS:** Enabled for PWA dev/prod origins and `chrome-extension://*`.
- **Caching:** In-memory TTL cache (default 60s for quotes/events, 5m for metadata/categories) to protect CMC Startup-tier credits.

### 2.1 REST API Endpoints
- `GET /health` -> Service health, cache stats, and CMC key configuration status (boolean only, never exposes key).
- `GET /api/catalysts?category=all` -> Aggregated list of Polymarket events paired with CMC quotes, Priced-In Gap score, and status (`Lagging`, `Overextended`, `Aligned`).
- `GET /api/catalysts/:id` -> Detailed catalyst view including affected CMC basket, liquidity ratio (`volume_24h / market_cap`), and raw API proof metadata.
- `GET /api/proof?symbol=BTC` -> Returns exact CMC and Polymarket endpoint URLs, latency, and sanitized JSON response snippets for judge/user verification.
- `POST /api/brief` -> Queries CMC Official MCP (`https://mcp.coinmarketcap.com/mcp`) or synthesizes Fear & Greed, momentum, and regime context into 3 concise bullets.
- `GET /api/paper-trades` & `POST /api/paper-trades` -> Stores and evaluates virtual catalyst trades against live CMC quotes.
- `GET /api/alerts` & `POST /api/alerts` -> Manages Telegram/Webhook alert rules; background ticker checks thresholds every 60s.

### 2.2 External Integrations
1. **Polymarket Gamma API (No Key Required):**
   - `GET https://gamma-api.polymarket.com/events?active=true&closed=false&order=volume24hr&ascending=false&limit=30`
2. **CoinMarketCap Pro API (`X-CMC_PRO_API_KEY`):**
   - `GET https://pro-api.coinmarketcap.com/v2/cryptocurrency/quotes/latest`
   - `GET https://pro-api.coinmarketcap.com/v2/cryptocurrency/info`
   - `GET https://pro-api.coinmarketcap.com/v1/global-metrics/quotes/latest`
   - `GET https://pro-api.coinmarketcap.com/v1/cryptocurrency/categories`
3. **CoinMarketCap Official MCP (`X-CMC-MCP-API-KEY`):**
   - `POST https://mcp.coinmarketcap.com/mcp`

### 2.3 Priced-In Gap Formula
- `oddsShift24h` = Polymarket `oneDayPriceChange * 100` (in percentage points)
- `priceShift24h` = CMC `percent_change_24h`
- `gapScore = oddsShift24h - priceShift24h`
  - If `oddsShift24h >= 5` and `priceShift24h <= 2` -> `Lagging`
  - If `priceShift24h >= 8` and `oddsShift24h <= 1` -> `Overextended`
  - Otherwise -> `Aligned`

## 3. Frontend (React + Vite + TypeScript + PWA)
- **UI:** Tailwind CSS + shadcn/ui primitives (clean obsidian/slate aesthetic, high-contrast typography).
- **Motion:**
  - **Framer Motion:** Drawer slide-overs, filter pill layout transitions (`layoutId`), list mount choreography (`AnimatePresence`).
  - **GSAP:** Smooth numeric counters, chart reveal timelines, and subtle hover micro-interactions.
- **PWA:** `vite-plugin-pwa` with Web App Manifest, installable icons, and offline app-shell caching.

## 4. Chrome Extension (Manifest V3)
- `manifest.json`: `permissions: ["activeTab", "storage"]`, host permissions for `x.com`, `twitter.com`, and backend API.
- `content.js`: Lightweight observer scanning visible text for `$BTC`, `$ETH`, `$SOL`, `Fed`, `ETF` and rendering a subtle non-intrusive pill.
- `popup.html` / `popup.js`: 320px clean popup fetching `/api/catalysts` from the Golang backend.
