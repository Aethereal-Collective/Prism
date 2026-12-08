import math
import shutil
import subprocess
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE_WEB = "http://localhost:5173"
OUT_DIR = Path(__file__).resolve().parent.parent / "demo"
RAW_DIR = OUT_DIR / "raw"

CURSOR_INIT_JS = """
(() => {
  if (!document.body) return;
  if (!document.getElementById('prism-cursor-style')) {
    const style = document.createElement('style');
    style.id = 'prism-cursor-style';
    style.textContent = `
      #prism-demo-cursor {
        position: fixed;
        top: 0;
        left: 0;
        width: 36px;
        height: 36px;
        pointer-events: none;
        z-index: 2147483647;
        transform: translate3d(960px, 540px, 0);
        filter: drop-shadow(0 4px 10px rgba(0, 0, 0, 0.8));
        will-change: transform;
      }
      .prism-click-ripple {
        position: fixed;
        width: 20px;
        height: 20px;
        margin-left: -10px;
        margin-top: -10px;
        border-radius: 9999px;
        border: 3px solid #A3F7BF;
        background: rgba(163, 247, 191, 0.30);
        pointer-events: none;
        z-index: 2147483646;
        animation: prismRipple 0.55s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }
      @keyframes prismRipple {
        0% { transform: scale(0.5); opacity: 1; }
        100% { transform: scale(3.6); opacity: 0; }
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  let cursor = document.getElementById('prism-demo-cursor');
  if (!cursor) {
    cursor = document.createElement('div');
    cursor.id = 'prism-demo-cursor';
    cursor.innerHTML = `
      <svg width="34" height="34" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M5 2.5L23.5 14.2L14.8 16.1L10.6 24.5L5 2.5Z" fill="#FFFFFF" stroke="#0B0E11" stroke-width="2.2" stroke-linejoin="round"/>
      </svg>
    `;
    document.body.appendChild(cursor);
  }

  window.__movePrismCursor = (x, y) => {
    const el = document.getElementById('prism-demo-cursor');
    if (el) el.style.transform = `translate3d(${x - 5}px, ${y - 3}px, 0)`;
  };
  window.__ripplePrismCursor = (x, y) => {
    const r = document.createElement('div');
    r.className = 'prism-click-ripple';
    r.style.left = x + 'px';
    r.style.top = y + 'px';
    document.body.appendChild(r);
    setTimeout(() => r.remove(), 600);
  };
})();
"""


class SmoothDirector:
    def __init__(self, page):
        self.page = page
        self.x = 960.0
        self.y = 540.0
        self.t0 = time.time()
        self.marks = []

    def elapsed(self) -> float:
        return time.time() - self.t0

    def wait_until(self, target_sec: float):
        rem = target_sec - self.elapsed()
        if rem > 0.05:
            self.page.wait_for_timeout(int(rem * 1000))

    def mark(self, label: str):
        el = self.elapsed()
        mm = int(el // 60)
        ss = el % 60
        print(f"[{mm:02d}:{ss:04.1f}] {label}", flush=True)
        self.marks.append((el, label))

    def ensure_cursor(self):
        self.page.evaluate(CURSOR_INIT_JS)
        self.page.evaluate(f"window.__movePrismCursor && window.__movePrismCursor({self.x:.1f}, {self.y:.1f})")

    def glide_to(self, tx, ty, duration_ms=650):
        self.ensure_cursor()
        steps = max(16, int(duration_ms / 18))
        sx, sy = self.x, self.y
        for i in range(1, steps + 1):
            t = i / steps
            ease = 4 * t * t * t if t < 0.5 else 1 - math.pow(-2 * t + 2, 3) / 2
            cx = sx + (tx - sx) * ease
            cy = sy + (ty - sy) * ease
            self.page.mouse.move(cx, cy)
            self.page.evaluate(f"window.__movePrismCursor && window.__movePrismCursor({cx:.1f}, {cy:.1f})")
            self.page.wait_for_timeout(int(duration_ms / steps))
        self.x, self.y = tx, ty

    def click_locator(self, locator, glide_ms=650, pause_before=150, pause_after=400):
        locator.scroll_into_view_if_needed()
        box = locator.bounding_box()
        if not box:
            locator.click()
            return
        tx = box["x"] + box["width"] / 2
        ty = box["y"] + box["height"] / 2
        self.glide_to(tx, ty, duration_ms=glide_ms)
        if pause_before:
            self.page.wait_for_timeout(pause_before)
        self.page.evaluate(f"window.__ripplePrismCursor && window.__ripplePrismCursor({tx:.1f}, {ty:.1f})")
        self.page.mouse.click(tx, ty)
        if pause_after:
            self.page.wait_for_timeout(pause_after)

    def type_into(self, locator, text, delay_ms=45):
        self.click_locator(locator, glide_ms=550, pause_before=100, pause_after=100)
        locator.fill("")
        for ch in text:
            self.page.keyboard.type(ch)
            self.page.wait_for_timeout(delay_ms)
        self.page.wait_for_timeout(200)

    def smooth_scroll(self, delta_y, steps=24, step_ms=38):
        self.ensure_cursor()
        per = delta_y / steps
        for _ in range(steps):
            self.page.mouse.wheel(0, per)
            self.page.wait_for_timeout(step_ms)
        self.page.wait_for_timeout(300)


def record():
    if RAW_DIR.exists():
        shutil.rmtree(RAW_DIR)
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(
            viewport={"width": 1920, "height": 1080},
            record_video_dir=str(RAW_DIR),
            record_video_size={"width": 1920, "height": 1080},
        )
        page = context.new_page()
        d = SmoothDirector(page)

        # SCENE 1 (0.0s -> 18.4s): Landing Page & Product Showcase
        video_t0 = time.time()
        page.goto(BASE_WEB, wait_until="networkidle")
        page.wait_for_selector("h1", timeout=15000)
        d.ensure_cursor()
        page.wait_for_timeout(600)
        trim_start = max(0.0, time.time() - video_t0) + 0.15
        d.t0 = time.time()
        d.mark("Scene 1: Landing Page & Product Showcase (audio 0.0s)")
        d.glide_to(960, 410, 800)
        d.wait_until(7.2)
        d.click_locator(page.get_by_role("button", name="Opportunity Finder"), glide_ms=700, pause_after=1500)
        d.wait_until(12.2)
        d.click_locator(page.get_by_role("button", name="Perp Opportunities"), glide_ms=650, pause_after=1400)
        d.click_locator(page.get_by_role("button", name="Asset Dashboard"), glide_ms=650, pause_after=800)

        # SCENE 2 (18.5s -> 30.0s): Authentication (Create Account & Sign In)
        d.wait_until(18.4)
        d.mark("Scene 2: Authentication (audio 18.7s)")
        d.click_locator(page.get_by_role("button", name="Sign in", exact=True).first, glide_ms=650, pause_after=400)
        page.wait_for_selector("text=Sign in to Prism", timeout=8000)
        d.click_locator(page.get_by_role("button", name="Create Account", exact=True), glide_ms=500, pause_after=800)
        d.click_locator(page.get_by_role("button", name="Sign In", exact=True), glide_ms=500, pause_after=300)
        d.type_into(page.get_by_placeholder("you@domain.com"), "reza@prism.markets", delay_ms=35)
        d.type_into(page.get_by_placeholder("Minimum 6 characters"), "prism123", delay_ms=40)
        d.click_locator(page.locator("form button[type='submit']"), glide_ms=500, pause_after=400)
        page.wait_for_selector("text=Total Net Worth", timeout=25000)
        page.locator("text=Syncing Portfolio").wait_for(state="hidden", timeout=35000)
        d.ensure_cursor()

        # SCENE 3 (30.0s -> 67.2s): Multi-Wallet, 7-Chain Scan, All Wallets & Category Filters
        d.wait_until(30.0)
        d.mark("Scene 3: Multi-Wallet & 7-Chain Scan (audio 30.1s)")
        d.wait_until(34.5)
        d.click_locator(page.get_by_role("button", name="+ Add"), glide_ms=600, pause_after=250)
        d.type_into(page.get_by_placeholder("Label (e.g. Main, Perp)"), "Main Perp", delay_ms=45)
        d.click_locator(page.get_by_placeholder("0x... or Solana address"), glide_ms=450, pause_after=100)
        page.get_by_placeholder("0x... or Solana address").fill("0x7b7f72a28fe109fa703eeed7984f2a8a68fedee2")
        d.click_locator(page.get_by_role("button", name="Add Wallet"), glide_ms=500, pause_after=600)
        page.locator("text=Syncing Portfolio").wait_for(state="hidden", timeout=40000)
        d.ensure_cursor()

        d.wait_until(53.5)
        d.click_locator(page.locator("aside button", has_text="All Wallets").first, glide_ms=600, pause_after=600)
        page.locator("text=Syncing Portfolio").wait_for(state="hidden", timeout=35000)
        d.ensure_cursor()

        d.wait_until(58.8)
        d.click_locator(page.locator("aside button", has_text="Main Perp").first, glide_ms=550, pause_after=400)
        page.locator("text=Syncing Portfolio").wait_for(state="hidden", timeout=35000)
        d.ensure_cursor()
        for tab_lbl in ["Perps", "Wallet", "DeFi", "Cash & RWA", "All Assets"]:
            d.click_locator(page.locator("main button", has_text=tab_lbl).first, glide_ms=420, pause_after=500)

        # SCENE 4 (67.2s -> 107.8s): Add Asset (Crypto, RWA, Cash, Metals) & ~162 Currencies
        d.wait_until(69.5)
        d.mark("Scene 4: All-Asset Tracker & Global Currencies (audio 67.3s)")
        d.click_locator(page.get_by_role("button", name="Add Asset").first, glide_ms=650, pause_after=500)
        d.wait_until(73.4)
        d.type_into(page.get_by_placeholder("Search crypto (BTC, ETH, SOL, BNB, XRP, SUI, HYPE...)"), "PENDLE", delay_ms=65)
        d.wait_until(77.7)
        d.click_locator(page.get_by_role("button", name="RWA", exact=True), glide_ms=550, pause_after=1500)
        d.wait_until(85.0)
        d.click_locator(page.get_by_role("button", name="Cash", exact=True), glide_ms=500, pause_after=400)
        d.type_into(page.get_by_placeholder("10,000"), "25000", delay_ms=60)
        d.click_locator(page.get_by_role("button", name="Add to Portfolio"), glide_ms=500, pause_after=500)
        d.wait_until(90.5)
        d.click_locator(page.get_by_role("button", name="Add Asset").first, glide_ms=550, pause_after=400)
        d.click_locator(page.get_by_role("button", name="Metals", exact=True), glide_ms=500, pause_after=400)
        d.type_into(page.get_by_placeholder("10", exact=True), "10", delay_ms=70)
        d.click_locator(page.get_by_role("button", name="Add to Portfolio"), glide_ms=500, pause_after=700)

        d.wait_until(98.5)
        d.click_locator(page.locator("aside button", has_text="USD").first, glide_ms=600, pause_after=400)
        page.wait_for_selector("text=Select Currency", timeout=5000)
        d.type_into(page.get_by_placeholder("Search USD, EUR, GBP, JPY, CHF..."), "EUR", delay_ms=65)
        page.wait_for_timeout(350)
        euro_btn = page.locator("button", has_text="Euro").first
        euro_btn.wait_for(state="visible", timeout=5000)
        d.click_locator(euro_btn, glide_ms=500, pause_after=1200)
        d.click_locator(page.locator("aside button", has_text="EUR").first, glide_ms=550, pause_after=400)
        page.wait_for_selector("text=Select Currency", timeout=5000)
        d.click_locator(page.get_by_role("button", name="USD", exact=True).first, glide_ms=500, pause_after=400)

        # SCENE 5 (107.8s -> 131.3s): AI Advisor
        d.wait_until(107.8)
        d.mark("Scene 5: AI Advisor (audio 107.9s)")
        d.click_locator(page.get_by_role("button", name="AI Advisor", exact=True), glide_ms=650, pause_after=1200)
        page.wait_for_selector("text=Market Regime & Portfolio Alignment", timeout=20000)
        d.wait_until(117.5)
        d.smooth_scroll(540, steps=26, step_ms=40)
        d.wait_until(122.5)
        d.smooth_scroll(620, steps=26, step_ms=40)
        d.wait_until(126.0)
        d.smooth_scroll(720, steps=28, step_ms=40)

        # SCENE 6 (131.3s -> 141.1s): DeFi Risk
        d.wait_until(131.3)
        d.mark("Scene 6: DeFi Risk (audio 131.4s)")
        d.click_locator(page.get_by_role("button", name="DeFi Risk", exact=True), glide_ms=650, pause_after=1200)
        d.smooth_scroll(320, steps=18, step_ms=40)

        # SCENE 7 (141.1s -> 175.8s): Activity, Tax Center & CMC API Proof
        d.wait_until(141.1)
        d.mark("Scene 7: Activity, Tax Center & API Proof (audio 141.1s)")
        d.click_locator(page.get_by_role("button", name="Activity", exact=True), glide_ms=650, pause_after=1000)
        hl_chip = page.locator("main button", has_text="Hyperliquid").first
        if hl_chip.count() > 0 and hl_chip.is_visible():
            d.click_locator(hl_chip, glide_ms=500, pause_after=700)
        all_chains_chip = page.locator("main button", has_text="All Chains").first
        if all_chains_chip.count() > 0 and all_chains_chip.is_visible():
            d.click_locator(all_chains_chip, glide_ms=500, pause_after=600)
        act_search = page.get_by_placeholder("Search token, protocol, tx hash...")
        if act_search.count() > 0 and act_search.is_visible():
            d.type_into(act_search, "USDC", delay_ms=55)
            page.wait_for_timeout(600)
            act_search.fill("")

        d.wait_until(151.7)
        d.click_locator(page.get_by_role("button", name="Tax", exact=True), glide_ms=650, pause_after=800)
        tax_select = page.locator("select").first
        if tax_select.count() > 0 and tax_select.is_visible():
            box = tax_select.bounding_box()
            d.glide_to(box["x"] + 80, box["y"] + 16, 450)
            tax_select.select_option(index=1)
            page.wait_for_timeout(650)
            tax_select.select_option(index=0)
            page.wait_for_timeout(450)
        d.click_locator(page.get_by_role("button", name="LIFO", exact=True), glide_ms=450, pause_after=550)
        d.click_locator(page.get_by_role("button", name="AVG", exact=True), glide_ms=450, pause_after=550)
        d.click_locator(page.get_by_role("button", name="FIFO", exact=True), glide_ms=450, pause_after=550)
        d.smooth_scroll(420, steps=20, step_ms=38)

        d.wait_until(164.7)
        d.click_locator(page.get_by_role("button", name="API Proof"), glide_ms=650, pause_after=1500)
        d.wait_until(174.5)
        d.click_locator(page.get_by_label("Close"), glide_ms=500, pause_after=350)

        # SCENE 8 (175.8s -> 201.0s): Portfolio Flex Card & Sign Out
        d.wait_until(175.8)
        d.mark("Scene 8: Portfolio Flex Card & Sign Out (audio 175.8s)")
        d.click_locator(page.get_by_role("button", name="Share"), glide_ms=650, pause_after=900)
        d.wait_until(179.6)
        d.click_locator(page.get_by_role("button", name="Carbon", exact=True), glide_ms=450, pause_after=650)
        d.click_locator(page.get_by_role("button", name="Receipt", exact=True), glide_ms=450, pause_after=650)
        d.click_locator(page.get_by_role("button", name="Obsidian", exact=True), glide_ms=450, pause_after=550)
        d.wait_until(183.0)
        d.click_locator(page.get_by_role("button", name="Hide $"), glide_ms=450, pause_after=900)
        d.click_locator(page.get_by_role("button", name="Show $"), glide_ms=450, pause_after=900)
        d.wait_until(190.2)
        d.click_locator(page.get_by_label("Close"), glide_ms=450, pause_after=350)

        d.wait_until(191.8)
        d.click_locator(page.locator("aside button[title='Sign out']"), glide_ms=650, pause_after=1200)
        page.wait_for_selector("h1", timeout=10000)
        d.ensure_cursor()
        d.wait_until(201.2)

        d.mark("Recording Complete")
        video_path = page.video.path()
        context.close()
        browser.close()

    # Copy raw webm and master final MP4 with burned-in synced subtitles + mastered ElevenLabs audio (-14 LUFS)
    webm_copy = OUT_DIR / "prism_demo_raw.webm"
    shutil.copy2(video_path, webm_copy)

    sub_style = (
        "FontName=Segoe UI,FontSize=20,PrimaryColour=&H00F2F2EF,"
        "OutlineColour=&H990B0E11,BackColour=&HBB0B0E11,"
        "BorderStyle=3,Outline=7,Shadow=0,MarginV=34,Alignment=2"
    )
    cmd = [
        "ffmpeg",
        "-y",
        "-ss",
        f"{trim_start:.2f}",
        "-i",
        "prism_demo_raw.webm",
        "-i",
        "narasi.mp3",
        "-vf",
        f"subtitles=prism_demo.srt:force_style='{sub_style}'",
        "-af",
        "loudnorm=I=-14:TP=-1.5:LRA=11",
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
    subprocess.run(cmd, cwd=str(OUT_DIR), check=True)
    print(f"\nSAVED_FINAL_MP4: {OUT_DIR / 'prism_demo.mp4'}", flush=True)


if __name__ == "__main__":
    record()
