const API_BASE = "http://localhost:8080";
const TICKERS = ["$BTC", "$ETH", "$SOL", "$XRP", "$DOGE", "$ONDO", "$AAVE", "$PEPE", "$GMX", "$HYPE"];

let cachedCoins = null;

async function getCoins() {
  if (cachedCoins) return cachedCoins;
  try {
    const res = await fetch(`${API_BASE}/api/markets`);
    const data = await res.json();
    cachedCoins = data.coins || [];
    return cachedCoins;
  } catch {
    return [];
  }
}

function attachTickerChips() {
  const articles = document.querySelectorAll("article[data-testid='tweet']");
  articles.forEach(async (article) => {
    if (article.dataset.prismScanned) return;
    article.dataset.prismScanned = "1";
    const text = article.innerText || "";
    const matched = TICKERS.find((t) => text.toUpperCase().includes(t));
    if (!matched) return;

    const sym = matched.slice(1);
    const coins = await getCoins();
    const coin = coins.find((c) => c.symbol === sym);
    if (!coin) return;

    const chip = document.createElement("a");
    chip.href = "http://localhost:5173";
    chip.target = "_blank";
    const sign = coin.percent_change_24h >= 0 ? "+" : "";
    chip.textContent = `${sym} $${Number(coin.price).toLocaleString()} (${sign}${Number(coin.percent_change_24h).toFixed(2)}%)`;
    chip.style.cssText =
      "display:inline-block;margin-top:6px;padding:3px 8px;border-radius:6px;background:#15181F;border:1px solid rgba(163,247,191,0.28);color:#A3F7BF;font-size:11px;font-family:ui-monospace,monospace;text-decoration:none;";
    const textNode = article.querySelector("[data-testid='tweetText']");
    if (textNode && textNode.parentElement) {
      textNode.parentElement.appendChild(chip);
    }
  });
}

setInterval(attachTickerChips, 2500);
