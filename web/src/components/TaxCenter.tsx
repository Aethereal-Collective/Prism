import { useMemo, useState } from "react";
import { Download, ExternalLink, FileJson, Scissors, ShieldAlert } from "lucide-react";
import type { WalletScanResult } from "@/types";
import { type CurrencyCode, type ManualAsset, evaluateManualAssetUSD, formatMoney } from "@/lib/utils";
import { ChainIcon } from "@/components/Sparkline";

interface Props {
  wallet: WalletScanResult;
  manualAssets: ManualAsset[];
  currency: CurrencyCode;
}

interface JurisdictionPreset {
  id: string;
  name: string;
  ratePct: number;
  note: string;
}

const JURISDICTIONS: JurisdictionPreset[] = [
  { id: "us", name: "United States", ratePct: 24, note: "Short-term capital gains estimate" },
  { id: "uk", name: "United Kingdom", ratePct: 20, note: "Higher-rate CGT estimate" },
  { id: "eu", name: "European Union", ratePct: 25, note: "Average EU capital gains rate" },
  { id: "de", name: "Germany", ratePct: 26.4, note: "Short-term (< 1 yr) estimate" },
  { id: "sg", name: "Singapore / UAE / HK", ratePct: 0, note: "0% capital gains jurisdiction" },
  { id: "au", name: "Australia", ratePct: 22.5, note: "CGT with 50% discount estimate" },
  { id: "jp", name: "Japan", ratePct: 20, note: "Flat crypto tax estimate" },
  { id: "custom", name: "Custom Rate", ratePct: 15, note: "User-defined tax rate" }
];

type CostMethod = "FIFO" | "LIFO" | "AVG";

function parseRealizedPnl(summary: string): number | null {
  const m = summary.match(/PnL\s*([+-]?[\d.,]+)/i);
  if (!m) return null;
  const val = parseFloat(m[1].replace(/,/g, ""));
  return Number.isFinite(val) ? val : null;
}

export function TaxCenter({ wallet, manualAssets, currency }: Props) {
  const [jurisdictionId, setJurisdictionId] = useState("us");
  const [customRate, setCustomRate] = useState("15");
  const [costMethod, setCostMethod] = useState<CostMethod>("FIFO");
  const [taxYear, setTaxYear] = useState<"2026" | "2025" | "ALL">("2026");

  const activePreset = JURISDICTIONS.find((j) => j.id === jurisdictionId) || JURISDICTIONS[0];
  const effectiveRatePct =
    jurisdictionId === "custom" ? Math.max(0, Math.min(60, parseFloat(customRate) || 0)) : activePreset.ratePct;

  const events = useMemo(() => {
    return (wallet.activity || [])
      .filter((tx) => {
        if (taxYear === "ALL") return true;
        return tx.timestamp.startsWith(taxYear) || !/^\d{4}/.test(tx.timestamp);
      })
      .map((tx) => {
        const realizedPnl = parseRealizedPnl(tx.summary || "");
        const isPerp = tx.category === "perp";
        const isTransfer = tx.category === "transfer";
        const isLedger = tx.category === "ledger";

        let taxClass: "Taxable Gain" | "Loss Offset" | "Non-Taxable" | "Review" = "Review";
        if (realizedPnl !== null) {
          taxClass = realizedPnl >= 0 ? "Taxable Gain" : "Loss Offset";
        } else if (isLedger) {
          taxClass = "Non-Taxable";
        } else if (isTransfer && tx.direction === "in") {
          taxClass = "Review";
        } else if (isTransfer && tx.direction === "out") {
          taxClass = "Review";
        } else if (isPerp) {
          taxClass = "Non-Taxable";
        }

        return {
          ...tx,
          realizedPnl,
          taxClass
        };
      });
  }, [wallet.activity, taxYear]);

  const metrics = useMemo(() => {
    let realizedGains = 0;
    let realizedLosses = 0;
    for (const ev of events) {
      if (ev.realizedPnl !== null) {
        if (ev.realizedPnl >= 0) realizedGains += ev.realizedPnl;
        else realizedLosses += Math.abs(ev.realizedPnl);
      }
    }
    const netRealized = realizedGains - realizedLosses;

    let unrealizedPerp = 0;
    for (const p of wallet.perp_positions || []) {
      unrealizedPerp += p.unrealized_pnl_usd || 0;
    }
    let unrealizedPred = 0;
    for (const pr of wallet.prediction_positions || []) {
      unrealizedPred += pr.pnl_usd || 0;
    }
    const netUnrealized = unrealizedPerp + unrealizedPred;
    const defiIncomeEst = Math.max(0, wallet.yearly_yield_usd || 0);

    // Taxable base = positive net realized gains + estimated DeFi yield income
    const taxableBase = Math.max(0, netRealized) + defiIncomeEst;
    const estimatedTaxUSD = taxableBase * (effectiveRatePct / 100);

    // Tax-loss harvesting candidates (open losing perp positions)
    const harvestCandidates = (wallet.perp_positions || [])
      .filter((p) => (p.unrealized_pnl_usd || 0) < -1)
      .map((p) => ({
        symbol: p.market,
        venue: p.protocol,
        side: p.side,
        sizeUSD: p.size_usd,
        lossUSD: Math.abs(p.unrealized_pnl_usd),
        estTaxSaveUSD: Math.abs(p.unrealized_pnl_usd) * (effectiveRatePct / 100)
      }))
      .sort((a, b) => b.lossUSD - a.lossUSD);

    const offchainTotalUSD = manualAssets.reduce((s, a) => s + evaluateManualAssetUSD(a), 0);

    return {
      realizedGains,
      realizedLosses,
      netRealized,
      netUnrealized,
      defiIncomeEst,
      taxableBase,
      estimatedTaxUSD,
      harvestCandidates,
      offchainTotalUSD
    };
  }, [events, wallet, manualAssets, effectiveRatePct]);

  function exportCSV() {
    const header = [
      "Timestamp",
      "Chain",
      "Action",
      "Category",
      "Tax_Classification",
      "Summary",
      "Value_USD",
      "Realized_PnL_USD",
      "Cost_Basis_Method",
      "Tx_Hash"
    ];
    const rows = events.map((ev) => [
      `"${ev.timestamp}"`,
      `"${ev.chain}"`,
      `"${ev.action}"`,
      `"${ev.category || "contract"}"`,
      `"${ev.taxClass}"`,
      `"${(ev.summary || "").replace(/"/g, '""')}"`,
      (ev.value_usd || 0).toFixed(2),
      ev.realizedPnl !== null ? ev.realizedPnl.toFixed(2) : "",
      costMethod,
      `"${ev.hash}"`
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `prism-tax-report-${taxYear}-${costMethod.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportJSON() {
    const payload = {
      generated_at: new Date().toISOString(),
      address: wallet.address,
      tax_year: taxYear,
      jurisdiction: activePreset.name,
      effective_tax_rate_pct: effectiveRatePct,
      cost_basis_method: costMethod,
      summary_usd: {
        realized_gains: Math.round(metrics.realizedGains * 100) / 100,
        realized_losses: Math.round(metrics.realizedLosses * 100) / 100,
        net_realized_pnl: Math.round(metrics.netRealized * 100) / 100,
        net_unrealized_pnl: Math.round(metrics.netUnrealized * 100) / 100,
        defi_yield_income_est: Math.round(metrics.defiIncomeEst * 100) / 100,
        estimated_tax_due: Math.round(metrics.estimatedTaxUSD * 100) / 100,
        offchain_manual_assets_usd: Math.round(metrics.offchainTotalUSD * 100) / 100
      },
      taxable_events: events
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `prism-tax-summary-${taxYear}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#F2F2EF]">Tax Center</h2>
          <p className="mt-1 text-xs text-[#828894]">
            Realized PnL, DeFi income, tax-loss harvesting, and accountant-ready CSV / JSON exports
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={exportCSV}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#A3F7BF] px-4 py-1.5 text-xs font-semibold text-[#0B0E11] hover:bg-[#8deea9] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            onClick={exportJSON}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#15181F] px-3.5 py-1.5 text-xs font-medium text-[#D6D8DF] hover:border-white/25 cursor-pointer"
          >
            <FileJson className="h-3.5 w-3.5 text-[#A3F7BF]" />
            Export JSON
          </button>
        </div>
      </div>

      {/* Configuration Bar: Jurisdiction, Custom Rate, Cost Basis, Year */}
      <div className="grid gap-3 rounded-2xl border border-white/[0.08] bg-[#14171E] p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1">
          <label className="text-[11px] text-[#7C828D]">Jurisdiction</label>
          <select
            value={jurisdictionId}
            onChange={(e) => setJurisdictionId(e.target.value)}
            className="h-9 w-full rounded-xl border border-white/10 bg-[#0B0D10] px-3 text-xs text-[#F2F2EF] focus:border-[#A3F7BF]/50 focus:outline-none"
          >
            {JURISDICTIONS.map((j) => (
              <option key={j.id} value={j.id} className="bg-[#0B0D10] text-[#F2F2EF]">
                {j.name} ({j.ratePct}%)
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-[11px] text-[#7C828D]">Effective Tax Rate (%)</label>
          {jurisdictionId === "custom" ? (
            <input
              type="number"
              min={0}
              max={60}
              step="0.1"
              value={customRate}
              onChange={(e) => setCustomRate(e.target.value)}
              className="h-9 w-full rounded-xl border border-white/10 bg-[#0B0D10] px-3 font-mono text-xs text-[#F2F2EF] focus:border-[#A3F7BF]/50 focus:outline-none"
            />
          ) : (
            <div className="flex h-9 items-center justify-between rounded-xl border border-white/[0.06] bg-[#0B0D10] px-3 font-mono text-xs text-[#A3F7BF]">
              <span>{effectiveRatePct}%</span>
              <span className="truncate pl-2 font-sans text-[10px] text-[#7C828D]">
                {activePreset.note}
              </span>
            </div>
          )}
        </div>

        <div className="space-y-1">
          <label className="text-[11px] text-[#7C828D]">Cost Basis Method</label>
          <div className="grid h-9 grid-cols-3 gap-1 rounded-xl border border-white/10 bg-[#0B0D10] p-1">
            {(["FIFO", "LIFO", "AVG"] as CostMethod[]).map((m) => (
              <button
                key={m}
                onClick={() => setCostMethod(m)}
                className={`rounded-lg font-mono text-[11px] font-medium cursor-pointer ${
                  costMethod === m
                    ? "bg-[#A3F7BF] font-semibold text-[#0B0E11]"
                    : "text-[#828894] hover:text-[#F2F2EF]"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-[11px] text-[#7C828D]">Tax Year</label>
          <div className="grid h-9 grid-cols-3 gap-1 rounded-xl border border-white/10 bg-[#0B0D10] p-1">
            {(["2026", "2025", "ALL"] as const).map((y) => (
              <button
                key={y}
                onClick={() => setTaxYear(y)}
                className={`rounded-lg font-mono text-[11px] font-medium cursor-pointer ${
                  taxYear === y
                    ? "bg-[#A3F7BF] font-semibold text-[#0B0E11]"
                    : "text-[#828894] hover:text-[#F2F2EF]"
                }`}
              >
                {y}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 4-Column Tax Summary Strip */}
      <div className="grid grid-cols-2 gap-x-8 gap-y-5 border-b border-white/[0.08] pb-7 sm:grid-cols-4">
        <div>
          <div className="text-xs text-[#7C828D]">Net Realized PnL</div>
          <div
            className={`mt-1 font-mono text-xl font-semibold ${
              metrics.netRealized >= 0 ? "text-[#A3F7BF]" : "text-[#FF5A52]"
            }`}
          >
            {metrics.netRealized >= 0 ? "+" : ""}
            {formatMoney(metrics.netRealized, currency)}
          </div>
          <div className="mt-0.5 font-mono text-[11px] text-[#7C828D]">
            Gains {formatMoney(metrics.realizedGains, currency)} / Losses{" "}
            {formatMoney(metrics.realizedLosses, currency)}
          </div>
        </div>

        <div>
          <div className="text-xs text-[#7C828D]">Unrealized PnL</div>
          <div
            className={`mt-1 font-mono text-xl font-semibold ${
              metrics.netUnrealized >= 0 ? "text-[#A3F7BF]" : "text-[#FF5A52]"
            }`}
          >
            {metrics.netUnrealized >= 0 ? "+" : ""}
            {formatMoney(metrics.netUnrealized, currency)}
          </div>
          <div className="mt-0.5 font-mono text-[11px] text-[#7C828D]">
            Not taxable until closed
          </div>
        </div>

        <div>
          <div className="text-xs text-[#7C828D]">DeFi Yield Income (Est.)</div>
          <div className="mt-1 font-mono text-xl font-semibold text-[#F2F2EF]">
            {formatMoney(metrics.defiIncomeEst, currency)}
          </div>
          <div className="mt-0.5 font-mono text-[11px] text-[#7C828D]">
            Annualized lending &amp; staking
          </div>
        </div>

        <div>
          <div className="text-xs text-[#7C828D]">Estimated Tax Due</div>
          <div className="mt-1 font-mono text-xl font-semibold text-amber-300">
            {formatMoney(metrics.estimatedTaxUSD, currency)}
          </div>
          <div className="mt-0.5 font-mono text-[11px] text-[#7C828D]">
            {effectiveRatePct}% on {formatMoney(metrics.taxableBase, currency)} base
          </div>
        </div>
      </div>

      {/* Tax-Loss Harvesting Candidates */}
      {metrics.harvestCandidates.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#F2F2EF]">
              <Scissors className="h-4 w-4 text-[#A3F7BF]" />
              <span>Tax-Loss Harvesting Opportunities</span>
            </div>
            <span className="font-mono text-xs text-[#828894]">
              Offset realized gains before year-end
            </span>
          </div>
          <div className="divide-y divide-white/[0.06] rounded-2xl border border-white/[0.08] bg-[#14171E]">
            {metrics.harvestCandidates.map((hc, i) => (
              <div
                key={`${hc.symbol}-${i}`}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 text-xs"
              >
                <div>
                  <div className="font-semibold text-[#F2F2EF]">
                    {hc.symbol}{" "}
                    <span className="font-mono text-[11px] font-normal text-[#828894]">
                      · {hc.side} on {hc.venue}
                    </span>
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-[#7C828D]">
                    Position Size {formatMoney(hc.sizeUSD, currency)}
                  </div>
                </div>
                <div className="flex items-center gap-6 font-mono">
                  <div className="text-right">
                    <div className="text-[10px] text-[#7C828D]">Unrealized Loss</div>
                    <div className="font-semibold text-[#FF5A52]">
                      -{formatMoney(hc.lossUSD, currency)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-[#7C828D]">Est. Tax Offset</div>
                    <div className="font-semibold text-[#A3F7BF]">
                      +{formatMoney(hc.estTaxSaveUSD, currency)}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Taxable Events Ledger */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-[#F2F2EF]">
            Taxable Events Ledger ({events.length})
          </h3>
          <span className="font-mono text-xs text-[#7C828D]">Method: {costMethod}</span>
        </div>

        <div className="divide-y divide-white/[0.08] border-y border-white/[0.08]">
          {events.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#828894]">
              No on-chain taxable events recorded for {taxYear}.
            </div>
          ) : (
            events.slice(0, 30).map((ev, i) => (
              <div
                key={`${ev.hash}-${i}`}
                className="grid grid-cols-1 items-center gap-3 py-3.5 text-xs sm:grid-cols-[1.2fr_1.5fr_0.9fr_1fr]"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <ChainIcon chain={ev.chain} />
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-[#F2F2EF]">{ev.action}</div>
                    <div className="font-mono text-[10px] text-[#7C828D]">{ev.timestamp}</div>
                  </div>
                </div>

                <div className="min-w-0">
                  <div className="truncate text-[#D6D8DF]">{ev.summary}</div>
                  {ev.explorer_url && (
                    <a
                      href={ev.explorer_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-0.5 font-mono text-[10px] text-[#A3F7BF] hover:underline"
                    >
                      {ev.hash.slice(0, 10)}...
                      <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  )}
                </div>

                <div>
                  <span
                    className={`inline-block rounded px-2 py-0.5 font-mono text-[10px] font-medium ${
                      ev.taxClass === "Taxable Gain"
                        ? "bg-amber-300/15 text-amber-300"
                        : ev.taxClass === "Loss Offset"
                          ? "bg-[#A3F7BF]/12 text-[#A3F7BF]"
                          : "bg-white/[0.06] text-[#828894]"
                    }`}
                  >
                    {ev.taxClass}
                  </span>
                </div>

                <div className="font-mono sm:text-right">
                  {ev.realizedPnl !== null ? (
                    <div
                      className={`font-semibold ${
                        ev.realizedPnl >= 0 ? "text-[#A3F7BF]" : "text-[#FF5A52]"
                      }`}
                    >
                      {ev.realizedPnl >= 0 ? "+" : ""}
                      {formatMoney(ev.realizedPnl, currency)}
                    </div>
                  ) : (
                    <div className="text-[#9EA4B0]">
                      {ev.value_usd > 0 ? formatMoney(ev.value_usd, currency) : "--"}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      <div className="flex items-start gap-2.5 rounded-2xl border border-white/[0.06] bg-[#12151B] p-4 text-[11px] text-[#7C828D]">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#828894]" />
        <span>
          Estimates are provided for informational and portfolio planning purposes only and do not constitute formal tax advice. Export CSV or JSON to share with a licensed tax professional.
        </span>
      </div>
    </div>
  );
}
