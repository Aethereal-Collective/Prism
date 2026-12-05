const API_BASE = "http://localhost:8080";
const RATES = {
  USD: { sym: "$", rate: 1 },
  EUR: { sym: "€", rate: 0.95 },
  GBP: { sym: "£", rate: 0.79 },
  JPY: { sym: "¥", rate: 150.2 },
  SGD: { sym: "S$", rate: 1.34 },
  IDR: { sym: "Rp ", rate: 15900 }
};

let currentCurrency = "USD";
let currentData = null;

function fmt(usd) {
  const cfg = RATES[currentCurrency] || RATES.USD;
  const v = (Number(usd) || 0) * cfg.rate;
  if (currentCurrency === "IDR" || currentCurrency === "JPY") {
    return `${cfg.sym}${Math.round(v).toLocaleString("en-US")}`;
  }
  return `${cfg.sym}${v.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

function render(data) {
  const el = document.getElementById("content");
  if (!data) {
    el.innerHTML = `<div class="sub" style="padding:18px 0;text-align:center">Unable to reach local server.</div>`;
    return;
  }

  const hf = Number(data.overall_health_factor || 99);
  const hfBadge =
    hf >= 99
      ? `<span class="hf hf-ok">HF Safe</span>`
      : `<span class="hf ${hf < 1.25 ? "hf-bad" : "hf-ok"}">HF ${hf.toFixed(2)}</span>`;

  const defiRows = (data.defi_positions || [])
    .slice(0, 3)
    .map(
      (d) => `
      <div class="row">
        <div>
          <div>${d.protocol} <span class="sub">${d.chain}</span></div>
          ${(d.risk_flags || []).map((f) => `<div class="risk-pill">${f}</div>`).join("")}
        </div>
        <div class="val">
          <div>${fmt(d.supplied_usd)}</div>
          ${d.borrowed_usd > 0 ? `<div class="sub" style="color:#ff5a52">-${fmt(d.borrowed_usd)}</div>` : ""}
        </div>
      </div>`
    )
    .join("");

  const perpRows = (data.perp_positions || [])
    .slice(0, 2)
    .map(
      (p) => `
      <div class="row">
        <div>
          <div>${p.market} <span class="sub">${p.side} ${p.leverage}x</span></div>
          <div class="sub">${p.protocol} · Liq ${fmt(p.liquidation_price)}</div>
        </div>
        <div class="val" style="color:${p.unrealized_pnl_usd >= 0 ? "#a3f7bf" : "#ff5a52"}">
          ${p.unrealized_pnl_usd >= 0 ? "+" : ""}${fmt(p.unrealized_pnl_usd)}
        </div>
      </div>`
    )
    .join("");

  const predRows = (data.prediction_positions || [])
    .slice(0, 2)
    .map(
      (pr) => `
      <div class="row">
        <div style="max-width:210px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">
          <div>${pr.market}</div>
          <div class="sub">${pr.outcome} · ${pr.current_price.toFixed(1)}c</div>
        </div>
        <div class="val">${fmt(pr.value_usd)}</div>
      </div>`
    )
    .join("");

  el.innerHTML = `
    <div class="summary">
      <div>
        <div class="sub">Net Worth (${currentCurrency})</div>
        <div class="networth">${fmt(data.total_net_worth_usd)}</div>
      </div>
      ${hfBadge}
    </div>
    ${defiRows ? `<div class="sec-title">DeFi Positions</div>${defiRows}` : ""}
    ${perpRows ? `<div class="sec-title">Perp DEX Futures</div>${perpRows}` : ""}
    ${predRows ? `<div class="sec-title">Prediction Markets</div>${predRows}` : ""}
  `;
}

async function scan(addr) {
  const url = addr ? `${API_BASE}/api/wallet?address=${encodeURIComponent(addr)}` : `${API_BASE}/api/wallet`;
  try {
    const res = await fetch(url);
    currentData = await res.json();
    document.getElementById("addrInput").value = currentData.address || addr || "";
    render(currentData);
  } catch {
    render(null);
  }
}

document.getElementById("currency").addEventListener("change", (e) => {
  currentCurrency = e.target.value;
  if (typeof chrome !== "undefined" && chrome.storage) {
    chrome.storage.local.set({ prism_currency: currentCurrency });
  }
  render(currentData);
});

document.getElementById("scanBtn").addEventListener("click", () => {
  const addr = document.getElementById("addrInput").value.trim();
  if (typeof chrome !== "undefined" && chrome.storage && addr) {
    chrome.storage.local.set({ prism_wallet: addr });
  }
  scan(addr);
});

document.getElementById("addrInput").addEventListener("paste", (e) => {
  const pasted = (e.clipboardData || window.clipboardData).getData("text").trim();
  if (/^0x[a-fA-F0-9]{40}$/.test(pasted) || /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(pasted)) {
    setTimeout(() => {
      if (typeof chrome !== "undefined" && chrome.storage) {
        chrome.storage.local.set({ prism_wallet: pasted });
      }
      scan(pasted);
    }, 50);
  }
});

if (typeof chrome !== "undefined" && chrome.storage) {
  chrome.storage.local.get(["prism_wallet", "prism_currency"], (items) => {
    if (items.prism_currency) {
      currentCurrency = items.prism_currency;
      document.getElementById("currency").value = currentCurrency;
    }
    scan(items.prism_wallet || "");
  });
} else {
  scan("");
}
