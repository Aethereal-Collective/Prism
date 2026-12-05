import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export type CurrencyCode = "USD" | "EUR" | "GBP" | "JPY" | "SGD" | "IDR";

export const CURRENCIES: Record<CurrencyCode, { symbol: string; rate: number }> = {
  USD: { symbol: "$", rate: 1 },
  EUR: { symbol: "€", rate: 0.95 },
  GBP: { symbol: "£", rate: 0.79 },
  JPY: { symbol: "¥", rate: 150.2 },
  SGD: { symbol: "S$", rate: 1.34 },
  IDR: { symbol: "Rp ", rate: 15900 }
};

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatMoney(val: number, currency: CurrencyCode = "USD"): string {
  const cfg = CURRENCIES[currency] || CURRENCIES.USD;
  if (!Number.isFinite(val)) return `${cfg.symbol}0`;
  const v = val * cfg.rate;

  if (v >= 1e12) return `${cfg.symbol}${(v / 1e12).toFixed(2)}T`;
  if (v >= 1e9) return `${cfg.symbol}${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `${cfg.symbol}${(v / 1e6).toFixed(2)}M`;
  if (currency === "IDR" || currency === "JPY") {
    return `${cfg.symbol}${Math.round(v).toLocaleString("en-US")}`;
  }
  if (v >= 1000) return `${cfg.symbol}${v.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  if (v >= 1) return `${cfg.symbol}${v.toFixed(2)}`;
  if (v >= 0.01) return `${cfg.symbol}${v.toFixed(4)}`;
  return `${cfg.symbol}${v.toFixed(7)}`;
}

export function formatPct(val: number): string {
  if (!Number.isFinite(val)) return "0.00%";
  const sign = val > 0 ? "+" : "";
  return `${sign}${val.toFixed(2)}%`;
}
