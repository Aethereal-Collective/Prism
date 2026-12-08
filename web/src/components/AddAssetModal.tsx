import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Banknote, Bitcoin, Check, Coins, Gem, Loader2, Search, X } from "lucide-react";
import { BullionBarIcon } from "@/components/PrismIcons";
import {
  CURRENCIES,
  type CMCRWAToken,
  type CurrencyCode,
  type CurrencyInfo,
  type ManualAsset,
  METAL_PRICES,
  TROY_OZ_TO_GRAMS,
  evaluateManualAssetUSD,
  formatMoney,
  formatPct,
  getAllCurrencies,
  getCurrencyFlagUrl,
  loadCMCCryptoTokens,
  loadCMCRWATokens,
  loadLiveFXRates,
  loadMetalSpotPrices
} from "@/lib/utils";

interface Props {
  open: boolean;
  displayCurrency: CurrencyCode;
  onAdd: (asset: ManualAsset) => void;
  onClose: () => void;
}

type AssetTab = "crypto" | "rwa" | "cash" | "metal";

export function MetalEmblem({ symbol, size = "md" }: { symbol: string; size?: "sm" | "md" | "lg" }) {
  const isSilver = symbol.toUpperCase() === "XAG";
  const box = size === "lg" ? "h-10 w-10" : size === "sm" ? "h-7 w-7" : "h-8 w-8";
  const iconDim = size === "lg" ? "h-6 w-6" : size === "sm" ? "h-4 w-4" : "h-5 w-5";
  return (
    <div
      className={`flex ${box} shrink-0 items-center justify-center rounded-full border ${
        isSilver
          ? "border-slate-300/30 bg-slate-400/12"
          : "border-amber-300/35 bg-amber-400/12"
      }`}
    >
      <BullionBarIcon variant={isSilver ? "silver" : "gold"} className={iconDim} />
    </div>
  );
}

export function CurrencyFlag({ code, size = "md" }: { code: string; size?: "sm" | "md" }) {
  const [failed, setFailed] = useState(false);
  const dim = size === "sm" ? "h-6 w-6" : "h-8 w-8";
  if (failed) {
    return (
      <div
        className={`flex ${dim} shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#1A1E26] font-mono text-[10px] font-bold text-[#A3F7BF]`}
      >
        {code.slice(0, 3)}
      </div>
    );
  }
  return (
    <img
      src={getCurrencyFlagUrl(code)}
      alt={code}
      onError={() => setFailed(true)}
      className={`${dim} shrink-0 rounded-full border border-white/15 bg-[#1A1E26] object-cover`}
    />
  );
}

export function ManualAssetAvatar({ asset }: { asset: ManualAsset }) {
  const [imgErr, setImgErr] = useState(false);

  if (asset.category === "cash") {
    return <CurrencyFlag code={asset.symbol} />;
  }
  if (asset.category === "metal") {
    return <MetalEmblem symbol={asset.symbol} />;
  }
  const logoSrc =
    asset.logoUrl ||
    (asset.coinId ? `https://s2.coinmarketcap.com/static/img/coins/64x64/${asset.coinId}.png` : "");
  if (logoSrc && !imgErr) {
    return (
      <img
        src={logoSrc}
        alt={asset.symbol}
        onError={() => setImgErr(true)}
        className="h-8 w-8 shrink-0 rounded-full border border-white/10 bg-[#1A1E26] object-cover"
      />
    );
  }
  return (
    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/10 bg-[#1A1E26] font-mono text-[10px] font-bold text-[#A3F7BF]">
      {asset.symbol.slice(0, 4)}
    </div>
  );
}

export function AddAssetModal({ open, displayCurrency, onAdd, onClose }: Props) {
  const [tab, setTab] = useState<AssetTab>("crypto");
  const [currencies, setCurrencies] = useState<CurrencyInfo[]>(() => getAllCurrencies());
  const [cryptoTokens, setCryptoTokens] = useState<CMCRWAToken[]>([]);
  const [cryptoLoading, setCryptoLoading] = useState(false);
  const [cryptoQuery, setCryptoQuery] = useState("");
  const [selectedCrypto, setSelectedCrypto] = useState<CMCRWAToken | null>(null);

  const [rwaTokens, setRwaTokens] = useState<CMCRWAToken[]>([]);
  const [rwaLoading, setRwaLoading] = useState(false);
  const [rwaQuery, setRwaQuery] = useState("");
  const [selectedRwa, setSelectedRwa] = useState<CMCRWAToken | null>(null);

  const [fxQuery, setFxQuery] = useState("");
  const [cashCode, setCashCode] = useState("USD");
  const [metalSym, setMetalSym] = useState<"XAU" | "XAG">("XAU");
  const [metalUnit, setMetalUnit] = useState<"g" | "oz">("g");
  const [amount, setAmount] = useState("");
  const [label, setLabel] = useState("");
  const [, setTick] = useState(0);

  function formatAmountInput(raw: string): string {
    const cleaned = raw.replace(/[^0-9.]/g, "");
    const parts = cleaned.split(".");
    const intPart = parts[0].replace(/^0+(?=\d)/, "");
    const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    if (parts.length > 1) {
      return `${formattedInt || "0"}.${parts.slice(1).join("")}`;
    }
    return formattedInt;
  }

  useEffect(() => {
    if (!open) return;
    loadLiveFXRates().then((all) => setCurrencies(all));
    loadMetalSpotPrices().then(() => setTick((n) => n + 1));

    setRwaLoading(true);
    loadCMCRWATokens()
      .then((list) => {
        setRwaTokens(list);
        setSelectedRwa((prev) => prev || list[0] || null);
      })
      .finally(() => setRwaLoading(false));

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => {
      setCryptoLoading(true);
      loadCMCCryptoTokens(cryptoQuery)
        .then((list) => {
          setCryptoTokens(list);
          setSelectedCrypto((prev) => prev || list[0] || null);
        })
        .finally(() => setCryptoLoading(false));
    }, cryptoQuery.trim() ? 220 : 0);
    return () => window.clearTimeout(t);
  }, [open, cryptoQuery]);

  const filteredCurrencies = useMemo(() => {
    const q = fxQuery.trim().toLowerCase();
    if (!q) return currencies.slice(0, 15);
    return currencies
      .filter(
        (c) =>
          c.code.toLowerCase().includes(q) ||
          c.name.toLowerCase().includes(q) ||
          c.symbol.toLowerCase().includes(q)
      )
      .slice(0, 15);
  }, [currencies, fxQuery]);

  const filteredCrypto = cryptoTokens;

  const filteredRwa = useMemo(() => {
    const q = rwaQuery.trim().toLowerCase();
    if (!q) return rwaTokens.slice(0, 15);
    return rwaTokens
      .filter(
        (t) =>
          t.symbol.toLowerCase().includes(q) ||
          t.name.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q)
      )
      .slice(0, 15);
  }, [rwaTokens, rwaQuery]);

  if (!open) return null;

  const parsedAmount = parseFloat(amount.replace(/,/g, "")) || 0;

  const activeToken = tab === "crypto" ? selectedCrypto : tab === "rwa" ? selectedRwa : null;

  const previewAsset: ManualAsset = {
    id: "preview",
    category: tab,
    symbol:
      tab === "cash"
        ? cashCode
        : tab === "metal"
          ? metalSym
          : (activeToken?.symbol || (tab === "crypto" ? "BTC" : "XAUT")).toUpperCase(),
    label:
      label.trim() ||
      (tab === "cash"
        ? `${CURRENCIES[cashCode]?.name || cashCode} Cash`
        : tab === "metal"
          ? metalSym === "XAU"
            ? "Physical Gold"
            : "Physical Silver"
          : activeToken?.name || (tab === "crypto" ? "Bitcoin" : "RWA Token")),
    amount: parsedAmount,
    unit:
      tab === "cash"
        ? cashCode
        : tab === "metal"
          ? metalUnit
          : (activeToken?.symbol || (tab === "crypto" ? "BTC" : "XAUT")).toUpperCase(),
    customPriceUSD: activeToken?.price,
    logoUrl: activeToken?.logo_url,
    coinId: activeToken?.id
  };

  const previewUSD = evaluateManualAssetUSD(previewAsset);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (parsedAmount <= 0) return;
    if ((tab === "rwa" || tab === "crypto") && !activeToken) return;
    onAdd({
      ...previewAsset,
      id: `ma_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
    });
    setAmount("");
    setLabel("");
    onClose();
  }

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
          className="w-full max-w-xl rounded-3xl border border-white/[0.1] bg-[#11141B] p-6 shadow-2xl"
        >
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h3 className="font-display text-lg font-semibold text-[#F2F2EF]">Add Asset</h3>
              <p className="mt-0.5 text-xs text-[#828894]">
                Track crypto, tokenized RWA, fiat cash, and physical gold or silver.
              </p>
            </div>
            <button
              onClick={onClose}
              aria-label="Close"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 text-[#828894] hover:border-white/25 hover:text-[#F2F2EF] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mb-5 grid grid-cols-4 gap-1 rounded-2xl border border-white/[0.08] bg-[#0B0D10] p-1">
            {(
              [
                { id: "crypto", label: "Crypto", icon: Bitcoin },
                { id: "rwa", label: "RWA", icon: Coins },
                { id: "cash", label: "Cash", icon: Banknote },
                { id: "metal", label: "Metals", icon: Gem }
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-medium transition-colors cursor-pointer ${
                    tab === t.id
                      ? "bg-[#A3F7BF] font-semibold text-[#0B0E11]"
                      : "text-[#828894] hover:text-[#F2F2EF]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {tab === "crypto" && (
              <div className="space-y-2.5">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#7C828D]" />
                  <input
                    value={cryptoQuery}
                    onChange={(e) => setCryptoQuery(e.target.value)}
                    placeholder="Search crypto (BTC, ETH, SOL, BNB, XRP, SUI, HYPE...)"
                    className="h-10 w-full rounded-xl border border-white/10 bg-[#0B0D10] pl-10 pr-3 text-xs text-[#F2F2EF] placeholder:text-[#7C828D] focus:border-[#A3F7BF]/50 focus:outline-none"
                  />
                </div>

                <div className="max-h-56 divide-y divide-white/[0.05] overflow-y-auto rounded-2xl border border-white/[0.08] bg-[#0B0D10] [color-scheme:dark]">
                  {cryptoLoading && cryptoTokens.length === 0 ? (
                    <div className="flex items-center justify-center gap-2 py-8 text-xs text-[#828894]">
                      <Loader2 className="h-4 w-4 animate-spin text-[#A3F7BF]" />
                      <span>Loading live crypto prices...</span>
                    </div>
                  ) : filteredCrypto.length === 0 ? (
                    <div className="py-8 text-center text-xs text-[#7C828D]">
                      No matching cryptocurrency found.
                    </div>
                  ) : (
                    filteredCrypto.map((t) => {
                      const active = selectedCrypto?.id === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            setSelectedCrypto(t);
                            setLabel(t.name);
                          }}
                          className={`flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                            active ? "bg-[#A3F7BF]/12" : "hover:bg-white/[0.03]"
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <img
                              src={t.logo_url}
                              alt={t.symbol}
                              loading="lazy"
                              className="h-8 w-8 shrink-0 rounded-full border border-white/10 bg-[#15181F] object-cover"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-xs font-semibold text-[#F2F2EF]">
                                  {t.name}
                                </span>
                                <span className="rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-[10px] text-[#9EA4B0]">
                                  {t.symbol}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-3">
                            <div className="text-right font-mono">
                              <div className="text-xs font-medium text-[#F2F2EF]">
                                {formatMoney(t.price, displayCurrency)}
                              </div>
                              <div
                                className={`text-[10px] ${
                                  t.percent_change_24h >= 0 ? "text-[#A3F7BF]" : "text-[#FF5A52]"
                                }`}
                              >
                                {formatPct(t.percent_change_24h)}
                              </div>
                            </div>
                            <div
                              className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                                active
                                  ? "border-[#A3F7BF] bg-[#A3F7BF] text-[#0B0E11]"
                                  : "border-white/15"
                              }`}
                            >
                              {active && <Check className="h-3 w-3" />}
                            </div>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
            {tab === "rwa" && (
              <div className="space-y-2.5">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#7C828D]" />
                  <input
                    value={rwaQuery}
                    onChange={(e) => setRwaQuery(e.target.value)}
                    placeholder="Search tokenized RWA (XAUT, PAXG, KAG, NVDAX, SPYX, QQQX...)"
                    className="h-10 w-full rounded-xl border border-white/10 bg-[#0B0D10] pl-10 pr-3 text-xs text-[#F2F2EF] placeholder:text-[#7C828D] focus:border-[#A3F7BF]/50 focus:outline-none"
                  />
                </div>

                <div className="max-h-56 divide-y divide-white/[0.05] overflow-y-auto rounded-2xl border border-white/[0.08] bg-[#0B0D10] [color-scheme:dark]">
                  {rwaLoading && rwaTokens.length === 0 ? (
                    <div className="flex items-center justify-center gap-2 py-8 text-xs text-[#828894]">
                      <Loader2 className="h-4 w-4 animate-spin text-[#A3F7BF]" />
                      <span>Loading live RWA tokens from CoinMarketCap...</span>
                    </div>
                  ) : filteredRwa.length === 0 ? (
                    <div className="py-8 text-center text-xs text-[#7C828D]">
                      No matching RWA token found.
                    </div>
                  ) : (
                    filteredRwa.map((t) => {
                      const active = selectedRwa?.id === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            setSelectedRwa(t);
                            setLabel(t.name);
                          }}
                          className={`flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                            active ? "bg-[#A3F7BF]/12" : "hover:bg-white/[0.03]"
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <img
                              src={t.logo_url}
                              alt={t.symbol}
                              loading="lazy"
                              className="h-8 w-8 shrink-0 rounded-full border border-white/10 bg-[#15181F] object-cover"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-xs font-semibold text-[#F2F2EF]">
                                  {t.name}
                                </span>
                                <span className="rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-[10px] text-[#9EA4B0]">
                                  {t.symbol}
                                </span>
                              </div>
                              <div className="mt-0.5 text-[10px] text-[#7C828D]">{t.category}</div>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-3">
                            <div className="text-right font-mono">
                              <div className="text-xs font-medium text-[#F2F2EF]">
                                {formatMoney(t.price, displayCurrency)}
                              </div>
                              <div
                                className={`text-[10px] ${
                                  t.percent_change_24h >= 0 ? "text-[#A3F7BF]" : "text-[#FF5A52]"
                                }`}
                              >
                                {formatPct(t.percent_change_24h)}
                              </div>
                            </div>
                            <div
                              className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                                active
                                  ? "border-[#A3F7BF] bg-[#A3F7BF] text-[#0B0E11]"
                                  : "border-white/15"
                              }`}
                            >
                              {active && <Check className="h-3 w-3" />}
                            </div>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {tab === "cash" && (
              <div className="space-y-2.5">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#7C828D]" />
                  <input
                    value={fxQuery}
                    onChange={(e) => setFxQuery(e.target.value)}
                    placeholder="Search any currency (USD, EUR, GBP, JPY, CHF, SGD...)"
                    className="h-10 w-full rounded-xl border border-white/10 bg-[#0B0D10] pl-10 pr-3 text-xs text-[#F2F2EF] placeholder:text-[#7C828D] focus:border-[#A3F7BF]/50 focus:outline-none"
                  />
                </div>
                <div className="max-h-52 divide-y divide-white/[0.05] overflow-y-auto rounded-2xl border border-white/[0.08] bg-[#0B0D10]">
                  {filteredCurrencies.map((c) => {
                    const active = cashCode === c.code;
                    return (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => setCashCode(c.code)}
                        className={`flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                          active ? "bg-[#A3F7BF]/12" : "hover:bg-white/[0.03]"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <CurrencyFlag code={c.code} />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-xs font-semibold text-[#F2F2EF]">
                                {c.code}
                              </span>
                              <span className="truncate text-xs text-[#9EA4B0]">{c.name}</span>
                            </div>
                            <div className="font-mono text-[10px] text-[#7C828D]">
                              1 USD ={" "}
                              {c.rate.toLocaleString("en-US", { maximumFractionDigits: 2 })}{" "}
                              {c.code}
                            </div>
                          </div>
                        </div>
                        <div
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                            active
                              ? "border-[#A3F7BF] bg-[#A3F7BF] text-[#0B0E11]"
                              : "border-white/15"
                          }`}
                        >
                          {active && <Check className="h-3 w-3" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {tab === "metal" && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  {(
                    [
                      {
                        sym: "XAU" as const,
                        title: "Physical Gold",
                        sub: "Fine Gold Bullion / Bars",
                        spotOz: METAL_PRICES.XAU
                      },
                      {
                        sym: "XAG" as const,
                        title: "Physical Silver",
                        sub: "Fine Silver Bullion / Bars",
                        spotOz: METAL_PRICES.XAG
                      }
                    ] as const
                  ).map((m) => {
                    const active = metalSym === m.sym;
                    return (
                      <button
                        key={m.sym}
                        type="button"
                        onClick={() => setMetalSym(m.sym)}
                        className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left transition-colors cursor-pointer ${
                          active
                            ? "border-[#A3F7BF]/50 bg-[#A3F7BF]/10"
                            : "border-white/10 bg-[#0B0D10] hover:border-white/20"
                        }`}
                      >
                        <MetalEmblem symbol={m.sym} size="lg" />
                        <div className="min-w-0">
                          <div className="font-display text-sm font-semibold text-[#F2F2EF]">
                            {m.title}
                          </div>
                          <div className="text-[11px] text-[#7C828D]">{m.sub}</div>
                          <div className="mt-1 font-mono text-[11px] font-medium text-[#A3F7BF]">
                            {formatMoney(m.spotOz / TROY_OZ_TO_GRAMS, displayCurrency)} / g
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#828894]">Weight Unit:</span>
                  {(
                    [
                      { id: "g", label: "Grams (g)" },
                      { id: "oz", label: "Troy Ounces (oz)" }
                    ] as const
                  ).map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => setMetalUnit(u.id)}
                      className={`rounded-full px-3.5 py-1 text-xs font-medium cursor-pointer ${
                        metalUnit === u.id
                          ? "bg-[#A3F7BF] font-semibold text-[#0B0E11]"
                          : "border border-white/10 bg-[#0B0D10] text-[#8A909E] hover:text-[#F2F2EF]"
                      }`}
                    >
                      {u.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[#8A909E]">
                  {tab === "cash"
                    ? `Amount (${cashCode})`
                    : tab === "metal"
                      ? `Weight (${metalUnit})`
                      : `Quantity (${activeToken?.symbol || (tab === "crypto" ? "BTC" : "RWA")})`}
                </label>
                <div className="flex h-10 w-full items-center gap-2 rounded-xl border border-white/10 bg-[#0B0D10] px-3 focus-within:border-[#A3F7BF]/50">
                  {tab === "cash" && (
                    <span className="shrink-0 font-mono text-xs text-[#7C828D]">
                      {(CURRENCIES[cashCode]?.symbol || cashCode).trim()}
                    </span>
                  )}
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    value={amount}
                    onChange={(e) => setAmount(formatAmountInput(e.target.value))}
                    placeholder={tab === "cash" ? "10,000" : tab === "metal" ? "10" : "1.5"}
                    className="h-full w-full min-w-0 bg-transparent font-mono text-sm text-[#F2F2EF] placeholder:text-[#555B66] focus:outline-none"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[#8A909E]">Label (optional)</label>
                <input
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder={
                    tab === "cash"
                      ? "Bank Savings, Cash Reserve"
                      : tab === "metal"
                        ? "Gold Bullion 10g, Silver Bar"
                        : tab === "crypto"
                          ? "Exchange Spot, Hardware Wallet"
                          : "Cold Wallet, Exchange RWA"
                  }
                  className="h-10 w-full rounded-xl border border-white/10 bg-[#0B0D10] px-3 text-xs text-[#F2F2EF] placeholder:text-[#555B66] focus:border-[#A3F7BF]/50 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-2xl border border-white/[0.08] bg-[#0B0D10] px-4 py-3">
              <div className="flex items-center gap-2.5">
                <ManualAssetAvatar asset={previewAsset} />
                <div>
                  <div className="text-xs font-medium text-[#F2F2EF]">{previewAsset.label}</div>
                  <div className="font-mono text-[10px] text-[#7C828D]">Estimated Value</div>
                </div>
              </div>
              <span className="font-mono text-base font-semibold text-[#A3F7BF]">
                {formatMoney(previewUSD, displayCurrency)}
              </span>
            </div>

            <button
              type="submit"
              className="inline-flex h-10 w-full items-center justify-center rounded-full bg-[#A3F7BF] text-xs font-semibold text-[#0B0E11] hover:bg-[#8deea9] cursor-pointer"
            >
              Add to Portfolio
            </button>
          </form>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
