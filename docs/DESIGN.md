# Design Guide: Catalyst Radar

## 1. Design Mode & Direction
- **Mode:** Operate (Precision Trading & Market Intelligence Tool)
- **Aesthetic:** Obsidian Precision / High-Contrast Editorial Terminal
- **Core Principle:** Calm, zero-noise surface where only actionable market divergences carry color. No decorative glow, no blinking dots, no stacked card borders.

## 2. Color Tokens
| Token | Hex | Usage |
|---|---|---|
| `bg-canvas` | `#0E1013` | Primary application background |
| `bg-surface` | `#12151B` | List containers, drawers, popups |
| `bg-elevated` | `#171B23` | Hover states, brief panels, secondary buttons |
| `border-hairline` | `rgba(255,255,255,0.08)` | Structural dividers and container edges |
| `text-primary` | `#F2F2EF` | Headlines, prices, primary labels |
| `text-muted` | `#828894` | Categories, timestamps, secondary metadata |
| `accent-signal` | `#A3F7BF` | Positive odds, Lagging opportunity, primary CTA |
| `accent-ink` | `#0B0E11` | Text placed on `accent-signal` |
| `accent-alert` | `#FF5A52` | Negative shifts, Overextended warning |

## 3. Typography
- **Display:** `Space Grotesk` (600/700) for brand title, drawer headings, and event titles.
- **UI & Body:** `Inter` (400/500/600) for controls, filters, and brief bullets.
- **Numeric / Data:** `JetBrains Mono` (400/500/600) with `tabular-nums` for prices, percentages, and API proof JSON.

## 4. Motion & Choreography
- **Framer Motion:** Spring slide-over drawer (`damping: 32, stiffness: 320`), shared `layoutId` navigation pill, `AnimatePresence` tab crossfades (`200ms`).
- **GSAP:** Staggered list entrance (`y: 10 -> 0`, `35ms` stagger, `power2.out`) and smooth numeric updates.
- **Restraint:** Respect `prefers-reduced-motion`, zero overshoot bounce on data rows, zero idle looping animations.
