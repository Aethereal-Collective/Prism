import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Lightbulb, Loader2 } from "lucide-react";

const SYNC_STAGES = [
  "Scanning multi-chain spot balances",
  "Checking DeFi lending & staking positions",
  "Syncing perpetual futures & margin health",
  "Reconciling live FX, metals & RWA valuations"
];

const TIPS_OF_THE_DAY = [
  "Keep lending Health Factor above 1.80 to survive sudden 25% market wicks without forced liquidation.",
  "Funding rates vary sharply across CEX and DEX venues. Compare 10 live venues in AI Advisor before holding a perp overnight.",
  "Revoke unused Unlimited token approvals periodically to cut smart-contract exploit exposure.",
  "Track fiat cash, physical gold, and tokenized RWA alongside on-chain wallets to measure true net worth.",
  "High leverage compresses liquidation distance faster than expected. At 20x, a 4% move can wipe out isolated margin.",
  "Use All Wallets mode to inspect aggregate risk and net exposure across EVM and Solana addresses in one view.",
  "Idle stablecoins in spot wallets earn 0%. Check audited pools with high TVL before moving idle capital.",
  "Positive perp funding means longs pay shorts. Shorting on the highest positive-funding venue turns funding into yield.",
  "Simulate a 30% drawdown in DeFi Risk before borrowing more against volatile collateral.",
  "Switch display currency anytime from the sidebar to evaluate your entire portfolio in your home currency."
];

interface Props {
  open: boolean;
  label: string;
}

export function SyncOverlay({ open, label }: Props) {
  const [stageIdx, setStageIdx] = useState(0);
  const [tipIdx, setTipIdx] = useState(() => Math.floor(Math.random() * TIPS_OF_THE_DAY.length));

  useEffect(() => {
    if (!open) return;
    setStageIdx(0);
    setTipIdx(Math.floor(Math.random() * TIPS_OF_THE_DAY.length));

    const stageTimer = window.setInterval(() => {
      setStageIdx((prev) => (prev < SYNC_STAGES.length - 1 ? prev + 1 : prev));
    }, 1800);

    const tipTimer = window.setInterval(() => {
      setTipIdx((prev) => (prev + 1) % TIPS_OF_THE_DAY.length);
    }, 4200);

    return () => {
      window.clearInterval(stageTimer);
      window.clearInterval(tipTimer);
    };
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="status"
          aria-live="polite"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1013]/82 p-4 backdrop-blur-md select-none"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.2 }}
            className="w-full max-w-md rounded-3xl border border-white/[0.1] bg-[#12151C] p-7 shadow-2xl"
          >
            <div className="flex flex-col items-center text-center">
              <div className="relative flex h-12 w-12 items-center justify-center rounded-2xl border border-[#A3F7BF]/30 bg-[#A3F7BF]/10">
                <Loader2 className="h-5 w-5 animate-spin text-[#A3F7BF]" />
              </div>

              <h3 className="mt-4 font-display text-base font-semibold text-[#F2F2EF]">
                Syncing Portfolio
              </h3>
              <div className="mt-1 font-mono text-xs text-[#A3F7BF]">{label}</div>

              <div className="mt-4 h-1 w-full overflow-hidden rounded-full bg-white/[0.06]">
                <motion.div
                  className="h-full rounded-full bg-[#A3F7BF]"
                  initial={{ width: "16%" }}
                  animate={{ width: `${Math.min(92, 24 + stageIdx * 22)}%` }}
                  transition={{ duration: 0.6, ease: "easeOut" }}
                />
              </div>

              <div className="mt-2.5 h-4 text-[11px] text-[#828894]">
                <AnimatePresence mode="wait">
                  <motion.span
                    key={stageIdx}
                    initial={{ opacity: 0, y: 3 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -3 }}
                    transition={{ duration: 0.2 }}
                    className="inline-block"
                  >
                    {SYNC_STAGES[stageIdx]}...
                  </motion.span>
                </AnimatePresence>
              </div>
            </div>

            <div className="mt-6 rounded-2xl border border-white/[0.07] bg-[#0B0D10] p-4">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#A3F7BF]">
                <Lightbulb className="h-3.5 w-3.5" />
                <span>Tip of the Day</span>
              </div>
              <div className="mt-2 min-h-[44px] text-xs leading-relaxed text-[#C4C8D1]">
                <AnimatePresence mode="wait">
                  <motion.p
                    key={tipIdx}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.25 }}
                  >
                    {TIPS_OF_THE_DAY[tipIdx]}
                  </motion.p>
                </AnimatePresence>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
