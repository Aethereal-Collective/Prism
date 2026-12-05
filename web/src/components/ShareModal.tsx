import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Download, Eye, EyeOff, X } from "lucide-react";
import type { Holding } from "@/types";
import { type CurrencyCode, formatMoney, formatPct } from "@/lib/utils";
import { type CardTheme, downloadPortfolioCard } from "@/lib/shareCard";

interface Props {
  open: boolean;
  onClose: () => void;
  totalUSD: number;
  pnlUSD: number;
  pnlPct: number;
  holdings: Holding[];
  currency: CurrencyCode;
}

export function ShareModal({
  open,
  onClose,
  totalUSD,
  pnlUSD,
  pnlPct,
  holdings,
  currency
}: Props) {
  const [theme, setTheme] = useState<CardTheme>("obsidian");
  const [hideBalances, setHideBalances] = useState(false);

  if (!open) return null;

  const positive = pnlPct >= 0;
  const accentText = positive ? "text-[#A3F7BF]" : "text-[#FF5A52]";
  const today = new Date().toISOString().slice(0, 10);

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 10 }}
          transition={{ duration: 0.22 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-xl rounded-3xl border border-white/[0.1] bg-[#11141B] p-6 shadow-2xl"
        >
          <div className="mb-5 flex items-center justify-between">
            <h3 className="font-display text-lg font-semibold text-[#F2F2EF]">PnL Card</h3>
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
                  PRISM RECEIPT
                </span>
                <span className="text-[11px] text-black/55">{today}</span>
              </div>
              <div className="space-y-2 border-b border-dashed border-black/25 py-4 text-xs">
                {holdings.slice(0, 4).map((h) => (
                  <div key={h.id} className="flex items-center justify-between">
                    <span className="font-medium">
                      {h.symbol} {hideBalances ? "" : `× ${h.amount}`}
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
                <div>
                  <div className="text-[10px] text-black/55">NET RETURN</div>
                  <div className="text-xs font-medium text-black/75">
                    {hideBalances ? "••••••" : formatMoney(totalUSD, currency)}
                  </div>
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
                        ? "radial-gradient(ellipse 75% 65% at 88% 8%, rgba(163, 247, 191, 0.22), transparent 68%)"
                        : "radial-gradient(ellipse 75% 65% at 88% 8%, rgba(255, 90, 82, 0.22), transparent 68%)"
                    }
                  : undefined
              }
            >
              <svg
                viewBox="0 0 256 256"
                aria-hidden="true"
                className="pointer-events-none absolute -right-4 top-8 h-48 w-48 opacity-[0.06]"
                fill="none"
              >
                <polygon points="44,186 114,48 158,48 88,186" fill={positive ? "#A3F7BF" : "#FF5A52"} />
                <polygon points="98,208 168,70 212,70 142,208" fill="#F2F2EF" />
              </svg>

              <div className="relative z-10 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <svg viewBox="0 0 256 256" className="h-4.5 w-4.5" fill="none">
                    <polygon points="44,186 114,48 158,48 88,186" fill="#A3F7BF" />
                    <polygon points="98,208 168,70 212,70 142,208" fill="#F2F2EF" />
                  </svg>
                  <span className="font-display text-sm font-semibold text-[#F2F2EF]">Prism</span>
                </div>
                <span className="font-mono text-[11px] text-[#7C828D]">{today}</span>
              </div>

              <div className="relative z-10 mt-6">
                <div className="text-xs text-[#8A909E]">Portfolio Return</div>
                <div className={`mt-1 font-mono text-5xl font-bold tracking-tight tabular-nums ${accentText}`}>
                  {formatPct(pnlPct)}
                </div>
                <div className="mt-2 flex items-center gap-2.5 font-mono text-xs text-[#D6D8DF]">
                  <span>{hideBalances ? "••••••" : formatMoney(totalUSD, currency)}</span>
                  {!hideBalances && (
                    <span className={`rounded px-1.5 py-0.5 text-[11px] ${positive ? "bg-[#A3F7BF]/12 text-[#A3F7BF]" : "bg-[#FF5A52]/12 text-[#FF5A52]"}`}>
                      {pnlUSD >= 0 ? "+" : ""}
                      {formatMoney(pnlUSD, currency)}
                    </span>
                  )}
                </div>
              </div>

              <div className="relative z-10 mt-6 grid grid-cols-3 gap-2.5">
                {holdings.slice(0, 3).map((h) => (
                  <div
                    key={h.id}
                    className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-3 backdrop-blur-xs"
                  >
                    <div className="font-display text-xs font-semibold text-[#F2F2EF]">
                      {h.symbol}
                    </div>
                    <div
                      className={`mt-1 font-mono text-xs font-semibold ${
                        h.pnl_pct >= 0 ? "text-[#A3F7BF]" : "text-[#FF5A52]"
                      }`}
                    >
                      {formatPct(h.pnl_pct)}
                    </div>
                  </div>
                ))}
              </div>

              <div className="relative z-10 mt-6 flex items-center justify-between border-t border-white/[0.08] pt-3.5 text-[11px]">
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
                  theme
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
