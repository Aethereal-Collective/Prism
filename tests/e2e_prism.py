import json
import urllib.request
from playwright.sync_api import sync_playwright

BASE_WEB = "http://localhost:5173"
BASE_API = "http://localhost:8080"

results = []

def record(tc_id, name, passed, detail=""):
    status = "PASS" if passed else "FAIL"
    results.append((tc_id, name, status, detail))
    print(f"[{status}] {tc_id}: {name} {('- ' + detail) if detail else ''}")


def run_e2e():
    errors = []

    # TC-E2E-07: Backend Live API Health & AI Advisor
    try:
        with urllib.request.urlopen(f"{BASE_API}/health", timeout=8) as r:
            assert r.status == 200
        with urllib.request.urlopen(
            f"{BASE_API}/api/wallet?address=0x7b7f72a28fe109fa703eeed7984f2a8a68fedee2",
            timeout=25,
        ) as r:
            w = json.loads(r.read().decode())
            assert w.get("total_net_worth_usd", 0) > 0
            assert len(w.get("perp_positions") or []) > 0
        with urllib.request.urlopen(
            f"{BASE_API}/api/ai/analyze?address=0x7b7f72a28fe109fa703eeed7984f2a8a68fedee2",
            timeout=35,
        ) as r:
            ai = json.loads(r.read().decode())
            assert ai.get("health_score", 0) > 0
            assert len(ai.get("perp_advices") or []) > 0
            assert len(ai["perp_advices"][0].get("venue_comparisons") or []) >= 3
        record("TC-E2E-07", "Backend Live API (/health, /api/wallet, /api/ai/analyze)", True, f"score={ai['health_score']}, perps={len(w['perp_positions'])}")
    except Exception as e:
        record("TC-E2E-07", "Backend Live API (/health, /api/wallet, /api/ai/analyze)", False, str(e))

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(viewport={"width": 1360, "height": 860})
        page.on("pageerror", lambda err: errors.append(f"PAGEERROR: {err}"))
        page.on(
            "console",
            lambda msg: errors.append(f"CONSOLE_ERR: {msg.text}")
            if msg.type == "error"
            else None,
        )

        # TC-E2E-01: Landing Page, Tabs, Carousel, FAQ, Aethereal Footer
        try:
            page.goto(BASE_WEB, wait_until="networkidle")
            assert page.locator("img[src='/screenshots/portfolio.png']").first.is_visible()
            page.get_by_role("button", name="Opportunity Finder").click()
            page.wait_for_timeout(300)
            assert page.locator("img[src='/screenshots/yield.png']").is_visible()
            page.get_by_role("button", name="Perp Opportunities").click()
            page.wait_for_timeout(300)
            assert page.locator("img[src='/screenshots/perp.png']").is_visible()
            page.get_by_role("button", name="Next slide").click()
            page.wait_for_timeout(300)
            assert page.get_by_text("© 2026 Aethereal. All rights reserved.").is_visible()
            record("TC-E2E-01", "Landing Page Mockups, 4-Tab Showcase, Carousel & Aethereal Footer", True)
        except Exception as e:
            record("TC-E2E-01", "Landing Page Mockups, 4-Tab Showcase, Carousel & Aethereal Footer", False, str(e))

        # TC-E2E-02: Auth Page Flows (Sign In, Create Account, Forgot Password)
        try:
            page.get_by_role("button", name="Sign in", exact=True).click()
            page.wait_for_selector("text=Sign in to Prism", timeout=8000)
            page.get_by_role("button", name="Create Account", exact=True).click()
            assert page.get_by_text("prism.aethereal.top/u/").is_visible()
            page.get_by_role("button", name="Sign In", exact=True).click()
            page.get_by_role("button", name="Forgot password?").click()
            assert page.get_by_text("Reset your password").is_visible()
            page.get_by_role("button", name="Back to Prism").click()
            record("TC-E2E-02", "Auth Page (Sign In, Create Account, Forgot Password)", True)
        except Exception as e:
            record("TC-E2E-02", "Auth Page (Sign In, Create Account, Forgot Password)", False, str(e))

        # TC-E2E-03: Live Workspace & 4 Core Sidebar Tabs
        try:
            page.get_by_role("button", name="Open Live Workspace", exact=True).first.click()
            page.wait_for_selector("text=Total Net Worth", timeout=20000)
            for tab in ["AI Advisor", "DeFi Risk", "Activity", "Portfolio"]:
                page.get_by_role("button", name=tab, exact=True).click()
                page.wait_for_timeout(350)
            # Ensure removed tabs are gone
            assert page.get_by_role("button", name="Whales", exact=True).count() == 0
            assert page.get_by_role("button", name="Explore", exact=True).count() == 0
            assert page.get_by_role("button", name="Alerts", exact=True).count() == 0
            record("TC-E2E-03", "Dashboard 4 Core Tabs & Removed Tabs Verification", True)
        except Exception as e:
            record("TC-E2E-03", "Dashboard 4 Core Tabs & Removed Tabs Verification", False, str(e))

        # TC-E2E-04: Add Labeled Wallet + Instant Switch + All Wallets Bundle
        try:
            page.get_by_role("button", name="+ Add").click()
            page.get_by_placeholder("Label (e.g. Main, Perp)").fill("HL Trader")
            page.get_by_placeholder("0x... or Solana address").fill("invalid_addr")
            page.get_by_role("button", name="Add Wallet").click()
            assert page.get_by_text("Invalid EVM or Solana address").is_visible()

            page.get_by_placeholder("0x... or Solana address").fill(
                "0x7b7f72a28fe109fa703eeed7984f2a8a68fedee2"
            )
            page.get_by_role("button", name="Add Wallet").click()
            page.wait_for_timeout(1200)
            assert page.get_by_text("HL Trader").first.is_visible()
            record("TC-E2E-04", "Add Labeled Wallet, Validation & Switch", True)
        except Exception as e:
            record("TC-E2E-04", "Add Labeled Wallet, Validation & Switch", False, str(e))

        # TC-E2E-05: Conditional DeFi Risk Simulation
        try:
            page.get_by_role("button", name="DeFi Risk", exact=True).click()
            page.get_by_text("No active DeFi positions detected on this wallet.").first.wait_for(state="visible", timeout=15000)
            has_stress = page.get_by_text("Collateral Price Drop Stress Test").count()
            assert has_stress == 0
            record("TC-E2E-05", "Conditional DeFi Risk Simulation Guard", True)
        except Exception as e:
            record("TC-E2E-05", "Conditional DeFi Risk Simulation Guard", False, str(e))

        # TC-E2E-06: PnL Share Modal (Obsidian, Carbon, Receipt + Hide $)
        try:
            page.get_by_role("button", name="Share").click()
            page.wait_for_selector("text=PnL Card", timeout=5000)
            page.get_by_role("button", name="Carbon", exact=True).click()
            page.get_by_role("button", name="Receipt", exact=True).click()
            assert page.get_by_text("PRISM RECEIPT").is_visible()
            page.get_by_role("button", name="Obsidian", exact=True).click()
            page.get_by_role("button", name="Hide $").click()
            assert page.get_by_text("••••••").is_visible()
            page.get_by_label("Close").click()
            record("TC-E2E-06", "PnL Card Themes (Obsidian, Carbon, Receipt) & Hide $", True)
        except Exception as e:
            record("TC-E2E-06", "PnL Card Themes (Obsidian, Carbon, Receipt) & Hide $", False, str(e))

        browser.close()

    if errors:
        record("TC-E2E-08", "Zero Browser Console/Page Errors", False, "; ".join(errors[:3]))
    else:
        record("TC-E2E-08", "Zero Browser Console/Page Errors", True)

    failed = [r for r in results if r[2] == "FAIL"]
    print(f"\nE2E_SUMMARY: {len(results)-len(failed)}/{len(results)} PASSED")
    assert len(failed) == 0, f"Failed cases: {failed}"


if __name__ == "__main__":
    run_e2e()
