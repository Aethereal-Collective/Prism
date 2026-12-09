# Prism: Technical & API Specification

## 1. System Architecture
- **Backend (`backend/`):** Go 1.22+ standard `net/http` server (`main.go`, `clients.go`, `advisor.go`, `defi.go`), listening on `PORT` (default `:8080`). Uses in-memory TTL caching (`TTLCache`) to protect API rate limits and `/tmp/prism-data` automatically on Vercel serverless environments.
- **Frontend (`web/`):** React + TypeScript + Vite + Tailwind CSS v4 + Framer Motion PWA. All API calls route via relative `/api/*` paths.
- **Deployment (`vercel.json`):** Vercel Multi-Service config mapping `backend` (`framework: "go"`, `entrypoint: "main.go"`) to `/api/(.*)` and `/health`, and `web` (`framework: "vite"`) to `/(.*)`.

## 2. Official CoinMarketCap Pro API Endpoints (9 Active)
All CoinMarketCap requests authenticate strictly via `X-CMC_PRO_API_KEY` from environment variables against `https://pro-api.coinmarketcap.com` with zero unofficial fallbacks. Every live call records a full 64-character SHA-256 payload digest.

| # | Endpoint | Cache TTL | Role |
|---|---|---|---|
| 1 | `GET /v1/cryptocurrency/listings/latest?limit=200&convert=USD` | 60s | Spot prices, 24h delta, float/FDV dilution, 24h Vol/MCap liquidity |
| 2 | `GET /v2/cryptocurrency/quotes/latest` | 2m | Long-tail symbol quotes & batched ID hydration for Crypto search |
| 3 | `GET /v2/cryptocurrency/info` | 6h | Token launch dates & official websites for Dilution Audit |
| 4 | `GET /v1/cryptocurrency/map?listing_status=active&limit=5000` | 60m | 5,000+ active crypto search index (0 credits) |
| 5 | `GET /v1/cryptocurrency/categories?limit=18` | 15m | Sector Rotation 24h market cap delta |
| 6 | `GET /v1/global-metrics/quotes/latest` | 90s | BTC/ETH Dominance, Global Market Cap & 24h Volume |
| 7 | `GET /v3/fear-and-greed/latest` | 5m | Market Regime Alignment vs user perp leverage |
| 8 | `GET /v5/real-world-assets/assets/list?limit=100` | 15m | Tokenized RWA catalog (gold, equities, ETFs, treasuries) |
| 9 | `GET /v1/key/info` | 5m | Live monthly credit quota verification in `/api/proof` |

## 3. Prism HTTP API Surface
- `GET /health` -> Service health and `cmc_configured` flag
- `GET /api/proof` -> Dynamic live CoinMarketCap Pro receipts (HTTP status, latency, full 64-char SHA-256 hash, `key_info`, raw preview)
- `GET /api/wallet?address=...` -> 7-chain spot, DeFi, Hyperliquid perps, Polymarket, and multi-chain activity
- `POST /api/ai/analyze` -> Portfolio-scoped AI Health Score, Market Regime, Sector Rotation, Dilution Audit, Gold Parity, Idle Yield, and 10-venue Perp Matrix
- `GET /api/rwa/tokens` -> Official CMC Pro v5 RWA catalog
- `GET /api/crypto/tokens?q=...` -> Server-side debounced search across 5,000+ CMC coins
- `GET /api/proxy/icon?url=...` -> Allowlisted CORS-safe token/chain icon proxy for PNG Flex Cards
- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` -> Account auth & wallet persistence
