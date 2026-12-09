# Prism: Engineering Notes & Project Memory

- **Repository:** `https://github.com/Aethereal-Collective/Prism`
- **Hackathon:** Build with CMC: API Hackathon (Plushie) on DoraHacks, Track: `Markets and Trading Tools`
- **CMC Pro API Integration:** 9 official `pro-api.coinmarketcap.com` endpoints (`listings/latest`, `quotes/latest`, `info`, `map`, `categories`, `global-metrics/quotes/latest`, `fear-and-greed/latest`, `v5/real-world-assets/assets/list`, `key/info`), zero unofficial fallbacks, full 64-character SHA-256 receipts in `GET /api/proof`.
- **Verification:** Go unit tests (`8/8 PASS` in `backend/advisor_test.go`), Playwright E2E (`17/17 PASS` in `tests/e2e_prism.py`), Vite production build (`0` errors).
- **Deployment:** Configured via root `vercel.json` using Vercel Multi-Service (`backend` Go `main.go` + `web` Vite). Requires `CMC_API_KEY`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_ANON_KEY` in Vercel Environment Variables.
- **Security Hygiene:** `.env` files, compiled binaries, and large local demo media (`*.mp4`, `*.mp3`) are strictly gitignored. Never commit API keys.
