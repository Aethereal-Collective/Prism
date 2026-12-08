import { type CurrencyCode, formatMoney, formatPct, getCurrencyFlagUrl } from "@/lib/utils";

export type CardTheme = "obsidian" | "carbon" | "receipt";

export interface FlexHolding {
  id: string;
  symbol: string;
  name: string;
  amount: number;
  value_usd: number;
  pnl_usd: number;
  pnl_pct: number;
  weight_pct: number;
  kind: "perp" | "spot" | "cash" | "metal" | "rwa";
  coin_id?: number;
  logo_url?: string;
}

export interface PortfolioBreakdown {
  walletUSD: number;
  perpsUSD: number;
  defiUSD: number;
  offchainUSD: number;
}

const SYMBOL_COIN_IDS: Record<string, number> = {
  BTC: 1,
  ETH: 1027,
  USDT: 825,
  USDC: 3408,
  SOL: 5426,
  BNB: 1839,
  XRP: 52,
  DOGE: 74,
  HYPE: 32196,
  LINK: 1975,
  AAVE: 7278,
  ARB: 11841,
  OP: 11840,
  POL: 3890,
  MATIC: 3890,
  SUI: 20947,
  XAUT: 5176,
  PAXG: 4705
};

const CHAIN_ICON_URLS: Record<string, string> = {
  Ethereum: "https://s2.coinmarketcap.com/static/img/coins/64x64/1027.png",
  Arbitrum: "https://s2.coinmarketcap.com/static/img/coins/64x64/11841.png",
  Base: "https://icons.llamao.fi/icons/chains/rsz_base.jpg",
  Optimism: "https://s2.coinmarketcap.com/static/img/coins/64x64/11840.png",
  Polygon: "https://s2.coinmarketcap.com/static/img/coins/64x64/3890.png",
  Solana: "https://s2.coinmarketcap.com/static/img/coins/64x64/5426.png",
  "Hyperliquid L1": "https://s2.coinmarketcap.com/static/img/coins/64x64/32196.png"
};

function resolveHoldingIconUrl(h: FlexHolding): string | null {
  if (h.kind === "metal") return null;
  if (h.kind === "cash") return getCurrencyFlagUrl(h.symbol);
  if (h.logo_url) return h.logo_url;
  const baseSym = h.symbol.replace("-PERP", "").toUpperCase();
  const id = h.coin_id || SYMBOL_COIN_IDS[baseSym];
  if (id) return `https://s2.coinmarketcap.com/static/img/coins/64x64/${id}.png`;
  return null;
}

function loadProxiedImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timer = window.setTimeout(() => resolve(null), 3500);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = `/api/proxy/icon?url=${encodeURIComponent(url)}`;
  });
}

function drawCircularImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cx: number,
  cy: number,
  r: number
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(img, cx - r, cy - r, r * 2, r * 2);
  ctx.restore();
}

function drawBullionCanvasIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  isSilver: boolean
) {
  const top = isSilver ? "#E2E8F0" : "#FDE68A";
  const mid = isSilver ? "#94A3B8" : "#F59E0B";
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, 18, 0, Math.PI * 2);
  ctx.fillStyle = isSilver ? "rgba(148,163,184,0.16)" : "rgba(251,191,36,0.16)";
  ctx.fill();
  ctx.strokeStyle = isSilver ? "rgba(203,213,225,0.4)" : "rgba(252,211,77,0.45)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = mid;
  ctx.beginPath();
  ctx.moveTo(cx - 10, cy + 7);
  ctx.lineTo(cx - 6, cy - 6);
  ctx.lineTo(cx + 6, cy - 6);
  ctx.lineTo(cx + 10, cy + 7);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = top;
  ctx.beginPath();
  ctx.moveTo(cx - 6, cy - 6);
  ctx.lineTo(cx + 6, cy - 6);
  ctx.lineTo(cx + 7.5, cy - 1);
  ctx.lineTo(cx - 7.5, cy - 1);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawCategoryGlyph(
  ctx: CanvasRenderingContext2D,
  kind: "spot" | "perps" | "defi" | "offchain",
  x: number,
  y: number
) {
  ctx.save();
  ctx.fillStyle = "#0D1016";
  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, 36, 36, 10);
  ctx.fill();
  ctx.stroke();

  const cx = x + 18;
  const cy = y + 18;
  if (kind === "spot") {
    ctx.strokeStyle = "#A3F7BF";
    ctx.fillStyle = "rgba(163,247,191,0.22)";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(cx - 10, cy - 7, 20, 14, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#A3F7BF";
    ctx.beginPath();
    ctx.arc(cx + 4, cy, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === "perps") {
    ctx.fillStyle = "#38BDF8";
    ctx.beginPath();
    ctx.moveTo(cx + 2, cy - 10);
    ctx.lineTo(cx - 8, cy + 1);
    ctx.lineTo(cx - 1, cy + 1);
    ctx.lineTo(cx - 2, cy + 10);
    ctx.lineTo(cx + 8, cy - 1);
    ctx.lineTo(cx + 1, cy - 1);
    ctx.closePath();
    ctx.fill();
  } else if (kind === "defi") {
    ctx.strokeStyle = "#A78BFA";
    ctx.fillStyle = "rgba(167,139,250,0.25)";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 2;
      const px = cx + Math.cos(a) * 9.5;
      const py = cy + Math.sin(a) * 9.5;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#A78BFA";
    ctx.beginPath();
    ctx.arc(cx, cy, 3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = "#F59E0B";
    ctx.beginPath();
    ctx.moveTo(cx - 9, cy + 6);
    ctx.lineTo(cx - 5, cy - 5);
    ctx.lineTo(cx + 5, cy - 5);
    ctx.lineTo(cx + 9, cy + 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#FDE68A";
    ctx.beginPath();
    ctx.moveTo(cx - 5, cy - 5);
    ctx.lineTo(cx + 5, cy - 5);
    ctx.lineTo(cx + 6.5, cy);
    ctx.lineTo(cx - 6.5, cy);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export async function downloadPortfolioCard(
  totalUSD: number,
  pnlUSD: number,
  pnlPct: number,
  topCoins: FlexHolding[],
  hideBalances: boolean,
  currency: CurrencyCode,
  theme: CardTheme = "obsidian",
  username = "",
  breakdown?: PortfolioBreakdown,
  activeChains: string[] = []
) {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 675;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const positive = pnlPct >= 0;
  const accent = positive ? "#A3F7BF" : "#FF5A52";
  const today = new Date().toISOString().slice(0, 10);

  // Preload official logos & chain icons via same-origin proxy
  const top3 = topCoins.slice(0, 3);
  const chains5 = activeChains.slice(0, 5);
  const [coinImgs, chainImgs] = await Promise.all([
    Promise.all(
      top3.map((c) => {
        const u = resolveHoldingIconUrl(c);
        return u ? loadProxiedImage(u) : Promise.resolve(null);
      })
    ),
    Promise.all(
      chains5.map((ch) => {
        const u = CHAIN_ICON_URLS[ch];
        return u ? loadProxiedImage(u) : Promise.resolve(null);
      })
    )
  ]);

  if (theme === "receipt") {
    ctx.fillStyle = "#F4F4F0";
    ctx.fillRect(0, 0, 1200, 675);

    ctx.strokeStyle = "rgba(11,14,17,0.18)";
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(88, 150);
    ctx.lineTo(1112, 150);
    ctx.moveTo(88, 488);
    ctx.lineTo(1112, 488);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "#0B0E11";
    ctx.font = "700 30px 'Space Grotesk', sans-serif";
    ctx.fillText(username ? `PRISM  ·  @${username}` : "PRISM", 88, 106);
    ctx.fillStyle = "rgba(11,14,17,0.55)";
    ctx.font = "500 20px 'JetBrains Mono', monospace";
    ctx.textAlign = "right";
    ctx.fillText(today, 1112, 106);
    ctx.textAlign = "left";

    let y = 212;
    topCoins.slice(0, 4).forEach((c) => {
      ctx.fillStyle = "#0B0E11";
      ctx.font = "600 24px 'JetBrains Mono', monospace";
      ctx.fillText(`${c.symbol}  (${c.weight_pct.toFixed(0)}%)`, 88, y);
      ctx.fillStyle = c.pnl_pct >= 0 ? "#0B7A4B" : "#C93B35";
      ctx.textAlign = "right";
      ctx.fillText(formatPct(c.pnl_pct), 1112, y);
      ctx.textAlign = "left";
      y += 66;
    });

    ctx.fillStyle = "#0B0E11";
    ctx.font = "700 30px 'JetBrains Mono', monospace";
    ctx.fillText(hideBalances ? "••••••" : formatMoney(totalUSD, currency), 88, 558);
    ctx.fillStyle = positive ? "#0B7A4B" : "#C93B35";
    ctx.font = "700 50px 'JetBrains Mono', monospace";
    ctx.textAlign = "right";
    ctx.fillText(formatPct(pnlPct), 1112, 562);
    ctx.textAlign = "left";

    ctx.fillStyle = "rgba(11,14,17,0.5)";
    ctx.font = "500 18px 'JetBrains Mono', monospace";
    ctx.fillText("prism.aethereal.top  ·  æthereal", 88, 626);
  } else {
    ctx.fillStyle = theme === "obsidian" ? "#090B0E" : "#0E1015";
    ctx.fillRect(0, 0, 1200, 675);

    if (theme === "obsidian") {
      const glow = ctx.createRadialGradient(980, 90, 20, 980, 90, 560);
      glow.addColorStop(0, positive ? "rgba(163, 247, 191, 0.22)" : "rgba(255, 90, 82, 0.22)");
      glow.addColorStop(1, "rgba(9, 11, 14, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, 1200, 675);
    }

    // Outer frame
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(36, 36, 1128, 603, 28);
    ctx.stroke();

    // Brand mark + @username
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(82, 108);
    ctx.lineTo(95, 82);
    ctx.lineTo(104, 82);
    ctx.lineTo(91, 108);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#F2F2EF";
    ctx.beginPath();
    ctx.moveTo(93, 113);
    ctx.lineTo(106, 87);
    ctx.lineTo(115, 87);
    ctx.lineTo(102, 113);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#F2F2EF";
    ctx.font = "600 24px 'Space Grotesk', sans-serif";
    ctx.fillText("Prism", 130, 104);
    if (username) {
      ctx.fillStyle = "rgba(255,255,255,0.06)";
      ctx.beginPath();
      ctx.roundRect(208, 80, ctx.measureText(`@${username}`).width + 24, 32, 8);
      ctx.fill();
      ctx.fillStyle = "#9EA4B0";
      ctx.font = "500 16px 'JetBrains Mono', monospace";
      ctx.fillText(`@${username}`, 220, 101);
    }

    // Top right: real active chain icons + date
    ctx.fillStyle = "#7C828D";
    ctx.font = "500 18px 'JetBrains Mono', monospace";
    ctx.textAlign = "right";
    ctx.fillText(today, 1116, 103);
    ctx.textAlign = "left";

    let chX = 968;
    for (let i = chainImgs.length - 1; i >= 0; i--) {
      const img = chainImgs[i];
      if (!img) continue;
      ctx.fillStyle = "#090B0E";
      ctx.beginPath();
      ctx.arc(chX, 96, 15, 0, Math.PI * 2);
      ctx.fill();
      drawCircularImage(ctx, img, chX, 96, 12.5);
      chX -= 22;
    }

    // Hero Left: Net Worth + Return (ZERO overexplaining eyebrow!)
    ctx.fillStyle = "#F2F2EF";
    ctx.font = "700 78px 'Space Grotesk', sans-serif";
    ctx.fillText(hideBalances ? "••••••" : formatMoney(totalUSD, currency), 82, 224);

    ctx.fillStyle = accent;
    ctx.font = "700 42px 'JetBrains Mono', monospace";
    const pctText = formatPct(pnlPct);
    ctx.fillText(pctText, 82, 286);

    if (!hideBalances) {
      const pctW = ctx.measureText(pctText).width;
      const dText = `${pnlUSD >= 0 ? "+" : ""}${formatMoney(pnlUSD, currency)}`;
      ctx.font = "600 22px 'JetBrains Mono', monospace";
      const dW = ctx.measureText(dText).width;
      ctx.fillStyle = positive ? "rgba(163,247,191,0.14)" : "rgba(255,90,82,0.14)";
      ctx.beginPath();
      ctx.roundRect(82 + pctW + 18, 254, dW + 24, 38, 10);
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.fillText(dText, 82 + pctW + 30, 280);
    }

    // Hero Right: Glowing Equity Curve + Gradient Fill
    const pts = positive
      ? [284, 270, 274, 242, 224, 232, 194, 168]
      : [176, 192, 186, 218, 236, 228, 262, 284];
    const grad = ctx.createLinearGradient(0, 160, 0, 300);
    grad.addColorStop(0, positive ? "rgba(163, 247, 191, 0.28)" : "rgba(255, 90, 82, 0.28)");
    grad.addColorStop(1, "rgba(9, 11, 14, 0)");

    ctx.beginPath();
    pts.forEach((py, idx) => {
      const px = 770 + idx * 48;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.lineTo(770 + (pts.length - 1) * 48, 300);
    ctx.lineTo(770, 300);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    pts.forEach((py, idx) => {
      const px = 770 + idx * 48;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();

    // Allocation Bar + 4 Custom-Icon Breakdown Cards
    if (breakdown) {
      const segs: {
        key: "spot" | "perps" | "defi" | "offchain";
        label: string;
        val: number;
        color: string;
      }[] = [
        { key: "spot", label: "Spot", val: breakdown.walletUSD, color: "#A3F7BF" },
        { key: "perps", label: "Perps", val: breakdown.perpsUSD, color: "#38BDF8" },
        { key: "defi", label: "DeFi", val: breakdown.defiUSD, color: "#A78BFA" },
        { key: "offchain", label: "Metals & Cash", val: breakdown.offchainUSD, color: "#FBBF24" }
      ];
      const sum = Math.max(1, segs.reduce((s, x) => s + Math.max(0, x.val), 0));
      let bx = 82;
      const barW = 1034;
      ctx.fillStyle = "rgba(255,255,255,0.06)";
      ctx.beginPath();
      ctx.roundRect(82, 326, barW, 10, 5);
      ctx.fill();

      segs.forEach((s) => {
        const w = (Math.max(0, s.val) / sum) * barW;
        if (w > 2) {
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.roundRect(bx, 326, Math.max(6, w - 3), 10, 5);
          ctx.fill();
          bx += w;
        }
      });

      let lx = 82;
      segs.forEach((s) => {
        ctx.fillStyle = "rgba(255,255,255,0.025)";
        ctx.strokeStyle = "rgba(255,255,255,0.07)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(lx, 352, 246, 56, 14);
        ctx.fill();
        ctx.stroke();

        drawCategoryGlyph(ctx, s.key, lx + 10, 362);

        ctx.fillStyle = "#7C828D";
        ctx.font = "500 13px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText(s.label, lx + 56, 376);

        ctx.fillStyle = "#F2F2EF";
        ctx.font = "600 17px 'JetBrains Mono', monospace";
        const valText = hideBalances
          ? `${Math.round((s.val / sum) * 100)}%`
          : formatMoney(s.val, currency);
        ctx.fillText(valText, lx + 56, 398);
        lx += 263;
      });
    }

    // Deduplicated Top Holdings Cards with REAL OFFICIAL LOGOS
    let cx = 82;
    top3.forEach((c, idx) => {
      ctx.fillStyle = "rgba(255,255,255,0.035)";
      ctx.strokeStyle = "rgba(255,255,255,0.09)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(cx, 430, 326, 114, 18);
      ctx.fill();
      ctx.stroke();

      const img = coinImgs[idx];
      if (c.kind === "metal") {
        drawBullionCanvasIcon(ctx, cx + 36, 472, c.symbol.toUpperCase() === "XAG");
      } else if (img) {
        drawCircularImage(ctx, img, cx + 36, 472, 18);
      } else {
        ctx.fillStyle = "#1A1E26";
        ctx.beginPath();
        ctx.arc(cx + 36, 472, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#A3F7BF";
        ctx.font = "700 12px 'JetBrains Mono', monospace";
        ctx.textAlign = "center";
        ctx.fillText(c.symbol.slice(0, 3), cx + 36, 476);
        ctx.textAlign = "left";
      }

      ctx.fillStyle = "#F2F2EF";
      ctx.font = "600 22px 'Space Grotesk', sans-serif";
      ctx.fillText(c.symbol, cx + 66, 478);

      ctx.fillStyle = "#7C828D";
      ctx.font = "500 15px 'JetBrains Mono', monospace";
      ctx.textAlign = "right";
      ctx.fillText(`${c.weight_pct.toFixed(0)}%`, cx + 304, 476);
      ctx.textAlign = "left";

      ctx.fillStyle = c.pnl_pct >= 0 ? "#A3F7BF" : "#FF5A52";
      ctx.font = "600 21px 'JetBrains Mono', monospace";
      ctx.fillText(formatPct(c.pnl_pct), cx + 20, 522);

      if (!hideBalances) {
        ctx.fillStyle = "#9EA4B0";
        ctx.font = "500 16px 'JetBrains Mono', monospace";
        ctx.textAlign = "right";
        ctx.fillText(formatMoney(c.value_usd, currency), cx + 304, 522);
        ctx.textAlign = "left";
      }
      cx += 354;
    });

    // Footer
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(82, 574);
    ctx.lineTo(1118, 574);
    ctx.stroke();

    ctx.fillStyle = "#7C828D";
    ctx.font = "500 18px 'JetBrains Mono', monospace";
    ctx.fillText("prism.aethereal.top", 82, 612);
    ctx.fillStyle = "#D6D8DF";
    ctx.font = "600 20px 'Space Grotesk', sans-serif";
    ctx.textAlign = "right";
    ctx.fillText("æthereal", 1118, 612);
    ctx.textAlign = "left";
  }

  const link = document.createElement("a");
  link.download = `prism-portfolio-${theme}-${today}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}
