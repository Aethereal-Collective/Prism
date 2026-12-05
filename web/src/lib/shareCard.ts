import { type CurrencyCode, formatMoney, formatPct } from "@/lib/utils";

export type CardTheme = "obsidian" | "carbon" | "receipt";

export function downloadPortfolioCard(
  totalUSD: number,
  pnlUSD: number,
  pnlPct: number,
  topCoins: { symbol: string; pnl_pct: number }[],
  hideBalances: boolean,
  currency: CurrencyCode,
  theme: CardTheme = "obsidian"
) {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 675;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const positive = pnlPct >= 0;
  const accent = positive ? "#A3F7BF" : "#FF5A52";

  if (theme === "receipt") {
    ctx.fillStyle = "#F4F4F0";
    ctx.fillRect(0, 0, 1200, 675);

    ctx.strokeStyle = "rgba(11,14,17,0.18)";
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(88, 154);
    ctx.lineTo(1112, 154);
    ctx.moveTo(88, 496);
    ctx.lineTo(1112, 496);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "#0B0E11";
    ctx.font = "700 32px 'Space Grotesk', sans-serif";
    ctx.fillText("PRISM PORTFOLIO RECEIPT", 88, 108);
    ctx.fillStyle = "rgba(11,14,17,0.55)";
    ctx.font = "500 20px 'JetBrains Mono', monospace";
    ctx.fillText(new Date().toISOString().slice(0, 10), 960, 108);

    let y = 218;
    topCoins.slice(0, 4).forEach((c) => {
      ctx.fillStyle = "#0B0E11";
      ctx.font = "600 26px 'JetBrains Mono', monospace";
      ctx.fillText(c.symbol, 88, y);
      ctx.fillStyle = c.pnl_pct >= 0 ? "#0B7A4B" : "#C93B35";
      ctx.textAlign = "right";
      ctx.fillText(formatPct(c.pnl_pct), 1112, y);
      ctx.textAlign = "left";
      y += 66;
    });

    ctx.fillStyle = "#0B0E11";
    ctx.font = "700 28px 'JetBrains Mono', monospace";
    ctx.fillText("NET RETURN", 88, 562);
    ctx.fillStyle = positive ? "#0B7A4B" : "#C93B35";
    ctx.font = "700 52px 'JetBrains Mono', monospace";
    ctx.textAlign = "right";
    ctx.fillText(formatPct(pnlPct), 1112, 568);
    ctx.textAlign = "left";

    ctx.fillStyle = "rgba(11,14,17,0.5)";
    ctx.font = "500 18px 'JetBrains Mono', monospace";
    ctx.fillText("prism.aethereal.top  ·  æthereal", 88, 628);
  } else {
    // Obsidian or Carbon dark flagship PnL card
    ctx.fillStyle = theme === "obsidian" ? "#090B0E" : "#0E1015";
    ctx.fillRect(0, 0, 1200, 675);

    if (theme === "obsidian") {
      const glow = ctx.createRadialGradient(980, 90, 20, 980, 90, 560);
      glow.addColorStop(0, positive ? "rgba(163, 247, 191, 0.24)" : "rgba(255, 90, 82, 0.24)");
      glow.addColorStop(1, "rgba(9, 11, 14, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, 1200, 675);
    }

    // Subtle geometric Prism watermark on right
    ctx.save();
    ctx.globalAlpha = 0.06;
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(860, 440);
    ctx.lineTo(970, 200);
    ctx.lineTo(1040, 200);
    ctx.lineTo(930, 440);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#F2F2EF";
    ctx.beginPath();
    ctx.moveTo(950, 475);
    ctx.lineTo(1060, 235);
    ctx.lineTo(1130, 235);
    ctx.lineTo(1020, 475);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Outer frame
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(36, 36, 1128, 603, 28);
    ctx.stroke();

    // Top brand row
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(82, 112);
    ctx.lineTo(96, 84);
    ctx.lineTo(105, 84);
    ctx.lineTo(91, 112);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#F2F2EF";
    ctx.beginPath();
    ctx.moveTo(93, 117);
    ctx.lineTo(107, 89);
    ctx.lineTo(116, 89);
    ctx.lineTo(102, 117);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#F2F2EF";
    ctx.font = "600 24px 'Space Grotesk', sans-serif";
    ctx.fillText("Prism", 132, 108);

    ctx.fillStyle = "#7C828D";
    ctx.font = "500 18px 'JetBrains Mono', monospace";
    ctx.textAlign = "right";
    ctx.fillText(new Date().toISOString().slice(0, 10), 1116, 106);
    ctx.textAlign = "left";

    // Big PnL Hero
    ctx.fillStyle = "#8A909E";
    ctx.font = "500 20px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText("Portfolio Return", 82, 188);

    ctx.fillStyle = accent;
    ctx.font = "700 96px 'JetBrains Mono', monospace";
    ctx.fillText(formatPct(pnlPct), 82, 294);

    ctx.fillStyle = "#F2F2EF";
    ctx.font = "500 28px 'JetBrains Mono', monospace";
    const subline = hideBalances
      ? "Balances Masked"
      : `${formatMoney(totalUSD, currency)}   ${pnlUSD >= 0 ? "+" : ""}${formatMoney(pnlUSD, currency)}`;
    ctx.fillText(subline, 82, 352);

    // Top coin chips
    let x = 82;
    topCoins.slice(0, 4).forEach((c) => {
      ctx.fillStyle = "rgba(255,255,255,0.04)";
      ctx.strokeStyle = "rgba(255,255,255,0.09)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(x, 412, 240, 114, 18);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#F2F2EF";
      ctx.font = "600 22px 'Space Grotesk', sans-serif";
      ctx.fillText(c.symbol, x + 22, 456);

      ctx.fillStyle = c.pnl_pct >= 0 ? "#A3F7BF" : "#FF5A52";
      ctx.font = "600 24px 'JetBrains Mono', monospace";
      ctx.fillText(formatPct(c.pnl_pct), x + 22, 496);
      x += 264;
    });

    // Bottom footer
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.beginPath();
    ctx.moveTo(82, 562);
    ctx.lineTo(1116, 562);
    ctx.stroke();

    ctx.fillStyle = "#8A909E";
    ctx.font = "500 18px 'JetBrains Mono', monospace";
    ctx.fillText("prism.aethereal.top", 82, 602);
    ctx.textAlign = "right";
    ctx.fillStyle = "#F2F2EF";
    ctx.font = "600 20px 'Space Grotesk', sans-serif";
    ctx.fillText("æthereal", 1116, 602);
    ctx.textAlign = "left";
  }

  const link = document.createElement("a");
  link.download = `prism-pnl-${theme}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}
