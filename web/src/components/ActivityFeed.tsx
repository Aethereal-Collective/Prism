import { useMemo, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, ExternalLink, Repeat, Search } from "lucide-react";
import type { TxActivity } from "@/types";
import { type CurrencyCode, formatMoney } from "@/lib/utils";
import { ChainIcon } from "@/components/Sparkline";

interface Props {
  items: TxActivity[];
  currency: CurrencyCode;
}

export function ActivityFeed({ items, currency }: Props) {
  const [chainFilter, setChainFilter] = useState<string>("ALL");
  const [catFilter, setCatFilter] = useState<string>("ALL");
  const [query, setQuery] = useState("");

  const chainCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const it of items) {
      map[it.chain] = (map[it.chain] || 0) + 1;
    }
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((tx) => {
      if (chainFilter !== "ALL" && tx.chain !== chainFilter) return false;
      if (catFilter !== "ALL" && (tx.category || "contract") !== catFilter) return false;
      if (!q) return true;
      return (
        tx.action.toLowerCase().includes(q) ||
        tx.summary.toLowerCase().includes(q) ||
        tx.chain.toLowerCase().includes(q) ||
        (tx.token_symbol || "").toLowerCase().includes(q) ||
        (tx.counterparty || "").toLowerCase().includes(q) ||
        tx.hash.toLowerCase().includes(q)
      );
    });
  }, [items, chainFilter, catFilter, query]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div>
          <h2 className="font-display text-2xl font-semibold">On-Chain Activity</h2>
          <p className="mt-1 text-xs text-[#828894]">
            Multi-chain history across Ethereum, Arbitrum, Base, Optimism, Polygon, Solana &amp; Hyperliquid L1
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#7C828D]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter token, action, tx hash..."
            className="h-9 w-full rounded-xl border border-white/10 bg-[#12151B] pl-9 pr-3 text-xs text-[#F2F2EF] placeholder:text-[#7C828D] focus:border-[#A3F7BF]/50 focus:outline-none"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setChainFilter("ALL")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
              chainFilter === "ALL"
                ? "bg-[#A3F7BF] font-semibold text-[#0B0E11]"
                : "border border-white/10 bg-[#12151B] text-[#9EA4B0] hover:text-[#F2F2EF]"
            }`}
          >
            <span>All Chains</span>
            <span className="font-mono text-[10px] opacity-75">{items.length}</span>
          </button>
          {chainCounts.map(([chain, count]) => (
            <button
              key={chain}
              onClick={() => setChainFilter(chain)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                chainFilter === chain
                  ? "bg-[#A3F7BF] font-semibold text-[#0B0E11]"
                  : "border border-white/10 bg-[#12151B] text-[#9EA4B0] hover:text-[#F2F2EF]"
              }`}
            >
              <ChainIcon chain={chain} />
              <span>{chain}</span>
              <span className="font-mono text-[10px] opacity-75">{count}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-white/[0.08] bg-[#12151B] p-1 text-xs">
          {(
            [
              { id: "ALL", label: "All" },
              { id: "transfer", label: "Transfers" },
              { id: "perp", label: "Perps" },
              { id: "ledger", label: "Deposits" },
              { id: "contract", label: "Contracts" }
            ] as const
          ).map((c) => (
            <button
              key={c.id}
              onClick={() => setCatFilter(c.id)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                catFilter === c.id
                  ? "bg-white/12 text-[#F2F2EF]"
                  : "text-[#7C828D] hover:text-[#F2F2EF]"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div className="divide-y divide-white/[0.08] border-y border-white/[0.08]">
        {filtered.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#828894]">
            No matching on-chain transactions found for this filter.
          </div>
        ) : (
          filtered.map((tx, i) => {
            const isIn = tx.direction === "in";
            const isOut = tx.direction === "out";
            return (
              <div
                key={`${tx.chain}-${tx.hash}-${i}`}
                className="grid grid-cols-1 items-center gap-4 py-4 sm:grid-cols-[1.2fr_1.6fr_1fr]"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                      isIn
                        ? "border-[#A3F7BF]/25 bg-[#A3F7BF]/10 text-[#A3F7BF]"
                        : isOut
                          ? "border-[#FF5A52]/25 bg-[#FF5A52]/10 text-[#FF5A52]"
                          : "border-white/10 bg-[#15181F] text-[#9EA4B0]"
                    }`}
                  >
                    {isIn ? (
                      <ArrowDownLeft className="h-4 w-4" />
                    ) : isOut ? (
                      <ArrowUpRight className="h-4 w-4" />
                    ) : (
                      <Repeat className="h-4 w-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-semibold text-[#F2F2EF]">
                        {tx.action}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] text-[#7C828D]">
                      <ChainIcon chain={tx.chain} />
                      <span>{tx.chain}</span>
                      <span>·</span>
                      <span>{tx.timestamp}</span>
                    </div>
                  </div>
                </div>

                <div className="min-w-0">
                  <div className="truncate text-xs font-medium text-[#D6D8DF]">{tx.summary}</div>
                  <div className="mt-0.5 flex items-center gap-2 font-mono text-[11px] text-[#7C828D]">
                    <span>
                      {tx.hash ? `${tx.hash.slice(0, 10)}...${tx.hash.slice(-6)}` : "pending"}
                    </span>
                    {tx.explorer_url && (
                      <a
                        href={tx.explorer_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-0.5 text-[#A3F7BF] hover:underline"
                      >
                        Explorer
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>

                <div className="text-left font-mono sm:text-right">
                  {tx.token_amount && (
                    <div
                      className={`text-sm font-semibold ${
                        isIn ? "text-[#A3F7BF]" : isOut ? "text-[#FF5A52]" : "text-[#F2F2EF]"
                      }`}
                    >
                      {tx.token_amount}
                    </div>
                  )}
                  <div className="mt-0.5 flex items-center gap-2 text-xs sm:justify-end">
                    {tx.value_usd > 0 && (
                      <span className="text-[#9EA4B0]">{formatMoney(tx.value_usd, currency)}</span>
                    )}
                    <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-[#A3F7BF]">
                      {tx.status || "ok"}
                    </span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
