# Prism: Visual Identity & Design System

## Color Tokens
- **Canvas:** Matte Obsidian (`#0B0D10` / `#0E1013`)
- **Elevated Surface:** Charcoal Slate (`#12151B` / `#14171E`)
- **Primary Brand Accent:** Prism Mint (`#A3F7BF`) with Deep Obsidian Ink (`#0B0E11`) for primary CTAs and positive deltas
- **Primary Text:** Crisp Off-White (`#F2F2EF`)
- **Secondary Neutral:** Cool Graphite (`#7C828D` / `#828894`)
- **Alert / Risk Accent:** Crisp Coral (`#FF5A52`) strictly for negative PnL, liquidation risk, and high-dilution warnings

## Typography
- **Display & Headings:** `Space Grotesk`
- **Body & UI Copy:** `Plus Jakarta Sans`
- **Numeric / Financial Data:** `JetBrains Mono` with tabular alignment

## Layout & Craft Principles
- Open editorial spacing (`max-w-6xl` workspace) with hairline dividers (`rgba(255,255,255,0.08)`).
- Official token and exchange logos sourced from CoinMarketCap CDN (`s2.coinmarketcap.com`) plus bespoke duotone SVG category marks (`PrismIcons.tsx`).
- Smooth, eye-friendly Framer Motion transitions without harsh flashes or layout shift.
- Custom translucent dark scrollbars (`index.css`) and inline dark HTML background (`#0B0D10`) to prevent white flashes on initial load.
