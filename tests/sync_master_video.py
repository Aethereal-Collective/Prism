import subprocess
from pathlib import Path

OUT_DIR = Path(__file__).resolve().parent.parent / "demo"

# Exact trim offset: prism_demo_raw.webm is 250.64s, recording elapsed was 244.3s -> initial load = 6.34s
OFFSET = 6.34

# (raw_start, raw_end, target_start, target_end) for all 8 scenes
SCENES = [
    (0.0,   20.5,   0.0,   18.7),   # Scene 1: Landing Page & Product Showcase
    (20.5,  46.6,   18.7,  30.1),   # Scene 2: Authentication (Create Account & Sign In)
    (46.6,  80.7,   30.1,  67.3),   # Scene 3: Multi-Wallet, 7-Chain Scan, All Wallets & Filters
    (80.7,  159.9,  67.3,  107.9),  # Scene 4: All-Asset Tracker (4 Tabs) & ~162 Currencies
    (159.9, 170.3,  107.9, 131.4),  # Scene 5: AI Advisor (Regime, Dilution, Gold Parity, 10-Venue Perps)
    (170.3, 175.4,  131.4, 141.1),  # Scene 6: DeFi Risk & Wallet Security Audit
    (175.4, 205.0,  141.1, 175.8),  # Scene 7: Activity, Tax Center & Verifiable CMC API Proof
    (205.0, 244.3,  175.8, 200.25), # Scene 8: Portfolio Flex Card & Sign Out
]

parts = []
labels = []
for idx, (rs, re, ts, te) in enumerate(SCENES):
    raw_dur = re - rs
    tgt_dur = te - ts
    factor = tgt_dur / raw_dur
    s_abs = OFFSET + rs
    e_abs = OFFSET + re
    parts.append(
        f"[0:v]trim=start={s_abs:.3f}:end={e_abs:.3f},setpts=(PTS-STARTPTS)*{factor:.6f},fps=30[v{idx}]"
    )
    labels.append(f"[v{idx}]")

sub_style = (
    "FontName=Segoe UI,FontSize=21,Bold=1,PrimaryColour=&H00F2F2EF,"
    "OutlineColour=&HAA0B0E11,BackColour=&HCC0B0E11,"
    "BorderStyle=3,Outline=7,Shadow=0,MarginV=34,Alignment=2"
)

filter_complex = (
    ";".join(parts)
    + f";{''.join(labels)}concat=n={len(SCENES)}:v=1:a=0,subtitles=prism_demo.srt:force_style='{sub_style}'[vout]"
    + ";[1:a]loudnorm=I=-14:TP=-1.5:LRA=11[aout]"
)

cmd = [
    "ffmpeg",
    "-y",
    "-i",
    "prism_demo_raw.webm",
    "-i",
    "narasi.mp3",
    "-filter_complex",
    filter_complex,
    "-map",
    "[vout]",
    "-map",
    "[aout]",
    "-c:v",
    "libx264",
    "-preset",
    "medium",
    "-crf",
    "18",
    "-pix_fmt",
    "yuv420p",
    "-r",
    "30",
    "-c:a",
    "aac",
    "-b:a",
    "192k",
    "-ar",
    "48000",
    "-ac",
    "2",
    "-shortest",
    "-movflags",
    "+faststart",
    "prism_demo.mp4",
]

print("Running 8-scene exact audio-sync master render...", flush=True)
subprocess.run(cmd, cwd=str(OUT_DIR), check=True)
print(f"DONE: {OUT_DIR / 'prism_demo.mp4'}", flush=True)
