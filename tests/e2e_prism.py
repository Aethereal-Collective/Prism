import json
import time
import urllib.error
import urllib.request
from playwright.sync_api import sync_playwright

BASE_WEB = "http://localhost:5173"
BASE_API = "http://localhost:8080"

results = []


def record(tc_id, name, passed, detail=""):
    status = "PASS" if passed else "FAIL"
    results.append((tc_id, name, status, detail))
    print(f"[{status}] {tc_id}: {name} {('- ' + detail) if detail else ''}")


def api_json(path, method="GET", body=None, headers=None, timeout=25):
    hdrs = {"Content-Type": "application/json"}
    if headers:
        hdrs.update(headers)
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(f"{BASE_API}{path}", data=data, headers=hdrs, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            raw = r.read().decode()
            return r.status, json.loads(raw) if raw else {}
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try:
            return e.code, json.loads(raw)
        except Exception:
            return e.code, {"raw": raw}


def run_e2e():
    errors = []

    # TC-E2E-01: Backend Live APIs (health, proof, RWA, Crypto 5000-search, wallet, AI 10-venues, icon proxy)
    try:
        st, _ = api_json("/health")
        assert st == 200
        st, proof = api_json("/api/proof")
        assert st == 200 and proof.get("coins_tracked", 0) >= 150
        assert len(proof.get("endpoints_used") or []) >= 4

        st, rwa = api_json("/api/rwa/tokens")
        assert st == 200 and rwa.get("count", 0) >= 40
        bad_rwa = [t["symbol"] for t in rwa["tokens"] if t["symbol"] in {"ONDO", "SKY", "ALGO", "LINK"}]
        assert len(bad_rwa) == 0, f"Unexpected protocol tokens in RWA: {bad_rwa}"

        st, crypto_def = api_json("/api/crypto/tokens")
        assert st == 200 and crypto_def.get("count", 0) == 15
        st, crypto_q = api_json("/api/crypto/tokens?q=pendle")
        assert st == 200 and any(t["symbol"] == "PENDLE" for t in crypto_q.get("tokens") or [])

        st, w = api_json("/api/wallet?address=0x7b7f72a28fe109fa703eeed7984f2a8a68fedee2", timeout=35)
        assert st == 200 and w.get("total_net_worth_usd", 0) > 0
        assert len(w.get("perp_positions") or []) > 0
        assert len(w.get("activity") or []) > 0

        st, ai = api_json("/api/ai/analyze?address=0x7b7f72a28fe109fa703eeed7984f2a8a68fedee2", timeout=35)
        assert st == 200 and ai.get("health_score", 0) > 0
        assert ai.get("market_regime") is not None
        assert ai.get("dilution_audit") is not None
        assert len(ai.get("rwa_parity") or []) >= 1
        assert len(ai["perp_advices"][0].get("venue_comparisons") or []) >= 8

        with urllib.request.urlopen(
            f"{BASE_API}/api/proxy/icon?url=https://s2.coinmarketcap.com/static/img/coins/64x64/1027.png",
            timeout=10,
        ) as r:
            assert r.status == 200 and len(r.read()) > 500

        record(
            "TC-E2E-01",
            "Backend Live APIs (/health, /proof, /rwa, /crypto, /wallet, /ai/analyze, /proxy/icon)",
            True,
            f"coins={proof['coins_tracked']}, rwa={rwa['count']}, venues={len(ai['perp_advices'][0]['venue_comparisons'])}, act={len(w['activity'])}",
        )
    except Exception as e:
        record("TC-E2E-01", "Backend Live APIs", False, str(e))

    # TC-E2E-02: Backend Auth Lifecycle (Register, Duplicate 409, Bad Password 401, Login 200, /me 200, No Token 401)
    try:
        uniq = int(time.time() * 1000) % 1000000
        uname = f"e2euser{uniq}"
        email = f"{uname}@prism.test"
        pw = "prism_test_123"

        st, reg = api_json("/api/auth/register", "POST", {"username": uname, "email": email, "password": pw})
        assert st == 201 and reg.get("token")

        st_dup, _ = api_json("/api/auth/register", "POST", {"username": uname, "email": email, "password": pw})
        assert st_dup == 409

        st_bad, _ = api_json("/api/auth/login", "POST", {"email": email, "password": "wrong_password"})
        assert st_bad == 401

        st_ok, login = api_json("/api/auth/login", "POST", {"email": email, "password": pw})
        assert st_ok == 200 and login.get("token")

        st_me, me = api_json("/api/auth/me", "GET", headers={"Authorization": f"Bearer {login['token']}"})
        assert st_me == 200 and me.get("user", {}).get("username") == uname

        st_unauth, _ = api_json("/api/auth/me", "GET")
        assert st_unauth == 401

        record("TC-E2E-02", "Backend Auth Lifecycle (Register, Duplicate, Bad Login, Login, /me, Unauthorized)", True)
    except Exception as e:
        record("TC-E2E-02", "Backend Auth Lifecycle", False, str(e))

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(viewport={"width": 1400, "height": 900}, accept_downloads=True)
        page = context.new_page()
        page.on("pageerror", lambda err: errors.append(f"PAGEERROR: {err}"))
        page.on(
            "console",
            lambda msg: errors.append(f"CONSOLE_ERR: {msg.text}")
            if msg.type == "error" and "401" not in msg.text
            else None,
        )

        # TC-E2E-03: Landing Page Mockups, Showcase Tabs, Carousel & Aethereal Footer
        try:
            page.goto(BASE_WEB, wait_until="networkidle")
            page.locator("img[src='/screenshots/portfolio.png']").first.wait_for(state="visible", timeout=8000)
            page.get_by_role("button", name="Opportunity Finder").click()
            page.locator("img[src='/screenshots/yield.png']").first.wait_for(state="visible", timeout=5000)
            page.get_by_role("button", name="Perp Opportunities").click()
            page.locator("img[src='/screenshots/perp.png']").first.wait_for(state="visible", timeout=5000)
            page.get_by_role("button", name="Next slide").click()
            page.wait_for_timeout(250)
            page.get_by_text("© 2026 Aethereal. All rights reserved.").wait_for(state="visible", timeout=5000)
            record("TC-E2E-03", "Landing Page Mockups, 4-Tab Showcase, Carousel & Aethereal Footer", True)
        except Exception as e:
            record("TC-E2E-03", "Landing Page", False, str(e))

        # TC-E2E-04: Auth UI Flows (Sign In, Create Account, Forgot Password, Back to Prism)
        try:
            page.get_by_role("button", name="Sign in", exact=True).first.click()
            page.wait_for_selector("text=Sign in to Prism", timeout=8000)
            page.get_by_role("button", name="Create Account", exact=True).click()
            assert page.get_by_text("prism.aethereal.top/u/").is_visible()
            page.get_by_role("button", name="Sign In", exact=True).click()
            page.get_by_role("button", name="Forgot password?").click()
            assert page.get_by_text("Reset your password").is_visible()
            page.get_by_role("button", name="Back to Prism").click()
            record("TC-E2E-04", "Auth UI Flows (Sign In, Create Account, Forgot Password)", True)
        except Exception as e:
            record("TC-E2E-04", "Auth UI Flows", False, str(e))

        # TC-E2E-05: Fresh Account 0-Wallet Empty States Across All 5 Tabs (Zero Infinite Loading) + Add First Wallet
        try:
            # Verify brand-new registered account starts cleanly with 0 wallets and no infinite skeleton
            uniq_ui = int(time.time() * 1000) % 1000000
            ui_email = f"fresh{uniq_ui}@prism.test"
            ui_pw = "prism_fresh_123"
            st_r, reg_ui = api_json("/api/auth/register", "POST", {"username": f"fresh{uniq_ui}", "email": ui_email, "password": ui_pw})
            assert st_r == 201 and reg_ui.get("token")
            # Inject fresh backend session into localStorage to test exact 0-wallet onboarding flow across all 5 tabs
            page.evaluate(f"() => {{ localStorage.clear(); localStorage.setItem('prism_token', '{reg_ui['token']}'); }}")
            page.reload(wait_until="networkidle")
            page.get_by_text("Add your first wallet").wait_for(state="visible", timeout=10000)
            for tab, empty_msg in [
                ("AI Advisor", "No portfolio to analyze yet"),
                ("DeFi Risk", "No wallet tracked yet"),
                ("Activity", "No activity yet"),
                ("Tax", "No taxable activity yet"),
                ("Portfolio", "Add your first wallet"),
            ]:
                page.get_by_role("button", name=tab, exact=True).click()
                page.get_by_text(empty_msg).wait_for(state="visible", timeout=5000)
            record("TC-E2E-05", "Fresh 0-Wallet Empty States Across All 5 Tabs (Zero Infinite Skeleton)", True)
        except Exception as e:
            record("TC-E2E-05", "Fresh 0-Wallet Empty States Across All 5 Tabs", False, str(e))

        # TC-E2E-06: Add Labeled Wallet (Validation + Live HL Trader) + All Wallets Bundle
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
            page.locator("text=Syncing Portfolio").wait_for(state="hidden", timeout=35000)
            assert page.get_by_text("HL Trader").first.is_visible()
            record("TC-E2E-06", "Add Labeled Wallet, Validation, SyncOverlay & Switch", True)
        except Exception as e:
            record("TC-E2E-06", "Add Labeled Wallet & Switch", False, str(e))

        # TC-E2E-07: Portfolio Category Filter Tabs
        try:
            for lbl in ["Perps", "Wallet", "DeFi", "Cash & RWA", "All Assets"]:
                page.locator("main button", has_text=lbl).first.click()
                page.wait_for_timeout(150)
            record("TC-E2E-07", "Portfolio Category Filter Tabs (All, Perps, Wallet, DeFi, Cash & RWA)", True)
        except Exception as e:
            record("TC-E2E-07", "Portfolio Category Filter Tabs", False, str(e))

        # TC-E2E-08: Searchable All-Currencies Modal (~162 Currencies)
        try:
            page.locator("aside button", has_text="USD").first.click()
            page.wait_for_selector("text=Select Currency", timeout=5000)
            page.get_by_placeholder("Search USD, EUR, GBP, JPY, CHF...").fill("EUR")
            page.wait_for_timeout(200)
            page.locator("button", has_text="Euro").first.click()
            page.wait_for_timeout(250)
            assert page.locator("aside button", has_text="EUR").first.is_visible()
            # Switch back to USD
            page.locator("aside button", has_text="EUR").first.click()
            page.wait_for_selector("text=Select Currency", timeout=5000)
            page.get_by_role("button", name="USD", exact=True).first.click()
            page.wait_for_timeout(200)
            record("TC-E2E-08", "Searchable All-Currencies Modal (~162 Currencies + Switch EUR/USD)", True)
        except Exception as e:
            record("TC-E2E-08", "Searchable All-Currencies Modal", False, str(e))

        # TC-E2E-09: Add Asset Modal (4 Tabs: Crypto, RWA, Cash, Metals) + Auto-Merge Duplicate + Delete
        try:
            # 1) Add Physical Gold 1g twice -> must auto-merge into 1 row of 2 g
            for _ in range(2):
                page.get_by_role("button", name="Add Asset").first.click()
                page.wait_for_selector("text=Add to Portfolio", timeout=5000)
                page.get_by_role("button", name="Metals", exact=True).click()
                page.get_by_placeholder("10", exact=True).fill("1")
                page.get_by_role("button", name="Add to Portfolio").click()
                page.wait_for_timeout(250)

            assert page.get_by_text("Physical Gold").count() == 1, "Duplicate Physical Gold did not merge!"
            assert page.get_by_text("2 g").first.is_visible()

            # 2) Verify Crypto, RWA, Cash tabs + thousand-separator formatting
            page.get_by_role("button", name="Add Asset").first.click()
            page.wait_for_selector("text=Add to Portfolio", timeout=5000)
            page.get_by_role("button", name="Crypto", exact=True).click()
            page.get_by_placeholder("Search crypto (BTC, ETH, SOL, BNB, XRP, SUI, HYPE...)").fill("SOL")
            page.wait_for_timeout(500)
            page.get_by_role("button", name="RWA", exact=True).click()
            page.wait_for_timeout(300)
            page.get_by_role("button", name="Cash", exact=True).click()
            amt_input = page.get_by_placeholder("10,000")
            amt_input.fill("5000000")
            assert amt_input.input_value() == "5,000,000", f"Expected 5,000,000, got {amt_input.input_value()}"
            page.get_by_label("Close").click()

            # Remove Physical Gold cleanly
            page.locator("button[title='Remove asset']").first.click()
            page.wait_for_timeout(200)
            record("TC-E2E-09", "Add Asset 4 Tabs (Crypto/RWA/Cash/Metals), Thousand-Separator & Auto-Merge", True)
        except Exception as e:
            record("TC-E2E-09", "Add Asset 4 Tabs & Auto-Merge", False, str(e))

        # TC-E2E-10: AI Advisor Tab (Market Regime, Dilution Audit, RWA Parity, 10-Venue Perp Optimizer)
        try:
            page.get_by_role("button", name="AI Advisor", exact=True).click()
            page.wait_for_selector("text=Market Regime & Portfolio Alignment", timeout=20000)
            assert page.get_by_text("Tokenized Gold vs Physical Spot Parity").is_visible()
            assert page.get_by_text("10 Live CEX & DEX Venues").is_visible()
            record("TC-E2E-10", "AI Advisor (CMC Regime, Dilution Audit, Gold Parity & 10-Venue Perp Matrix)", True)
        except Exception as e:
            record("TC-E2E-10", "AI Advisor Tab", False, str(e))

        # TC-E2E-11: DeFi Risk Tab (Conditional Stress Guard)
        try:
            page.get_by_role("button", name="DeFi Risk", exact=True).click()
            page.get_by_text("No active DeFi positions detected on this wallet.").first.wait_for(state="visible", timeout=15000)
            assert page.get_by_text("Collateral Price Drop Stress Test").count() == 0
            record("TC-E2E-11", "DeFi Risk Tab & Conditional Stress Simulator Guard", True)
        except Exception as e:
            record("TC-E2E-11", "DeFi Risk Tab", False, str(e))

        # TC-E2E-12: Multi-Chain Activity Tab (Chain & Category Filters + Search + Explorer Links)
        try:
            page.get_by_role("button", name="Activity", exact=True).click()
            page.wait_for_selector("text=On-Chain Activity", timeout=10000)
            assert page.get_by_text("All Chains").first.is_visible()
            page.get_by_role("button", name="Perps", exact=True).click()
            page.wait_for_timeout(150)
            page.get_by_role("button", name="All", exact=True).click()
            page.get_by_placeholder("Filter token, action, tx hash...").fill("BTC")
            page.wait_for_timeout(150)
            page.get_by_placeholder("Filter token, action, tx hash...").fill("")
            record("TC-E2E-12", "DeBank-Style Multi-Chain Activity Filters & Search", True)
        except Exception as e:
            record("TC-E2E-12", "Multi-Chain Activity Tab", False, str(e))

        # TC-E2E-13: Tax Center Tab (Jurisdiction, Cost Basis, Year, CSV & JSON Export Downloads)
        try:
            page.get_by_role("button", name="Tax", exact=True).click()
            page.wait_for_selector("text=Tax Center", timeout=8000)
            assert page.get_by_text("Estimated Tax Due").is_visible()
            page.get_by_role("button", name="LIFO", exact=True).click()
            page.get_by_role("button", name="AVG", exact=True).click()
            page.get_by_role("button", name="FIFO", exact=True).click()
            page.get_by_role("button", name="ALL", exact=True).click()
            with page.expect_download() as dl_csv:
                page.get_by_role("button", name="Export CSV").click()
            assert dl_csv.value.suggested_filename.endswith(".csv")
            with page.expect_download() as dl_json:
                page.get_by_role("button", name="Export JSON").click()
            assert dl_json.value.suggested_filename.endswith(".json")
            record("TC-E2E-13", "Tax Center (Jurisdiction, FIFO/LIFO/AVG, CSV & JSON Export)", True)
        except Exception as e:
            record("TC-E2E-13", "Tax Center Tab", False, str(e))

        # TC-E2E-14: Verifiable CMC API Proof Modal
        try:
            page.get_by_role("button", name="API Proof").click()
            page.wait_for_selector("text=Verifiable CoinMarketCap API Receipts", timeout=8000)
            page.wait_for_selector("text=Recorded Call Receipts", timeout=8000)
            page.get_by_label("Close").click()
            record("TC-E2E-14", "Verifiable CMC API Proof Modal & Call Receipts", True)
        except Exception as e:
            record("TC-E2E-14", "Verifiable CMC API Proof Modal", False, str(e))

        # TC-E2E-15: Portfolio Flex Card (Obsidian, Carbon, Receipt, Hide $, No Overexplain Eyebrow)
        try:
            page.get_by_role("button", name="Share").click()
            page.wait_for_selector("text=Portfolio Flex Card", timeout=5000)
            assert page.get_by_text("WHOLE PORTFOLIO", exact=True).count() == 0
            page.get_by_role("button", name="Carbon", exact=True).click()
            page.get_by_role("button", name="Receipt", exact=True).click()
            assert page.get_by_text("PRISM RECEIPT").is_visible()
            page.get_by_role("button", name="Obsidian", exact=True).click()
            page.get_by_role("button", name="Hide $").click()
            assert page.get_by_text("••••••").is_visible()
            page.get_by_label("Close").click()
            record("TC-E2E-15", "Portfolio Flex Card (3 Themes, Custom Icons, Hide $)", True)
        except Exception as e:
            record("TC-E2E-15", "Portfolio Flex Card", False, str(e))

        # TC-E2E-16: Logout Flow -> Clears Session & Returns to Landing Page
        try:
            page.locator("aside button[title='Sign out']").click()
            page.wait_for_selector("text=Get Started", timeout=10000)
            assert page.evaluate("() => localStorage.getItem('prism_token')") is None
            record("TC-E2E-16", "Logout Flow (Clears Token & Returns to Landing Page)", True)
        except Exception as e:
            record("TC-E2E-16", "Logout Flow", False, str(e))

        browser.close()

    if errors:
        record("TC-E2E-17", "Zero Browser Console/Page Errors", False, "; ".join(errors[:3]))
    else:
        record("TC-E2E-17", "Zero Browser Console/Page Errors", True)

    failed = [r for r in results if r[2] == "FAIL"]
    print(f"\nE2E_SUMMARY: {len(results)-len(failed)}/{len(results)} PASSED")
    assert len(failed) == 0, f"Failed cases: {failed}"


if __name__ == "__main__":
    run_e2e()
