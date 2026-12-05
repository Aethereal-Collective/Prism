# Architecture Decision Records (ADR): Catalyst Radar

## ADR-001: Golang for Backend API & Aggregator
- **Status:** Accepted
- **Context:** We need a fast, low-overhead backend to aggregate Polymarket Gamma API, CoinMarketCap Pro API, CMC MCP, and run background alert workers while keeping API keys strictly server-side.
- **Decision:** Use Golang (`go1.26`) with standard `net/http` (enhanced Go 1.22+ pattern routing) and minimal dependencies.
- **Consequences:** Single binary deployment, fast concurrent API fetching via goroutines, zero Node.js dependency bloat on the server.

## ADR-002: React + Vite + shadcn/ui + Tailwind + PWA for Web Client
- **Status:** Accepted
- **Context:** The user requested a clean UX Progressive Web App (PWA) using React, shadcn/ui, and Tailwind CSS, paired with a Golang backend.
- **Decision:** Use Vite + React + TypeScript + `vite-plugin-pwa` + Tailwind CSS + shadcn/ui components.
- **Consequences:** Instant HMR, full control over PWA service worker and manifest, and clean separation from the Go API server.

## ADR-003: GSAP + Framer Motion for Clean Choreography
- **Status:** Accepted
- **Context:** The product requires smooth, calm transitions and micro-interactions without jarring layout jumps or AI-slop animations.
- **Decision:** Use Framer Motion for React layout/drawer/filter transitions (`AnimatePresence`, `layoutId`) and GSAP for numeric count-ups and chart entrance timelines.
- **Consequences:** Crisp, predictable 60fps UI transitions that respect `prefers-reduced-motion`.

## ADR-004: Server-Side TTL Caching + API Proof Endpoint
- **Status:** Accepted
- **Context:** CoinMarketCap Startup-tier has monthly credit limits, and hackathon judges require visible evidence of real API calls (code + response).
- **Decision:** Cache CMC responses in-memory for 60s on the Go backend and expose `/api/proof` returning sanitized endpoint URLs and live JSON payloads.
- **Consequences:** Protects API credits during demos/traffic spikes while providing 100% transparency.

## ADR-005: Chrome Extension Manifest V3 Sharing Backend API
- **Status:** Accepted
- **Context:** Users need daily utility on X/Twitter and news sites without configuring separate API keys in the browser.
- **Decision:** Build a lightweight MV3 extension (`extension/`) that talks to the same Go backend API.
- **Consequences:** Zero API key exposure in the extension and consistent data across PWA and browser extension.
