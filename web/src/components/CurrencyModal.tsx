import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Search, X } from "lucide-react";
import { CurrencyFlag } from "@/components/AddAssetModal";
import { type CurrencyCode, type CurrencyInfo, getAllCurrencies, loadLiveFXRates } from "@/lib/utils";

interface Props {
  open: boolean;
  selected: CurrencyCode;
  onSelect: (code: CurrencyCode) => void;
  onClose: () => void;
}

const POPULAR = ["USD", "IDR", "EUR", "GBP", "JPY", "SGD", "AUD", "KRW", "CNY", "MYR"];

export function CurrencyModal({ open, selected, onSelect, onClose }: Props) {
  const [query, setQuery] = useState("");
  const [list, setList] = useState<CurrencyInfo[]>(() => getAllCurrencies());
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    loadLiveFXRates().then((all) => setList(all));
    const t = setTimeout(() => inputRef.current?.focus(), 40);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (c) =>
        c.code.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.symbol.toLowerCase().includes(q)
    );
  }, [list, query]);

  if (!open) return null;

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
          transition={{ duration: 0.2 }}
          onClick={(e) => e.stopPropagation()}
          className="flex max-h-[82vh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-white/[0.1] bg-[#11141B] shadow-2xl"
        >
          <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
            <div className="flex items-center gap-2">
              <h3 className="font-display text-base font-semibold text-[#F2F2EF]">
                Select Currency
              </h3>
              <span className="rounded-md bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-[#8A909E]">
                {list.length}
              </span>
            </div>
            <button
              onClick={onClose}
              aria-label="Close"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 text-[#828894] hover:border-white/25 hover:text-[#F2F2EF] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-3 border-b border-white/[0.08] px-5 py-3.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-[#7C828D]" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search USD, EUR, GBP, JPY, CHF..."
                className="h-9.5 w-full rounded-xl border border-white/10 bg-[#0B0D10] pl-10 pr-3 text-xs text-[#F2F2EF] placeholder:text-[#7C828D] focus:border-[#A3F7BF]/50 focus:outline-none"
              />
            </div>

            {!query && (
              <div className="flex flex-wrap gap-1.5">
                {POPULAR.map((code) => {
                  const active = selected === code;
                  return (
                    <button
                      key={code}
                      onClick={() => {
                        onSelect(code);
                        onClose();
                      }}
                      className={`rounded-full px-2.5 py-1 font-mono text-[11px] font-medium transition-colors cursor-pointer ${
                        active
                          ? "bg-[#A3F7BF] font-semibold text-[#0B0E11]"
                          : "border border-white/10 bg-[#15181F] text-[#9EA4B0] hover:border-white/25 hover:text-[#F2F2EF]"
                      }`}
                    >
                      {code}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto px-3 py-2">
            {filtered.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#7C828D]">
                No currency matching &ldquo;{query}&rdquo;
              </div>
            ) : (
              <div className="space-y-0.5">
                {filtered.map((c) => {
                  const active = selected === c.code;
                  return (
                    <button
                      key={c.code}
                      onClick={() => {
                        onSelect(c.code);
                        onClose();
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer ${
                        active
                          ? "bg-[#A3F7BF]/12 text-[#A3F7BF]"
                          : "text-[#D6D8DF] hover:bg-white/[0.04]"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <CurrencyFlag code={c.code} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-semibold">{c.code}</span>
                            <span className="truncate text-xs text-[#8A909E]">{c.name}</span>
                          </div>
                          <div className="font-mono text-[10px] text-[#6B717D]">
                            1 USD = {c.rate >= 100 ? Math.round(c.rate).toLocaleString("en-US") : c.rate.toFixed(2)} {c.code}
                          </div>
                        </div>
                      </div>
                      {active && <Check className="h-4 w-4 shrink-0 text-[#A3F7BF]" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
