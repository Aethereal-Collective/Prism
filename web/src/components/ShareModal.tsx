import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Download, Eye, EyeOff, X } from "lucide-react";
import { type CurrencyCode, formatMoney, formatPct } from "@/lib/utils";
import {
  type CardTheme,
  type FlexHolding,
  type PortfolioBreakdown,
  downloadPortfolioCard
} from "@/lib/shareCard";
import { ChainIcon, CoinIcon } from "@/components/Sparkline";
import { CurrencyFlag, MetalEmblem } from "@/components/AddAssetModal";
import {
  BullionBarIcon,
  DefiMatrixIcon,
  PerpBoltIcon,
  SpotVaultIcon
} from "@/components/PrismIcons";

interface Props {
  open: boolean;
  onClose: () => void;
  totalUSD: number;
  pnlUSD: number;
  pnlPct: number;
  holdings: FlexHolding[];
  currency: CurrencyCode;
  username?: string;
  activeChains?: string[];
  breakdown?: PortfolioBreakdown;
}

function FlexHoldingIcon({ h }: { h: FlexHolding }) {
  if (h.kind === "metal") return <MetalEmblem symbol={h.symbol} size="sm" />;
  if (h.kind === "cash") return <CurrencyFlag code={h.symbol} size="sm" />;
  if (h.logo_url) {
    return (
      <img
        src={h.logo_url}
        alt={h.symbol}
        className="h-7 w-7 shrink-0 rounded-full border border-white/10 bg-[#1A1E26] object-cover"
      />
    );
  }
  return <CoinIcon id={h.coin_id || 0} symbol={h.symbol.replace("-PERP", "")} />;
}

export function ShareModal({
  open,
  onClose,
  totalUSD,
  pnlUSD,
  pnlPct,
  holdings,
  currency,
  username = "",
  activeChains = [],
  breakdown = { walletUSD: 0, perpsUSD: 0, defiUSD: 0, offchainUSD: 0 }
}: Props) {
  const [theme, setTheme] = useState<CardTheme>("obsidian");
  const [hideBalances, setHideBalances] = useState(false);

  if (!open) return null;

  const positive = pnlPct >= 0;
  const accentText = positive ? "text-[#A3F7BF]" : "text-[#FF5A52]";
  const accentHex = positive ? "#A3F7BF" : "#FF5A52";
  const today = new Date().toISOString().slice(0, 10);

  const allocSegments = [
    { key: "spot", label: "Spot", val: breakdown.walletUSD, color: "#A3F7BF", icon: <SpotVaultIcon className="h-4 w-4" /> },
    { key: "perps", label: "Perps", val: breakdown.perpsUSD, color: "#38BDF8", icon: <PerpBoltIcon className="h-4 w-4" /> },
    { key: "defi", label: "DeFi", val: breakdown.defiUSD, color: "#A78BFA", icon: <DefiMatrixIcon className="h-4 w-4" /> },
    { key: "offchain", label: "Metals & Cash", val: breakdown.offchainUSD, color: "#FBBF24", icon: <BullionBarIcon variant="gold" className="h-4 w-4" /> }
  ];
  const allocTotal = Math.max(
    1,
    allocSegments.reduce((s, x) => s + Math.max(0, x.val), 0)
  );

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 10 }}
          transition={{ duration: 0.2 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-2xl rounded-3xl border border-white/[0.1] bg-[#11141B] p-6 shadow-2xl"
        >
          <div className="mb-5 flex items-center justify-between">
            <h3 className="font-display text-lg font-semibold text-[#F2F2EF]">Portfolio Flex Card</h3>
            <button
              onClick={onClose}
              aria-label="Close"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 text-[#828894] hover:border-white/25 hover:text-[#F2F2EF] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1 rounded-full border border-white/[0.08] bg-[#0B0D10] p-1">
              {(
                [
                  { id: "obsidian", label: "Obsidian" },
                  { id: "carbon", label: "Carbon" },
                  { id: "receipt", label: "Receipt" }
                ] as { id: CardTheme; label: string }[]
              ).map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTheme(t.id)}
                  className={`rounded-full px-3.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    theme === t.id
                      ? "bg-[#A3F7BF] font-semibold text-[#0B0E11]"
                      : "text-[#828894] hover:text-[#F2F2EF]"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <button
              onClick={() => setHideBalances((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#15181F] px-3.5 py-1.5 text-xs font-medium text-[#D6D8DF] hover:border-white/25 cursor-pointer"
            >
              {hideBalances ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              {hideBalances ? "Show $" : "Hide $"}
            </button>
          </div>

          {theme === "receipt" ? (
            <div className="rounded-2xl border border-black/10 bg-[#F4F4F0] p-6 font-mono text-[#0B0E11] shadow-inner">
              <div className="flex items-center justify-between border-b border-dashed border-black/25 pb-3.5">
                <span className="font-display text-sm font-bold tracking-tight">
                  PRISM RECEIPT {username ? `· @${username}` : ""}
                </span>
                <span className="text-[11px] text-black/55">{today}</span>
              </div>
              <div className="space-y-2.5 border-b border-dashed border-black/25 py-4 text-xs">
                {holdings.slice(0, 4).map((h) => (
                  <div key={h.id} className="flex items-center justify-between">
                    <span className="flex items-center gap-2 font-medium">
                      <span>{h.symbol}</span>
                      <span className="text-[10px] text-black/45">{h.weight_pct.toFixed(0)}%</span>
                    </span>
                    <span
                      className={`font-semibold ${
                        h.pnl_pct >= 0 ? "text-emerald-700" : "text-red-600"
                      }`}
                    >
                      {formatPct(h.pnl_pct)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex items-end justify-between pt-4">
                <div className="text-base font-bold text-black/85">
                  {hideBalances ? "••••••" : formatMoney(totalUSD, currency)}
                </div>
                <div
                  className={`text-2xl font-bold ${
                    positive ? "text-emerald-700" : "text-red-600"
                  }`}
                >
                  {formatPct(pnlPct)}
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-black/10 pt-3 text-[10px] text-black/50">
                <span>prism.aethereal.top</span>
                <span className="font-display font-semibold text-black/70">æthereal</span>
              </div>
            </div>
          ) : (
            <div
              className={`relative overflow-hidden rounded-2xl border border-white/[0.14] p-6 shadow-2xl ${
                theme === "obsidian" ? "bg-[#090B0E]" : "bg-[#0E1015]"
              }`}
              style={
                theme === "obsidian"
                  ? {
                      backgroundImage: positive
                        ? "radial-gradient(ellipse 75% 65% at 88% 6%, rgba(163, 247, 191, 0.22), transparent 68%)"
                        : "radial-gradient(ellipse 75% 65% at 88% 6%, rgba(255, 90, 82, 0.22), transparent 68%)"
                    }
                  : undefined
              }
            >
              {/* Header: Prism + @handle | Active Chain Icons + Date */}
              <div className="relative z-10 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <svg viewBox="0 0 256 256" className="h-5 w-5" fill="none">
                    <polygon points="44,186 114,48 158,48 88,186" fill="#A3F7BF" />
                    <polygon points="98,208 168,70 212,70 142,208" fill="#F2F2EF" />
                  </svg>
                  <span className="font-display text-sm font-semibold text-[#F2F2EF]">Prism</span>
                  {username && (
                    <span className="rounded-md bg-white/[0.06] px-2 py-0.5 font-mono text-[11px] text-[#9EA4B0]">
                      @{username}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  {activeChains.length > 0 && (
                    <div className="flex items-center -space-x-1.5">
                      {activeChains.slice(0, 5).map((ch) => (
                        <div
                          key={ch}
                          className="rounded-full border border-[#090B0E] bg-[#15181F] p-0.5"
                          title={ch}
                        >
                          <ChainIcon chain={ch} />
                        </div>
                      ))}
                    </div>
                  )}
                  <span className="font-mono text-[11px] text-[#7C828D]">{today}</span>
                </div>
              </div>

              {/* Hero: Net Worth + Big Return + Glowing Curve */}
              <div className="relative z-10 mt-6 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <div className="font-display text-4xl font-bold tracking-tight text-[#F2F2EF] tabular-nums sm:text-5xl">
                    {hideBalances ? "••••••" : formatMoney(totalUSD, currency)}
                  </div>
                  <div className="mt-2.5 flex items-center gap-2.5 font-mono">
                    <span className={`text-2xl font-bold tabular-nums ${accentText}`}>
                      {formatPct(pnlPct)}
                    </span>
                    {!hideBalances && (
                      <span
                        className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                          positive
                            ? "bg-[#A3F7BF]/15 text-[#A3F7BF]"
                            : "bg-[#FF5A52]/15 text-[#FF5A52]"
                        }`}
                      >
                        {pnlUSD >= 0 ? "+" : ""}
                        {formatMoney(pnlUSD, currency)}
                      </span>
                    )}
                  </div>
                </div>

                <svg width="160" height="64" viewBox="0 0 160 64" fill="none" className="shrink-0">
                  <defs>
                    <linearGradient id="flexCurveGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={accentHex} stopOpacity="0.32" />
                      <stop offset="100%" stopColor={accentHex} stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path
                    d={
                      positive
                        ? "M4 54 L26 48 L48 50 L72 36 L96 28 L118 32 L138 16 L156 8 L156 64 L4 64 Z"
                        : "M4 14 L26 22 L48 18 L72 32 L96 40 L118 36 L138 50 L156 56 L156 64 L4 64 Z"
                    }
                    fill="url(#flexCurveGrad)"
                  />
                  <path
                    d={
                      positive
                        ? "M4 54 L26 48 L48 50 L72 36 L96 28 L118 32 L138 16 L156 8"
                        : "M4 14 L26 22 L48 18 L72 32 L96 40 L118 36 L138 50 L156 56"
                    }
                    stroke={accentHex}
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>

              {/* Whole Portfolio Allocation Bar + 4 Icon Breakdown */}
              <div className="relative z-10 mt-6 space-y-3">
                <div className="flex h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                  {allocSegments.map((seg) => {
                    const pct = (Math.max(0, seg.val) / allocTotal) * 100;
                    if (pct < 0.5) return null;
                    return (
                      <div
                        key={seg.key}
                        style={{ width: `${pct}%`, backgroundColor: seg.color }}
                        className="h-full first:rounded-l-full last:rounded-r-full"
                      />
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {allocSegments.map((seg) => {
                    const pct = (Math.max(0, seg.val) / allocTotal) * 100;
                    return (
                      <div
                        key={seg.key}
                        className="flex items-center gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.02] px-2.5 py-2"
                      >
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/[0.07] bg-[#0D1016]">
                          {seg.icon}
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-[10px] text-[#7C828D]">{seg.label}</div>
                          <div className="truncate font-mono text-[11px] font-semibold text-[#F2F2EF]">
                            {hideBalances ? `${pct.toFixed(0)}%` : formatMoney(seg.val, currency)}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Deduplicated Top Holdings with Real Logos */}
              {holdings.length > 0 && (
                <div className="relative z-10 mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {holdings.slice(0, 3).map((h) => (
                    <div
                      key={h.id}
                      className="flex items-center justify-between gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <FlexHoldingIcon h={h} />
                        <div className="min-w-0">
                          <div className="truncate font-display text-xs font-semibold text-[#F2F2EF]">
                            {h.symbol}
                          </div>
                          <div className="font-mono text-[10px] text-[#7C828D]">
                            {h.weight_pct.toFixed(0)}% weight
                          </div>
                        </div>
                      </div>
                      <div className="shrink-0 text-right font-mono">
                        <div
                          className={`text-xs font-semibold ${
                            h.pnl_pct >= 0 ? "text-[#A3F7BF]" : "text-[#FF5A52]"
                          }`}
                        >
                          {formatPct(h.pnl_pct)}
                        </div>
                        {!hideBalances && (
                          <div className="text-[10px] text-[#828894]">
                            {formatMoney(h.value_usd, currency)}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="relative z-10 mt-5 flex items-center justify-between border-t border-white/[0.08] pt-3.5 text-[11px]">
                <span className="font-mono text-[#7C828D]">prism.aethereal.top</span>
                <span className="font-display font-semibold text-[#D6D8DF]">æthereal</span>
              </div>
            </div>
          )}

          <div className="mt-5 flex justify-end">
            <button
              onClick={() =>
                downloadPortfolioCard(
                  totalUSD,
                  pnlUSD,
                  pnlPct,
                  holdings,
                  hideBalances,
                  currency,
                  theme,
                  username,
                  breakdown,
                  activeChains
                )
              }
              className="inline-flex h-10 items-center gap-2 rounded-full bg-[#A3F7BF] px-5 text-xs font-semibold text-[#0B0E11] transition-colors hover:bg-[#8deea9] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Download PNG
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
