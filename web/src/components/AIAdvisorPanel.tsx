import { RefreshCw, Sparkles, TrendingDown, TrendingUp } from "lucide-react";
import { Skeleton } from "skullet/react";
import type { AIAdvisorReport } from "../types";
import { type CurrencyCode, formatMoney, formatPct } from "../lib/utils";
import { CoinIcon, ProtocolIcon } from "./Sparkline";
import { ProgressRing } from "./DashboardWidgets";

interface AIAdvisorPanelProps {
  report: AIAdvisorReport | null;
  loading: boolean;
  currency: CurrencyCode;
  onRefresh: () => void;
}

const ASSET_COIN_IDS: Record<string, number> = {
  BTC: 1,
  WBTC: 3717,
  ETH: 1027,
  WETH: 2396,
  SOL: 5426,
  USDC: 3408,
  USDT: 825,
  DAI: 4943,
  AAVE: 7278
};

export function AIAdvisorPanel({ report, loading, currency, onRefresh }: AIAdvisorPanelProps) {
  const placeholderCards = [1, 2, 3, 4];

  return (
    <Skeleton loading={loading} id="ai-advisor-panel" label="Running AI portfolio analysis">
      <div className="space-y-8">
        <section className="flex flex-col justify-between gap-6 border-b border-white/[0.08] pb-8 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-3">
            <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#828894]">
              <Sparkles className="h-4 w-4 text-[#A3F7BF]" />
              <span className="font-medium text-[#F2F2EF]">AI Portfolio & Strategy Advisor</span>
              <span className="rounded bg-[#A3F7BF]/15 px-2 py-0.5 font-mono text-[11px] font-medium text-[#A3F7BF]">
                {report?.risk_verdict || "Healthy & Optimizable"}
              </span>
            </div>
            <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
              {report ? `Portfolio Health Score: ${report.health_score}/100` : "Portfolio Health Score: 88/100"}
            </h1>
            <p className="text-sm leading-relaxed text-[#B6BAC4]">
              {report?.executive_summary ||
                "Scanning all DeFi lending positions, spot holdings, and perp funding rates to find yield upgrades and cost savings across your portfolio."}
            </p>
          </div>

          <div className="flex items-center gap-5">
            <div className="flex flex-col items-center gap-1.5">
              <ProgressRing
                pct={report?.health_score ?? 88}
                color={(report?.health_score ?? 88) >= 80 ? "#A3F7BF" : (report?.health_score ?? 88) >= 55 ? "#F59E0B" : "#FF5A52"}
              />
              <span className="font-mono text-[11px] text-[#828894]">Score</span>
            </div>
            <button
              onClick={onRefresh}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#15181F] px-4 py-2 text-xs font-medium text-[#F2F2EF] hover:bg-[#1E232D] disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-[#A3F7BF] ${loading ? "animate-spin" : ""}`} />
              {loading ? "Analyzing..." : "Re-analyze"}
            </button>
          </div>
        </section>

        {!report && (
          <section className="space-y-4">
            <div className="grid gap-3 md:grid-cols-2">
              {placeholderCards.map((i) => (
                <div key={i} className="rounded-2xl border border-white/[0.08] bg-[#14171E] p-4 space-y-2">
                  <div className="h-4 w-24 rounded bg-white/10" />
                  <div className="h-4 w-3/4 rounded bg-white/10" />
                  <div className="h-3 w-full rounded bg-white/10" />
                </div>
              ))}
            </div>
          </section>
        )}

        {report && report.action_items.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#F2F2EF]">Prioritized AI Recommendations</h2>
              <span className="font-mono text-xs text-[#828894]">{report.action_items.length} signals</span>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {report.action_items.map((item, idx) => {
                const badgeCls =
                  item.severity === "high"
                    ? "bg-[#FF5A52]/15 text-[#FF5A52]"
                    : item.severity === "opportunity"
                      ? "bg-[#A3F7BF]/15 text-[#A3F7BF]"
                      : "bg-amber-400/15 text-amber-300";
                return (
                  <div
                    key={`${item.title}-${idx}`}
                    className="rounded-2xl border border-white/[0.08] bg-[#14171E] p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`rounded px-2 py-0.5 font-mono text-[11px] font-medium ${badgeCls}`}>
                        {item.category}
                      </span>
                      {item.estimated_impact_usd > 0 && (
                        <span className="font-mono text-xs font-medium text-[#A3F7BF]">
                          {formatMoney(item.estimated_impact_usd, currency)} impact
                        </span>
                      )}
                    </div>
                    <div className="text-sm font-medium text-[#F2F2EF]">{item.title}</div>
                    <p className="text-xs leading-relaxed text-[#828894]">{item.detail}</p>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {report?.market_regime && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#F2F2EF]">Market Regime &amp; Portfolio Alignment</h2>
              <span className="font-mono text-xs text-[#A3F7BF]">{report.market_regime.regime_verdict}</span>
            </div>
            <div className="rounded-2xl border border-white/[0.08] bg-[#14171E] p-5 space-y-4">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div>
                  <div className="text-[11px] text-[#7C828D]">Fear &amp; Greed</div>
                  <div
                    className={`mt-1 font-mono text-lg font-semibold ${
                      report.market_regime.fear_greed_value <= 35
                        ? "text-[#FF5A52]"
                        : report.market_regime.fear_greed_value >= 65
                          ? "text-[#A3F7BF]"
                          : "text-[#F2F2EF]"
                    }`}
                  >
                    {report.market_regime.fear_greed_value}{" "}
                    <span className="text-xs font-normal text-[#828894]">
                      {report.market_regime.fear_greed_label}
                    </span>
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#7C828D]">BTC Dominance</div>
                  <div className="mt-1 font-mono text-lg font-semibold text-[#F2F2EF]">
                    {report.market_regime.btc_dominance.toFixed(1)}%
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#7C828D]">ETH Dominance</div>
                  <div className="mt-1 font-mono text-lg font-semibold text-[#F2F2EF]">
                    {report.market_regime.eth_dominance.toFixed(1)}%
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#7C828D]">Global Market Cap</div>
                  <div className="mt-1 font-mono text-lg font-semibold text-[#F2F2EF]">
                    {formatMoney(report.market_regime.total_market_cap_usd, currency)}
                  </div>
                </div>
              </div>
              <div className="border-t border-white/[0.06] pt-3 text-xs text-[#D6D8DF]">
                {report.market_regime.portfolio_alignment}
              </div>
            </div>
          </section>
        )}

        {report?.sector_rotation && report.sector_rotation.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#F2F2EF]">Sector Rotation</h2>
              <span className="font-mono text-xs text-[#828894]">24h Market Cap &amp; Avg Delta</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {report.sector_rotation.map((sec) => (
                <div
                  key={sec.name}
                  className="flex items-center justify-between rounded-2xl border border-white/[0.08] bg-[#14171E] px-4 py-3.5"
                >
                  <div className="min-w-0 pr-3">
                    <div className="truncate text-xs font-semibold text-[#F2F2EF]">{sec.name}</div>
                    <div className="mt-0.5 font-mono text-[11px] text-[#7C828D]">
                      {sec.num_tokens} tokens · {formatMoney(sec.market_cap, currency)}
                    </div>
                  </div>
                  <div className="shrink-0 text-right font-mono">
                    <div
                      className={`text-xs font-semibold ${
                        sec.market_cap_change_24h >= 0 ? "text-[#A3F7BF]" : "text-[#FF5A52]"
                      }`}
                    >
                      {sec.market_cap_change_24h >= 0 ? "+" : ""}
                      {sec.market_cap_change_24h.toFixed(2)}%
                    </div>
                    <div className="text-[10px] text-[#7C828D]">24h MCap</div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {report?.dilution_audit && report.dilution_audit.audited_tokens.length > 0 && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#F2F2EF]">Liquidity &amp; Dilution Audit</h2>
              <div className="flex items-center gap-3 font-mono text-xs">
                <span className="text-[#828894]">
                  High Dilution:{" "}
                  <strong className={report.dilution_audit.high_dilution_usd > 0 ? "text-[#FF5A52]" : "text-[#A3F7BF]"}>
                    {formatMoney(report.dilution_audit.high_dilution_usd, currency)}
                  </strong>
                </span>
                <span className="text-[#828894]">
                  Thin Liquidity:{" "}
                  <strong className={report.dilution_audit.thin_liquidity_usd > 0 ? "text-[#FF5A52]" : "text-[#A3F7BF]"}>
                    {formatMoney(report.dilution_audit.thin_liquidity_usd, currency)}
                  </strong>
                </span>
              </div>
            </div>

            <div className="divide-y divide-white/[0.06] rounded-2xl border border-white/[0.08] bg-[#14171E]">
              {report.dilution_audit.audited_tokens.map((tk) => (
                <div
                  key={tk.symbol}
                  className="grid grid-cols-2 items-center gap-4 px-5 py-3.5 text-xs sm:grid-cols-[1.3fr_1fr_1fr_1.6fr]"
                >
                  <div className="flex items-center gap-2.5">
                    <CoinIcon id={tk.coin_id} symbol={tk.symbol} />
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-[#F2F2EF]">{tk.symbol}</span>
                        {tk.date_launched && (
                          <span className="font-mono text-[10px] text-[#7C828D]">
                            · {tk.date_launched.slice(0, 4)}
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-[11px] text-[#828894]">
                        {formatMoney(tk.value_usd, currency)}
                      </div>
                    </div>
                  </div>
                  <div className="font-mono">
                    <div className="text-[10px] text-[#7C828D]">Float / FDV</div>
                    <div className={tk.float_pct < 35 ? "font-semibold text-[#FF5A52]" : "text-[#F2F2EF]"}>
                      {tk.float_pct.toFixed(1)}% · {tk.fdv_ratio.toFixed(2)}x
                    </div>
                  </div>
                  <div className="font-mono">
                    <div className="text-[10px] text-[#7C828D]">24h Vol / MCap</div>
                    <div className={tk.liquidity_pct < 1.5 ? "font-semibold text-[#FF5A52]" : "text-[#A3F7BF]"}>
                      {tk.liquidity_pct.toFixed(2)}%
                    </div>
                  </div>
                  <div className="text-[11px] text-[#9EA4B0]">{tk.risk_note}</div>
                </div>
              ))}
            </div>
          </section>
        )}

        {report?.rwa_parity && report.rwa_parity.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#F2F2EF]">Tokenized Gold vs Physical Spot Parity</h2>
              <span className="font-mono text-xs text-[#828894]">Live Premium / Discount</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {report.rwa_parity.map((r) => (
                <div
                  key={r.symbol}
                  className="flex items-center justify-between rounded-2xl border border-white/[0.08] bg-[#14171E] p-4"
                >
                  <div className="flex items-center gap-3">
                    <CoinIcon id={r.coin_id} symbol={r.symbol} />
                    <div>
                      <div className="text-xs font-semibold text-[#F2F2EF]">
                        {r.name} <span className="font-mono text-[#828894]">({r.symbol})</span>
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-[#828894]">
                        Token {formatMoney(r.token_price_usd, currency)} vs Spot{" "}
                        {formatMoney(r.physical_spot_usd, currency)}
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono">
                    <div
                      className={`text-sm font-semibold ${
                        Math.abs(r.spread_pct) < 0.35
                          ? "text-[#A3F7BF]"
                          : r.spread_pct > 0
                            ? "text-amber-300"
                            : "text-[#FF5A52]"
                      }`}
                    >
                      {r.spread_pct >= 0 ? "+" : ""}
                      {r.spread_pct.toFixed(2)}%
                    </div>
                    <div className="text-[10px] text-[#7C828D]">{r.status}</div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {report && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#F2F2EF]">Portfolio Gainers & Losers (24h)</h2>
              <div className="font-mono text-xs">
                <span className="text-[#828894]">Net 24h Spot Impact: </span>
                <span className={report.total_24h_delta_usd >= 0 ? "text-[#A3F7BF]" : "text-[#FF5A52]"}>
                  {report.total_24h_delta_usd >= 0 ? "+" : ""}
                  {formatMoney(report.total_24h_delta_usd, currency)} ({formatPct(report.total_24h_delta_pct)})
                </span>
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-white/[0.08] bg-[#14171E] p-5 space-y-3">
                <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#A3F7BF]">
                    <TrendingUp className="h-4 w-4" />
                    <span>Top Gainers</span>
                  </div>
                  <span className="font-mono text-[11px] text-[#7C828D]">24h Contribution</span>
                </div>
                {report.top_gainers.length === 0 ? (
                  <p className="py-4 text-xs text-[#7C828D]">No positive 24h movers in current spot holdings.</p>
                ) : (
                  <div className="divide-y divide-white/[0.06]">
                    {report.top_gainers.map((m) => (
                      <div key={`${m.chain}-${m.symbol}`} className="flex items-center justify-between py-2.5">
                        <div className="flex items-center gap-2.5">
                          <CoinIcon id={m.coin_id} symbol={m.symbol} />
                          <div>
                            <div className="text-xs font-medium text-[#F2F2EF]">
                              {m.symbol}{" "}
                              <span className="font-mono text-[10px] text-[#7C828D]">
                                {m.chain} · {m.weight_pct.toFixed(1)}%
                              </span>
                            </div>
                            <div className="font-mono text-[11px] text-[#828894]">
                              {formatMoney(m.value_usd, currency)}
                            </div>
                          </div>
                        </div>
                        <div className="text-right font-mono">
                          <div className="text-xs font-semibold text-[#A3F7BF]">
                            +{formatMoney(m.impact_24h_usd, currency)}
                          </div>
                          <div className="text-[11px] text-[#A3F7BF]/80">{formatPct(m.change_24h_pct)}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-white/[0.08] bg-[#14171E] p-5 space-y-3">
                <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#FF5A52]">
                    <TrendingDown className="h-4 w-4" />
                    <span>Top Losers</span>
                  </div>
                  <span className="font-mono text-[11px] text-[#7C828D]">24h Drag</span>
                </div>
                {report.top_losers.length === 0 ? (
                  <p className="py-4 text-xs text-[#7C828D]">No negative 24h movers in current spot holdings.</p>
                ) : (
                  <div className="divide-y divide-white/[0.06]">
                    {report.top_losers.map((m) => (
                      <div key={`${m.chain}-${m.symbol}`} className="flex items-center justify-between py-2.5">
                        <div className="flex items-center gap-2.5">
                          <CoinIcon id={m.coin_id} symbol={m.symbol} />
                          <div>
                            <div className="text-xs font-medium text-[#F2F2EF]">
                              {m.symbol}{" "}
                              <span className="font-mono text-[10px] text-[#7C828D]">
                                {m.chain} · {m.weight_pct.toFixed(1)}%
                              </span>
                            </div>
                            <div className="font-mono text-[11px] text-[#828894]">
                              {formatMoney(m.value_usd, currency)}
                            </div>
                          </div>
                        </div>
                        <div className="text-right font-mono">
                          <div className="text-xs font-semibold text-[#FF5A52]">
                            {formatMoney(m.impact_24h_usd, currency)}
                          </div>
                          <div className="text-[11px] text-[#FF5A52]/80">{formatPct(m.change_24h_pct)}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {report && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#F2F2EF]">Better Yield Opportunities (DeFiLlama Live)</h2>
              <span className="font-mono text-xs text-[#828894]">TVL &gt; $5M audited pools</span>
            </div>
            {report.yield_opportunities.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.08] bg-[#14171E] p-5 text-xs text-[#828894]">
                No idle assets above $25 or higher-yield upgrades detected right now.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-white/[0.08] bg-[#14171E]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/[0.08] text-[#7C828D]">
                    <tr>
                      <th className="px-4 py-3 font-medium">Asset</th>
                      <th className="px-4 py-3 font-medium">Current</th>
                      <th className="px-4 py-3 font-medium">Recommended Pool</th>
                      <th className="px-4 py-3 font-medium text-right">APY Upgrade</th>
                      <th className="px-4 py-3 font-medium text-right">Extra / Year</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {report.yield_opportunities.map((y, idx) => (
                      <tr key={`${y.asset}-${y.best_protocol}-${idx}`} className="hover:bg-white/[0.02]">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <CoinIcon id={ASSET_COIN_IDS[y.asset.toUpperCase()] || 0} symbol={y.asset} />
                            <div>
                              <div className="font-medium text-[#F2F2EF]">{y.asset}</div>
                              <div className="font-mono text-[11px] text-[#828894]">
                                {formatMoney(y.current_hold_usd, currency)}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-[#828894]">
                          <div>{y.current_source}</div>
                          <div className="font-mono text-[11px]">{y.current_apy.toFixed(2)}% APY</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <ProtocolIcon name={y.best_protocol} />
                            <div>
                              <div className="font-medium text-[#F2F2EF]">{y.best_protocol}</div>
                              <div className="font-mono text-[11px] text-[#828894]">
                                {y.best_chain} · {y.best_pool}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono">
                          <span className="text-[#828894]">{y.current_apy.toFixed(1)}%</span>
                          <span className="mx-1 text-[#7C828D]">-&gt;</span>
                          <span className="font-semibold text-[#A3F7BF]">{y.best_apy.toFixed(2)}%</span>
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold text-[#A3F7BF]">
                          +{formatMoney(y.extra_yearly_usd, currency)}/yr
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {report && report.perp_advices.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#F2F2EF]">Perp Fee & Funding Rate Optimizer</h2>
              <span className="font-mono text-xs text-[#828894]">10 Live CEX & DEX Venues</span>
            </div>
            <div className="space-y-4">
              {report.perp_advices.map((pa, idx) => (
                <div
                  key={`${pa.market}-${idx}`}
                  className="rounded-2xl border border-white/[0.08] bg-[#14171E] p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] pb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-display text-base font-semibold text-[#F2F2EF]">
                          {pa.market}-PERP
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-medium ${
                            pa.user_side === "SHORT"
                              ? "bg-[#FF5A52]/15 text-[#FF5A52]"
                              : "bg-[#A3F7BF]/15 text-[#A3F7BF]"
                          }`}
                        >
                          {pa.user_side}
                        </span>
                        <span className="font-mono text-xs text-[#828894]">
                          {formatMoney(pa.user_size_usd, currency)} size
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#B6BAC4]">{pa.recommendation}</p>
                    </div>
                    {pa.monthly_save_usd > 0 && (
                      <div className="rounded-xl bg-[#A3F7BF]/12 px-3 py-1.5 font-mono text-xs font-semibold text-[#A3F7BF]">
                        Save ~{formatMoney(pa.monthly_save_usd, currency)}/mo
                      </div>
                    )}
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                    {pa.venue_comparisons.map((v) => (
                      <div
                        key={v.venue}
                        className={`rounded-xl border p-3 ${
                          v.is_recommended
                            ? "border-[#A3F7BF]/40 bg-[#A3F7BF]/[0.06]"
                            : "border-white/[0.06] bg-[#101319]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <ProtocolIcon name={v.venue} />
                            <span className="truncate text-xs font-medium text-[#F2F2EF]">{v.venue}</span>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            {v.venue_type && (
                              <span
                                className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold ${
                                  v.venue_type === "DEX"
                                    ? "bg-white/[0.08] text-[#A3F7BF]"
                                    : "bg-white/[0.06] text-[#9EA4B0]"
                                }`}
                              >
                                {v.venue_type}
                              </span>
                            )}
                            {v.is_recommended && (
                              <span className="rounded bg-[#A3F7BF] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#0B0E11]">
                                BEST
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="mt-2 font-mono text-sm font-semibold text-[#F2F2EF]">
                          {v.funding_apr_pct >= 0 ? "+" : ""}
                          {v.funding_apr_pct.toFixed(2)}% APR
                        </div>
                        <div className="mt-1 font-mono text-[11px] text-[#828894]">
                          Maker {v.maker_fee_bps} bps / Taker {v.taker_fee_bps} bps
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </Skeleton>
  );
}
