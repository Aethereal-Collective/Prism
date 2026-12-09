# Prism: Architecture Decision Records (ADR)

## ADR-001: Pure Official CoinMarketCap Pro API with Zero Unofficial Fallbacks
- **Decision:** Route all CoinMarketCap data exclusively through official `https://pro-api.coinmarketcap.com` endpoints (`v1`, `v2`, `v3`, `v5`) authenticated via `X-CMC_PRO_API_KEY`, removing all unofficial `data-api/v3` scraping and third-party sentiment fallbacks.
- **Rationale:** Guarantees schema fidelity, transparent credit accounting, and verifiable 64-character SHA-256 call receipts at `GET /api/proof`.

## ADR-002: Go Single-Binary Backend + Concurrent Multi-Chain Fan-Out
- **Decision:** Build the API server in Go using `sync.WaitGroup` goroutines and `TTLCache`.
- **Rationale:** Scanning 7 blockchains, 10 perpetual venues, DeFiLlama pools, and CMC Pro endpoints concurrently completes within a few seconds while keeping memory footprint minimal and compatible with Vercel Go Services.

## ADR-003: Vercel Multi-Service Deployment (`vercel.json`)
- **Decision:** Deploy `backend` (Go `main.go`) and `web` (Vite React SPA) as a unified Vercel Services project under a single origin (`/api/*` -> `backend`, `/*` -> `web`), storing ephemeral local state in `os.TempDir()` when `VERCEL` env is present.
- **Rationale:** Eliminates cross-origin cookie/CORS friction and allows zero-config production deployment directly from GitHub.

## ADR-004: Strict Portfolio-Scoped AI Intelligence
- **Decision:** Lock AI Advisor recommendations, dilution audits, and perpetual venue benchmarks strictly to positions held in the user's wallet or manual off-chain holdings.
- **Rationale:** Prevents generic or fabricated benchmarks and keeps every dollar-impact recommendation verifiable against the user's real balances.
