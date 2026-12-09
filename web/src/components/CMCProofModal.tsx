import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, Loader2, RefreshCw, ShieldCheck, X } from "lucide-react";
import { formatMoney } from "@/lib/utils";

interface Receipt {
  endpoint: string;
  method: string;
  status: number;
  latency_ms: number;
  mode: string;
  timestamp: string;
  sha256: string;
  sample: string;
}

interface ProofPayload {
  cmc_live: boolean;
  endpoints_used: string[];
  latency_ms: number;
  coins_tracked: number;
  categories_tracked?: number;
  key_info?: {
    plan_monthly_limit: number;
    credits_used: number;
    credits_left: number;
  };
  global_metrics?: {
    btc_dominance: number;
    eth_dominance: number;
    total_market_cap: number;
    total_volume_24h: number;
  };
  fear_and_greed?: {
    value: number;
    label: string;
    source: string;
  };
  receipts?: Receipt[];
  cmc_response_preview?: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
}

export function CMCProofModal({ open, onClose }: Props) {
  const [data, setData] = useState<ProofPayload | null>(null);
  const [loading, setLoading] = useState(false);

  async function fetchProof() {
    setLoading(true);
    try {
      const res = await fetch("/api/proof");
      if (res.ok) {
        setData(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!open) return;
    fetchProof();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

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
          transition={{ duration: 0.18 }}
          onClick={(e) => e.stopPropagation()}
          className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-white/[0.1] bg-[#11141B] shadow-2xl"
        >
          <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-5 w-5 text-[#A3F7BF]" />
              <h3 className="font-display text-base font-semibold text-[#F2F2EF]">
                Verifiable CoinMarketCap API Receipts
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={fetchProof}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#15181F] px-3 py-1 text-xs text-[#D6D8DF] hover:border-[#A3F7BF]/40 cursor-pointer"
              >
                <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin text-[#A3F7BF]" : ""}`} />
                Re-verify
              </button>
              <button
                onClick={onClose}
                aria-label="Close"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 text-[#828894] hover:border-white/25 hover:text-[#F2F2EF] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto p-6">
            {loading && !data ? (
              <div className="flex items-center justify-center gap-2 py-12 text-xs text-[#828894]">
                <Loader2 className="h-4 w-4 animate-spin text-[#A3F7BF]" />
                <span>Verifying live CoinMarketCap API calls...</span>
              </div>
            ) : data ? (
              <>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl border border-white/[0.08] bg-[#0B0D10] p-3">
                    <div className="text-[11px] text-[#7C828D]">Pro API Key</div>
                    <div
                      className={`mt-1 font-mono text-xs font-semibold ${
                        data.cmc_live ? "text-[#A3F7BF]" : "text-amber-300"
                      }`}
                    >
                      {data.cmc_live ? "LIVE PRO" : "PUBLIC LIVE"}
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/[0.08] bg-[#0B0D10] p-3">
                    <div className="text-[11px] text-[#7C828D]">Pro Endpoints</div>
                    <div className="mt-1 font-mono text-xs font-semibold text-[#F2F2EF]">
                      {data.endpoints_used?.length || 0} active
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/[0.08] bg-[#0B0D10] p-3">
                    <div className="text-[11px] text-[#7C828D]">
                      {data.key_info ? "Credits Left" : "BTC Dominance"}
                    </div>
                    <div className="mt-1 font-mono text-xs font-semibold text-[#F2F2EF]">
                      {data.key_info
                        ? `${data.key_info.credits_left.toLocaleString()} / ${data.key_info.plan_monthly_limit.toLocaleString()}`
                        : `${data.global_metrics?.btc_dominance?.toFixed(2) ?? "--"}%`}
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/[0.08] bg-[#0B0D10] p-3">
                    <div className="text-[11px] text-[#7C828D]">Global MCap</div>
                    <div className="mt-1 font-mono text-xs font-semibold text-[#F2F2EF]">
                      {data.global_metrics
                        ? formatMoney(data.global_metrics.total_market_cap, "USD")
                        : "--"}
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="text-xs font-semibold text-[#D6D8DF]">Recorded Call Receipts</div>
                  {(data.receipts || []).length === 0 ? (
                    <div className="rounded-xl border border-white/[0.06] bg-[#0B0D10] p-4 text-xs text-[#7C828D]">
                      Click Re-verify to capture fresh call receipts.
                    </div>
                  ) : (
                    (data.receipts || []).map((r, i) => (
                      <div
                        key={i}
                        className="space-y-2 rounded-xl border border-white/[0.08] bg-[#0B0D10] p-3.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 font-mono text-xs">
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#A3F7BF]" />
                            <span className="rounded bg-[#A3F7BF]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#A3F7BF]">
                              {r.method} {r.status}
                            </span>
                            <span className="break-all text-[#F2F2EF]">{r.endpoint}</span>
                          </div>
                          <span className="font-mono text-[10px] text-[#7C828D]">
                            {r.latency_ms}ms · sha256:{r.sha256}
                          </span>
                        </div>
                        <div className="flex items-center justify-between font-mono text-[10px] text-[#7C828D]">
                          <span>{r.mode}</span>
                          <span>{r.timestamp}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {data.cmc_response_preview && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold text-[#D6D8DF]">Raw Payload Preview</div>
                    <pre className="max-h-44 overflow-auto rounded-xl border border-white/[0.08] bg-[#0B0D10] p-3 font-mono text-[10px] text-[#9EA4B0]">
                      {data.cmc_response_preview}
                    </pre>
                  </div>
                )}
              </>
            ) : null}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
