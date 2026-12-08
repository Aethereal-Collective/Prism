import { useState } from "react";

export function Sparkline({
  change1h,
  change24h,
  change7d,
  width = 88,
  height = 28
}: {
  change1h: number;
  change24h: number;
  change7d: number;
  width?: number;
  height?: number;
}) {
  const positive = change7d >= 0;
  const stroke = positive ? "#A3F7BF" : "#FF5A52";

  const start = 100;
  const mid7d = start * (1 + (change7d - change24h) / 200);
  const pre24h = start * (1 + (change7d - change24h) / 100);
  const pre1h = pre24h * (1 + (change24h - change1h) / 100);
  const end = start * (1 + change7d / 100);

  const pts = [
    start,
    (start + mid7d) / 2,
    mid7d,
    (mid7d + pre24h) / 2,
    pre24h,
    pre1h,
    end
  ];
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const span = max - min || 1;

  const coords = pts
    .map((v, i) => {
      const x = (i / (pts.length - 1)) * width;
      const y = height - 4 - ((v - min) / span) * (height - 8);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} fill="none">
      <polyline
        points={coords}
        stroke={stroke}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CoinIcon({ id, symbol }: { id: number; symbol: string }) {
  const [failed, setFailed] = useState(false);
  if (failed || !id) {
    return (
      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1A1E26] font-mono text-[10px] font-bold text-[#A3F7BF]">
        {symbol.slice(0, 3)}
      </div>
    );
  }
  return (
    <img
      src={`https://s2.coinmarketcap.com/static/img/coins/64x64/${id}.png`}
      alt={symbol}
      width={28}
      height={28}
      className="h-7 w-7 shrink-0 rounded-full bg-[#1A1E26] object-cover"
      onError={() => setFailed(true)}
    />
  );
}

const PROTOCOL_LOGOS: Record<string, string> = {
  "aave v3": "https://s2.coinmarketcap.com/static/img/coins/64x64/7278.png",
  "aave-v3": "https://s2.coinmarketcap.com/static/img/coins/64x64/7278.png",
  "lido staking": "https://s2.coinmarketcap.com/static/img/coins/64x64/8000.png",
  lido: "https://s2.coinmarketcap.com/static/img/coins/64x64/8000.png",
  "morpho blue": "https://s2.coinmarketcap.com/static/img/coins/64x64/34104.png",
  "morpho-blue": "https://s2.coinmarketcap.com/static/img/coins/64x64/34104.png",
  morpho: "https://s2.coinmarketcap.com/static/img/coins/64x64/34104.png",
  "kamino lend": "https://s2.coinmarketcap.com/static/img/coins/64x64/30985.png",
  "kamino-lend": "https://s2.coinmarketcap.com/static/img/coins/64x64/30985.png",
  "jito staking": "https://s2.coinmarketcap.com/static/img/coins/64x64/28541.png",
  jito: "https://s2.coinmarketcap.com/static/img/coins/64x64/28541.png",
  marinade: "https://s2.coinmarketcap.com/static/img/coins/64x64/11461.png",
  "uniswap v3": "https://s2.coinmarketcap.com/static/img/coins/64x64/7083.png",
  compound: "https://s2.coinmarketcap.com/static/img/coins/64x64/5692.png",
  "compound-v3": "https://s2.coinmarketcap.com/static/img/coins/64x64/5692.png",
  ethena: "https://s2.coinmarketcap.com/static/img/coins/64x64/30171.png",
  spark: "https://icons.llamao.fi/icons/protocols/spark?w=64&h=64",
  pendle: "https://s2.coinmarketcap.com/static/img/coins/64x64/9481.png",
  "aerodrome-v2": "https://s2.coinmarketcap.com/static/img/coins/64x64/29270.png",
  raydium: "https://s2.coinmarketcap.com/static/img/coins/64x64/8526.png",
  hyperliquid: "https://s2.coinmarketcap.com/static/img/coins/64x64/32196.png",
  "binance futures": "https://s2.coinmarketcap.com/static/img/exchanges/64x64/270.png",
  "bybit perps": "https://s2.coinmarketcap.com/static/img/exchanges/64x64/521.png",
  "okx perps": "https://s2.coinmarketcap.com/static/img/exchanges/64x64/294.png",
  "bitget futures": "https://s2.coinmarketcap.com/static/img/exchanges/64x64/513.png",
  "gate.io futures": "https://s2.coinmarketcap.com/static/img/exchanges/64x64/302.png",
  "mexc futures": "https://s2.coinmarketcap.com/static/img/exchanges/64x64/544.png",
  "dydx v4": "https://s2.coinmarketcap.com/static/img/coins/64x64/28324.png",
  "orderly network": "https://s2.coinmarketcap.com/static/img/coins/64x64/32757.png",
  paradex: "https://icons.llamao.fi/icons/protocols/paradex?w=64&h=64",
  "gmx v2": "https://s2.coinmarketcap.com/static/img/coins/64x64/11857.png",
  "drift perps": "https://s2.coinmarketcap.com/static/img/coins/64x64/31278.png",
  drift: "https://s2.coinmarketcap.com/static/img/coins/64x64/31278.png",
  polymarket: "https://icons.llamao.fi/icons/protocols/polymarket?w=64&h=64"
};

const CHAIN_LOGOS: Record<string, string> = {
  Ethereum: "https://s2.coinmarketcap.com/static/img/coins/64x64/1027.png",
  Arbitrum: "https://s2.coinmarketcap.com/static/img/coins/64x64/11841.png",
  Base: "https://icons.llamao.fi/icons/chains/rsz_base.jpg",
  Optimism: "https://s2.coinmarketcap.com/static/img/coins/64x64/11840.png",
  Polygon: "https://s2.coinmarketcap.com/static/img/coins/64x64/3890.png",
  "BNB Chain": "https://s2.coinmarketcap.com/static/img/coins/64x64/1839.png",
  Solana: "https://s2.coinmarketcap.com/static/img/coins/64x64/5426.png",
  "Hyperliquid L1": "https://s2.coinmarketcap.com/static/img/coins/64x64/32196.png"
};

export function ProtocolIcon({ name }: { name: string }) {
  const [failed, setFailed] = useState(false);
  const src = PROTOCOL_LOGOS[name.toLowerCase()];
  if (!src || failed) {
    return (
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#A3F7BF]/12 font-display text-xs font-bold text-[#A3F7BF]">
        {name.slice(0, 2).toUpperCase()}
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={name}
      width={36}
      height={36}
      onError={() => setFailed(true)}
      className="h-9 w-9 shrink-0 rounded-xl border border-white/10 bg-[#0E1013] object-cover"
    />
  );
}

export function ChainIcon({ chain }: { chain: string }) {
  const [failed, setFailed] = useState(false);
  const src = CHAIN_LOGOS[chain] || CHAIN_LOGOS.Ethereum;
  if (failed) {
    return (
      <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-white/10 font-mono text-[8px] text-[#F2F2EF]">
        {chain.slice(0, 1)}
      </span>
    );
  }
  return (
    <img
      src={src}
      alt={chain}
      width={16}
      height={16}
      onError={() => setFailed(true)}
      className="h-4 w-4 shrink-0 rounded-full bg-[#0E1013] object-cover"
    />
  );
}
