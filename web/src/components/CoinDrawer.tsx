import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, Check, Plus, X } from "lucide-react";
import type { CoinMarket } from "@/types";
import { type CurrencyCode, formatMoney, formatPct } from "@/lib/utils";
import { CoinIcon, Sparkline } from "./Sparkline";

interface Props {
  coin: CoinMarket | null;
  currency: CurrencyCode;
  onClose: () => void;
  onAddHolding: (symbol: string, amount: number, buyPrice: number) => Promise<void>;
  onCreateAlert: (symbol: string, targetPrice: number) => Promise<void>;
}

export function CoinDrawer({ coin, currency, onClose, onAddHolding, onCreateAlert }: Props) {
  const [amount, setAmount] = useState("1");
  const [buyPrice, setBuyPrice] = useState("");
  const [targetPrice, setTargetPrice] = useState("");
  const [added, setAdded] = useState(false);
  const [alerted, setAlerted] = useState(false);

  useEffect(() => {
    if (coin) {
      setBuyPrice(String(coin.price));
      setTargetPrice(String(Math.round(coin.price * 1.1 * 100) / 100));
      setAdded(false);
      setAlerted(false);
    }
  }, [coin?.symbol]);

  if (!coin) return null;

  return (
    <AnimatePresence>
      <motion.div
        key="backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs"
      />
      <motion.aside
        key="drawer"
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={{ type: "spring", damping: 32, stiffness: 320 }}
        className="fixed right-0 top-0 z-50 flex h-full w-full max-w-lg flex-col border-l border-white/10 bg-[#12151B] text-[#F2F2EF] shadow-2xl"
      >
        <div className="flex items-start justify-between border-b border-white/[0.08] px-6 py-5">
          <div className="flex items-center gap-3">
            <CoinIcon id={coin.id} symbol={coin.symbol} />
            <div>
              <span className="font-mono text-xs text-[#828894]">#{coin.rank}</span>
              <h2 className="font-display text-xl font-semibold">
                {coin.name} <span className="text-[#828894]">{coin.symbol}</span>
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#828894] hover:bg-white/[0.05] hover:text-[#F2F2EF] cursor-pointer"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-5">
            <div>
              <div className="font-mono text-3xl font-semibold tabular-nums">
                {formatMoney(coin.price, currency)}
              </div>
              <div className="mt-1 flex items-center gap-3 font-mono text-xs">
                <span className={coin.percent_change_24h >= 0 ? "text-[#A3F7BF]" : "text-[#FF5A52]"}>
                  24h {formatPct(coin.percent_change_24h)}
                </span>
                <span className={coin.percent_change_7d >= 0 ? "text-[#A3F7BF]" : "text-[#FF5A52]"}>
                  7d {formatPct(coin.percent_change_7d)}
                </span>
              </div>
            </div>
            <Sparkline
              change1h={coin.percent_change_1h}
              change24h={coin.percent_change_24h}
              change7d={coin.percent_change_7d}
              width={110}
              height={36}
            />
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-white/[0.08] bg-[#15181F] p-3.5">
              <div className="text-[#828894]">Market Cap</div>
              <div className="mt-1 font-mono text-sm font-semibold">
                {formatMoney(coin.market_cap, currency)}
              </div>
            </div>
            <div className="rounded-xl border border-white/[0.08] bg-[#15181F] p-3.5">
              <div className="text-[#828894]">24h Volume</div>
              <div className="mt-1 font-mono text-sm font-semibold">
                {formatMoney(coin.volume_24h, currency)}
              </div>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-white/[0.08] bg-[#15181F] p-4">
            <div className="text-xs font-semibold">Add to Wallet</div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] text-[#828894]">Quantity ({coin.symbol})</label>
                <input
                  type="number"
                  step="any"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-white/10 bg-[#0E1013] px-2.5 font-mono text-xs text-[#F2F2EF] focus:border-[#A3F7BF]/50 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] text-[#828894]">Buy Price (USD)</label>
                <input
                  type="number"
                  step="any"
                  value={buyPrice}
                  onChange={(e) => setBuyPrice(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-white/10 bg-[#0E1013] px-2.5 font-mono text-xs text-[#F2F2EF] focus:border-[#A3F7BF]/50 focus:outline-none"
                />
              </div>
            </div>
            <button
              disabled={added}
              onClick={async () => {
                await onAddHolding(coin.symbol, Number(amount) || 1, Number(buyPrice) || coin.price);
                setAdded(true);
              }}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[#A3F7BF] text-xs font-semibold text-[#0B0E11] hover:bg-[#8deea9] disabled:opacity-60 cursor-pointer"
            >
              {added ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              {added ? "Saved to Wallet" : "Save Position"}
            </button>
          </div>

          <div className="space-y-3 rounded-xl border border-white/[0.08] bg-[#15181F] p-4">
            <div className="text-xs font-semibold">Price Alert</div>
            <div className="flex gap-2">
              <input
                type="number"
                step="any"
                value={targetPrice}
                onChange={(e) => setTargetPrice(e.target.value)}
                className="h-9 flex-1 rounded-lg border border-white/10 bg-[#0E1013] px-2.5 font-mono text-xs text-[#F2F2EF] focus:border-[#A3F7BF]/50 focus:outline-none"
              />
              <button
                disabled={alerted}
                onClick={async () => {
                  await onCreateAlert(coin.symbol, Number(targetPrice) || coin.price);
                  setAlerted(true);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-[#0E1013] px-3 text-xs font-medium text-[#F2F2EF] hover:bg-white/[0.04] disabled:opacity-60 cursor-pointer"
              >
                {alerted ? <Check className="h-3.5 w-3.5 text-[#A3F7BF]" /> : <Bell className="h-3.5 w-3.5" />}
                {alerted ? "Armed" : "Set Alert"}
              </button>
            </div>
          </div>
        </div>
      </motion.aside>
    </AnimatePresence>
  );
}
