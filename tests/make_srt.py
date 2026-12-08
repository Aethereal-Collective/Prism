import json
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent / "demo"
data = json.loads((BASE / "narasi_timestamps.json").read_text(encoding="utf-8"))

FIXES = [
    ("Ethereum Collective", "Aethereal Collective"),
    ("A-Thrill Collective", "Aethereal Collective"),
    ("OpenAI Advisor", "open AI Advisor"),
    ("a count and ready", "accountant-ready"),
    ("high dollar", "Hide Dollar"),
    ("hyper-liquid", "Hyperliquid"),
    ("Hyper Liquid", "Hyperliquid"),
    ("polymarket", "Polymarket"),
    ("TetherGold", "Tether Gold"),
    ("PaxGold", "PAX Gold"),
    ("RWA's", "RWAs"),
    ("CRISP", "crisp"),
    ("SHA256", "SHA-256"),
    ("Strictly scope to", "Strictly scoped to"),
    ("DeFi risk", "DeFi Risk"),
    ("tax center", "Tax Center"),
    ("API proof", "API Proof"),
    ("portfolio flex card", "Portfolio Flex Card"),
    ("obsidian, carbon, and receipt", "Obsidian, Carbon, and Receipt"),
    ("In activity", "In Activity"),
    ("all wallets", "All Wallets"),
    ("all assets", "All Assets"),
]


def fmt(sec: float) -> str:
    sec = max(0.0, float(sec))
    hh = int(sec // 3600)
    mm = int((sec % 3600) // 60)
    ss = int(sec % 60)
    ms = int(round((sec - int(sec)) * 1000))
    if ms >= 1000:
        ss += 1
        ms -= 1000
    return f"{hh:02d}:{mm:02d}:{ss:02d},{ms:03d}"


lines = []
for i, seg in enumerate(data["segments"], 1):
    txt = seg["text"]
    for old, new in FIXES:
        txt = txt.replace(old, new)
    lines.append(f"{i}\n{fmt(seg['start'])} --> {fmt(seg['end'])}\n{txt}\n")

out = BASE / "prism_demo.srt"
out.write_text("\n".join(lines), encoding="utf-8")
print(f"WROTE {len(lines)} SRT cues to {out}", flush=True)
