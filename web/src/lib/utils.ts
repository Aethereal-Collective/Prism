import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export type CurrencyCode = string;

export interface CurrencyInfo {
  code: string;
  name: string;
  symbol: string;
  rate: number;
}

const ZERO_DECIMAL_CURRENCIES = new Set([
  "IDR", "JPY", "KRW", "VND", "CLP", "HUF", "PYG", "UGX", "RWF", "GNF", "XOF", "XAF", "KMF", "MGA", "BIF", "DJF", "VUV", "ISK"
]);

const BASE_CURRENCIES: Record<string, { name: string; symbol: string; rate: number }> = {
  USD: { name: "US Dollar", symbol: "$", rate: 1 },
  IDR: { name: "Indonesian Rupiah", symbol: "Rp ", rate: 15900 },
  EUR: { name: "Euro", symbol: "€", rate: 0.95 },
  GBP: { name: "British Pound", symbol: "£", rate: 0.79 },
  JPY: { name: "Japanese Yen", symbol: "¥", rate: 150.2 },
  SGD: { name: "Singapore Dollar", symbol: "S$", rate: 1.34 },
  MYR: { name: "Malaysian Ringgit", symbol: "RM ", rate: 4.46 },
  AUD: { name: "Australian Dollar", symbol: "A$", rate: 1.54 },
  CAD: { name: "Canadian Dollar", symbol: "C$", rate: 1.4 },
  CHF: { name: "Swiss Franc", symbol: "CHF ", rate: 0.88 },
  CNY: { name: "Chinese Yuan", symbol: "¥", rate: 7.25 },
  HKD: { name: "Hong Kong Dollar", symbol: "HK$", rate: 7.78 },
  KRW: { name: "South Korean Won", symbol: "₩", rate: 1405 },
  INR: { name: "Indian Rupee", symbol: "₹", rate: 84.5 },
  THB: { name: "Thai Baht", symbol: "฿", rate: 34.4 },
  PHP: { name: "Philippine Peso", symbol: "₱", rate: 58.6 },
  VND: { name: "Vietnamese Dong", symbol: "₫", rate: 25400 },
  TWD: { name: "New Taiwan Dollar", symbol: "NT$", rate: 32.5 },
  NZD: { name: "New Zealand Dollar", symbol: "NZ$", rate: 1.7 },
  AED: { name: "UAE Dirham", symbol: "AED ", rate: 3.67 },
  SAR: { name: "Saudi Riyal", symbol: "SAR ", rate: 3.75 },
  BRL: { name: "Brazilian Real", symbol: "R$", rate: 6.02 },
  MXN: { name: "Mexican Peso", symbol: "MX$", rate: 20.3 },
  TRY: { name: "Turkish Lira", symbol: "₺", rate: 34.7 },
  ZAR: { name: "South African Rand", symbol: "R ", rate: 18.1 },
  PLN: { name: "Polish Zloty", symbol: "zł", rate: 4.07 },
  SEK: { name: "Swedish Krona", symbol: "kr ", rate: 10.9 },
  NOK: { name: "Norwegian Krone", symbol: "kr ", rate: 11.0 },
  DKK: { name: "Danish Krone", symbol: "kr ", rate: 7.08 },
  NGN: { name: "Nigerian Naira", symbol: "₦", rate: 1650 },
  PKR: { name: "Pakistani Rupee", symbol: "Rs ", rate: 278 },
  BDT: { name: "Bangladeshi Taka", symbol: "৳", rate: 119.5 },
  ARS: { name: "Argentine Peso", symbol: "ARS ", rate: 1012 },
  COP: { name: "Colombian Peso", symbol: "COP ", rate: 4410 },
  CLP: { name: "Chilean Peso", symbol: "CLP ", rate: 975 },
  ILS: { name: "Israeli Shekel", symbol: "₪", rate: 3.63 },
  CZK: { name: "Czech Koruna", symbol: "Kč ", rate: 23.9 },
  HUF: { name: "Hungarian Forint", symbol: "Ft ", rate: 392 },
  RON: { name: "Romanian Leu", symbol: "lei ", rate: 4.72 },
  UAH: { name: "Ukrainian Hryvnia", symbol: "₴", rate: 41.5 },
  EGP: { name: "Egyptian Pound", symbol: "E£", rate: 49.6 },
  KES: { name: "Kenyan Shilling", symbol: "KSh ", rate: 129 },
  KWD: { name: "Kuwaiti Dinar", symbol: "KD ", rate: 0.31 },
  QAR: { name: "Qatari Riyal", symbol: "QR ", rate: 3.64 }
};

export const CURRENCIES: Record<string, CurrencyInfo> = Object.fromEntries(
  Object.entries(BASE_CURRENCIES).map(([code, v]) => [code, { code, ...v }])
);

function resolveCurrencyName(code: string): string {
  if (BASE_CURRENCIES[code]?.name) return BASE_CURRENCIES[code].name;
  try {
    const dn = new Intl.DisplayNames(["en"], { type: "currency" });
    return dn.of(code) || code;
  } catch {
    return code;
  }
}

function resolveCurrencySymbol(code: string): string {
  if (BASE_CURRENCIES[code]?.symbol) return BASE_CURRENCIES[code].symbol;
  try {
    const parts = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: code,
      currencyDisplay: "narrowSymbol"
    }).formatToParts(0);
    const sym = parts.find((p) => p.type === "currency")?.value || code;
    return sym.length > 2 ? `${sym} ` : sym;
  } catch {
    return `${code} `;
  }
}

let fxLoaded = false;

export async function loadLiveFXRates(): Promise<CurrencyInfo[]> {
  if (!fxLoaded) {
    try {
      const res = await fetch("https://open.er-api.com/v6/latest/USD");
      if (res.ok) {
        const data = await res.json();
        const rates: Record<string, number> = data?.rates || {};
        for (const [code, rate] of Object.entries(rates)) {
          if (typeof rate === "number" && Number.isFinite(rate) && rate > 0) {
            CURRENCIES[code] = {
              code,
              name: resolveCurrencyName(code),
              symbol: resolveCurrencySymbol(code),
              rate
            };
          }
        }
        fxLoaded = true;
      }
    } catch {
      // keep fallback rates
    }
  }
  return getAllCurrencies();
}

export function getAllCurrencies(): CurrencyInfo[] {
  return Object.values(CURRENCIES).sort((a, b) => a.code.localeCompare(b.code));
}

export const METAL_PRICES: { XAU: number; XAG: number } = {
  XAU: 3795.0,
  XAG: 46.35
};

export const TROY_OZ_TO_GRAMS = 31.1034768;

let metalsLoaded = false;

export async function loadMetalSpotPrices(): Promise<{ XAU: number; XAG: number }> {
  if (!metalsLoaded) {
    try {
      const [xauRes, xagRes] = await Promise.all([
        fetch("https://api.gold-api.com/price/XAU"),
        fetch("https://api.gold-api.com/price/XAG")
      ]);
      if (xauRes.ok) {
        const d = await xauRes.json();
        if (typeof d?.price === "number" && d.price > 0) METAL_PRICES.XAU = d.price;
      }
      if (xagRes.ok) {
        const d = await xagRes.json();
        if (typeof d?.price === "number" && d.price > 0) METAL_PRICES.XAG = d.price;
      }
      metalsLoaded = true;
    } catch {
      // keep fallback spot prices
    }
  }
  return { ...METAL_PRICES };
}

export interface CMCRWAToken {
  id: number;
  symbol: string;
  name: string;
  price: number;
  percent_change_24h: number;
  market_cap: number;
  logo_url: string;
  category: string;
}

export const RWA_LIVE_PRICES: Record<string, number> = {};
export const CRYPTO_LIVE_PRICES: Record<string, number> = {};
let cachedCMCRWA: CMCRWAToken[] = [];
let cachedCMCCrypto: CMCRWAToken[] = [];

export async function loadCMCRWATokens(): Promise<CMCRWAToken[]> {
  if (cachedCMCRWA.length > 0) return cachedCMCRWA;
  try {
    const res = await fetch("/api/rwa/tokens");
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.tokens)) {
        cachedCMCRWA = data.tokens;
        for (const t of cachedCMCRWA) {
          if (t.symbol && t.price > 0) {
            RWA_LIVE_PRICES[t.symbol.toUpperCase()] = t.price;
          }
        }
      }
    }
  } catch {
    // ignore network error
  }
  return cachedCMCRWA;
}

export async function loadCMCCryptoTokens(query = ""): Promise<CMCRWAToken[]> {
  const q = query.trim();
  if (!q && cachedCMCCrypto.length > 0) return cachedCMCCrypto;
  try {
    const url = q
      ? `/api/crypto/tokens?q=${encodeURIComponent(q)}`
      : "/api/crypto/tokens";
    const res = await fetch(url);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.tokens)) {
        for (const t of data.tokens) {
          if (t.symbol && t.price > 0) {
            CRYPTO_LIVE_PRICES[t.symbol.toUpperCase()] = t.price;
          }
        }
        if (!q) cachedCMCCrypto = data.tokens;
        return data.tokens;
      }
    }
  } catch {
    // ignore network error
  }
  return q ? [] : cachedCMCCrypto;
}

const CURRENCY_FLAG_OVERRIDES: Record<string, string> = {
  USD: "us",
  EUR: "eu",
  GBP: "gb",
  IDR: "id",
  SGD: "sg",
  JPY: "jp",
  AUD: "au",
  CAD: "ca",
  CHF: "ch",
  CNY: "cn",
  HKD: "hk",
  KRW: "kr",
  MYR: "my",
  THB: "th",
  VND: "vn",
  PHP: "ph",
  INR: "in",
  AED: "ae",
  SAR: "sa",
  BRL: "br",
  TRY: "tr",
  NZD: "nz",
  TWD: "tw",
  SEK: "se",
  NOK: "no",
  DKK: "dk",
  PLN: "pl",
  ZAR: "za",
  MXN: "mx",
  ARS: "ar",
  CLP: "cl",
  COP: "co",
  PEN: "pe",
  ILS: "il",
  QAR: "qa",
  KWD: "kw",
  EGP: "eg",
  NGN: "ng",
  PKR: "pk",
  BDT: "bd",
  LKR: "lk",
  UAH: "ua",
  RUB: "ru",
  CZK: "cz",
  HUF: "hu",
  RON: "ro"
};

export function getCurrencyFlagUrl(code: string): string {
  const upper = (code || "USD").toUpperCase();
  const cc = CURRENCY_FLAG_OVERRIDES[upper] || upper.slice(0, 2).toLowerCase();
  return `https://flagcdn.com/w40/${cc}.png`;
}

export interface ManualAsset {
  id: string;
  category: "crypto" | "cash" | "metal" | "rwa";
  symbol: string;
  label: string;
  amount: number;
  unit: string;
  customPriceUSD?: number;
  logoUrl?: string;
  coinId?: number;
}

export function evaluateManualAssetUSD(asset: ManualAsset): number {
  if (!Number.isFinite(asset.amount) || asset.amount <= 0) return 0;
  if (asset.category === "cash") {
    const rate = CURRENCIES[asset.symbol]?.rate || 1;
    return asset.amount / rate;
  }
  if (asset.category === "metal") {
    const ozPrice = asset.symbol === "XAG" ? METAL_PRICES.XAG : METAL_PRICES.XAU;
    if (asset.unit === "g") {
      return asset.amount * (ozPrice / TROY_OZ_TO_GRAMS);
    }
    return asset.amount * ozPrice;
  }
  const sym = asset.symbol.toUpperCase();
  if (asset.category === "crypto") {
    if (CRYPTO_LIVE_PRICES[sym] && CRYPTO_LIVE_PRICES[sym] > 0) {
      return asset.amount * CRYPTO_LIVE_PRICES[sym];
    }
    if (asset.customPriceUSD && asset.customPriceUSD > 0) {
      return asset.amount * asset.customPriceUSD;
    }
    return asset.amount;
  }
  // RWA: prefer live CMC price, then user custom price, then spot fallback
  if (RWA_LIVE_PRICES[sym] && RWA_LIVE_PRICES[sym] > 0) {
    return asset.amount * RWA_LIVE_PRICES[sym];
  }
  if (asset.customPriceUSD && asset.customPriceUSD > 0) {
    return asset.amount * asset.customPriceUSD;
  }
  if (sym === "XAUT" || sym === "PAXG") return asset.amount * METAL_PRICES.XAU;
  if (sym === "KAG" || sym === "SLVON") return asset.amount * METAL_PRICES.XAG;
  return asset.amount;
}

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatMoney(val: number, currency: CurrencyCode = "USD"): string {
  const cfg = CURRENCIES[currency] || CURRENCIES.USD;
  if (!Number.isFinite(val)) return `${cfg.symbol}0.00`;
  const v = Math.abs(val) * cfg.rate;
  if (v < 1e-9) {
    return ZERO_DECIMAL_CURRENCIES.has(currency) ? `${cfg.symbol}0` : `${cfg.symbol}0.00`;
  }
  const sign = val < 0 ? "-" : "";

  if (v >= 1e12) return `${sign}${cfg.symbol}${(v / 1e12).toFixed(2)}T`;
  if (v >= 1e9) return `${sign}${cfg.symbol}${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `${sign}${cfg.symbol}${(v / 1e6).toFixed(2)}M`;
  if (ZERO_DECIMAL_CURRENCIES.has(currency)) {
    return `${sign}${cfg.symbol}${Math.round(v).toLocaleString("en-US")}`;
  }
  if (v >= 1000) {
    return `${sign}${cfg.symbol}${v.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  }
  if (v >= 1) return `${sign}${cfg.symbol}${v.toFixed(2)}`;
  if (v >= 0.01) return `${sign}${cfg.symbol}${v.toFixed(4)}`;
  return `${sign}${cfg.symbol}${v.toFixed(6)}`;
}

export function formatPct(val: number): string {
  if (!Number.isFinite(val)) return "0.00%";
  const sign = val > 0 ? "+" : "";
  return `${sign}${val.toFixed(2)}%`;
}
