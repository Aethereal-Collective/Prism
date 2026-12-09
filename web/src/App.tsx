import { useEffect, useRef, useState } from "react";
import { Skeleton } from "skullet/react";
import {
  Check,
  ChevronDown,
  History,
  Layers,
  LayoutDashboard,
  Link2,
  LogOut,
  Plus,
  ReceiptText,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wallet
} from "lucide-react";
import type { AIAdvisorReport, CoinMarket, Holding, WalletScanResult } from "./types";
import {
  CURRENCIES,
  TROY_OZ_TO_GRAMS,
  type CurrencyCode,
  type ManualAsset,
  evaluateManualAssetUSD,
  formatMoney,
  formatPct,
  loadCMCCryptoTokens,
  loadCMCRWATokens,
  loadLiveFXRates,
  loadMetalSpotPrices
} from "./lib/utils";
import { isSupabaseConfigured, supabase, type SavedWalletRow } from "./lib/supabase";
import { CoinDrawer } from "./components/CoinDrawer";
import { ChainIcon, CoinIcon, ProtocolIcon } from "./components/Sparkline";
import { ShareModal } from "./components/ShareModal";
import type { FlexHolding } from "./lib/shareCard";
import { CurrencyModal } from "./components/CurrencyModal";
import { AddAssetModal, ManualAssetAvatar } from "./components/AddAssetModal";
import { SyncOverlay } from "./components/SyncOverlay";
import { ActivityFeed } from "./components/ActivityFeed";
import { CMCProofModal } from "./components/CMCProofModal";
import { TaxCenter } from "./components/TaxCenter";
import { LandingPage } from "./components/LandingPage";
import { AuthPage } from "./components/AuthPage";
import { PublicProfile } from "./components/PublicProfile";
import { MiniAreaSpark, ProgressRing } from "./components/DashboardWidgets";
import { AIAdvisorPanel } from "./components/AIAdvisorPanel";

type NavSection = "overview" | "advisor" | "risk" | "activity" | "tax";

interface UserInfo {
  id: string;
  username: string;
  email: string;
  plan: string;
}

export function App() {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem("prism_token"));
  const [user, setUser] = useState<UserInfo | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [authScreen, setAuthScreen] = useState<"login" | "register" | null>(null);
  const [publicUser, setPublicUser] = useState<string | null>(() => {
    const m = window.location.pathname.match(/^\/u\/([a-zA-Z0-9_-]+)/);
    return m ? m[1] : null;
  });

  const [section, setSection] = useState<NavSection>("overview");
  const [portfolioTab, setPortfolioTab] = useState<"all" | "perps" | "tokens" | "defi" | "offchain">("all");
  const [currency, setCurrency] = useState<CurrencyCode>(
    () => localStorage.getItem("prism_currency") || "USD"
  );
  const [currencyModalOpen, setCurrencyModalOpen] = useState(false);
  const [addAssetOpen, setAddAssetOpen] = useState(false);
  const [proofOpen, setProofOpen] = useState(false);
  function mergeManualAssets(list: ManualAsset[]): ManualAsset[] {
    const map = new Map<string, ManualAsset>();
    for (const item of list) {
      const key = `${item.category}:${item.symbol.toUpperCase()}`;
      const existing = map.get(key);
      if (!existing) {
        map.set(key, { ...item });
      } else {
        let addedAmt = item.amount;
        if (item.category === "metal" && existing.unit !== item.unit) {
          // Convert incoming unit to existing item's unit
          if (existing.unit === "g" && item.unit === "oz") {
            addedAmt = item.amount * TROY_OZ_TO_GRAMS;
          } else if (existing.unit === "oz" && item.unit === "g") {
            addedAmt = item.amount / TROY_OZ_TO_GRAMS;
          }
        }
        map.set(key, {
          ...existing,
          amount: Math.round((existing.amount + addedAmt) * 1e6) / 1e6,
          logoUrl: existing.logoUrl || item.logoUrl,
          coinId: existing.coinId || item.coinId,
          customPriceUSD: item.customPriceUSD ?? existing.customPriceUSD
        });
      }
    }
    return Array.from(map.values());
  }

  const [manualAssets, setManualAssets] = useState<ManualAsset[]>(() => {
    try {
      const raw = localStorage.getItem("prism_manual_assets");
      if (raw) {
        const merged = mergeManualAssets(JSON.parse(raw));
        localStorage.setItem("prism_manual_assets", JSON.stringify(merged));
        return merged;
      }
    } catch {}
    return [];
  });
  const [, setFxTick] = useState(0);

  useEffect(() => {
    Promise.all([
      loadLiveFXRates(),
      loadMetalSpotPrices(),
      loadCMCRWATokens(),
      loadCMCCryptoTokens()
    ]).then(() => setFxTick((n) => n + 1));
  }, []);

  function handleAddManualAsset(asset: ManualAsset) {
    setManualAssets((prev) => {
      const next = mergeManualAssets([...prev, asset]);
      localStorage.setItem("prism_manual_assets", JSON.stringify(next));
      return next;
    });
  }

  function handleRemoveManualAsset(id: string) {
    setManualAssets((prev) => {
      const next = prev.filter((a) => a.id !== id);
      localStorage.setItem("prism_manual_assets", JSON.stringify(next));
      return next;
    });
  }
  const [walletInput, setWalletInput] = useState(
    () => localStorage.getItem("prism_active_wallet") || ""
  );
  const [scanning, setScanning] = useState(false);
  const [syncLabel, setSyncLabel] = useState("Syncing wallet...");
  const [walletData, setWalletData] = useState<WalletScanResult | null>(null);

  useEffect(() => {
    document.body.style.overflow = scanning ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [scanning]);
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [totalUSD, setTotalUSD] = useState(0);
  const [totalPnLUSD, setTotalPnLUSD] = useState(0);
  const [totalPnLPct, setTotalPnLPct] = useState(0);
  const [selected, setSelected] = useState<CoinMarket | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [crashDrop, setCrashDrop] = useState(25);
  const [savedWallets, setSavedWallets] = useState<SavedWalletRow[]>(() => {
    try {
      const raw = localStorage.getItem("prism_saved_wallets_v2");
      if (raw) return JSON.parse(raw);
    } catch {}
    return [];
  });
  const [saveLabelInput, setSaveLabelInput] = useState("");
  const [saveAddrInput, setSaveAddrInput] = useState("");
  const [saveAddrErr, setSaveAddrErr] = useState("");
  const [showSaveWalletForm, setShowSaveWalletForm] = useState(false);
  const [riskAlertArmed, setRiskAlertArmed] = useState(false);
  const [bundleMode, setBundleMode] = useState(false);
  const [aiReport, setAiReport] = useState<AIAdvisorReport | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const walletCacheRef = useRef<Record<string, WalletScanResult>>({});
  const aiCacheRef = useRef<Record<string, AIAdvisorReport>>({});
  const scanAbortRef = useRef<AbortController | null>(null);
  const lastLoadedTokenRef = useRef<string | null>(null);
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [newRecoveryPw, setNewRecoveryPw] = useState("");
  const [recoveryMsg, setRecoveryMsg] = useState("");
  const [recoverySaving, setRecoverySaving] = useState(false);

  async function runAIAnalysis(targetWallet?: WalletScanResult, force = false) {
    const w = targetWallet || walletData;
    if (!w) return;
    const manualPayload = manualAssets.map((a) => ({
      category: a.category,
      symbol: a.symbol,
      label: a.label,
      amount: a.amount,
      unit: a.unit,
      value_usd: evaluateManualAssetUSD(a)
    }));
    const key = `${w.address.toLowerCase()}_${manualPayload.length}_${Math.round(
      manualPayload.reduce((s, m) => s + m.value_usd, 0)
    )}`;
    if (!force && aiCacheRef.current[key]) {
      setAiReport(aiCacheRef.current[key]);
      return;
    }
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wallet: w, manual_assets: manualPayload })
      });
      if (res.ok) {
        const rep: AIAdvisorReport = await res.json();
        aiCacheRef.current[key] = rep;
        setAiReport(rep);
      }
    } finally {
      setAiLoading(false);
    }
  }

  useEffect(() => {
    if (walletData) {
      runAIAnalysis(walletData);
    }
  }, [walletData, manualAssets]);

  async function scanBundle(force = false) {
    if (!token || savedWallets.length === 0) return;
    const bundleKey = "__bundle__" + savedWallets.map((w) => w.address.toLowerCase()).sort().join(",");
    setBundleMode(true);
    if (!force && walletCacheRef.current[bundleKey]) {
      setWalletData(walletCacheRef.current[bundleKey]);
      return;
    }
    scanAbortRef.current?.abort();
    const ctrl = new AbortController();
    scanAbortRef.current = ctrl;
    setSyncLabel(`All Wallets (${savedWallets.length})`);
    setScanning(true);
    try {
      const res = await fetch("/api/wallet/bundle", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ addresses: savedWallets.map((w) => w.address) }),
        signal: ctrl.signal
      });
      if (res.ok) {
        const data: WalletScanResult = await res.json();
        walletCacheRef.current[bundleKey] = data;
        setWalletData(data);
      }
    } catch (err: any) {
      if (err?.name === "AbortError") return;
    } finally {
      if (scanAbortRef.current === ctrl) setScanning(false);
    }
  }

  async function scanWallet(address: string, activeToken: string, force = false) {
    const key = address.trim().toLowerCase();
    setBundleMode(false);
    if (key) {
      setWalletInput(address.trim());
      localStorage.setItem("prism_active_wallet", address.trim());
    }
    if (!force && key && walletCacheRef.current[key]) {
      setWalletData(walletCacheRef.current[key]);
      setScanning(false);
      return;
    }
    scanAbortRef.current?.abort();
    const ctrl = new AbortController();
    scanAbortRef.current = ctrl;
    const matched = savedWallets.find((w) => w.address.toLowerCase() === key);
    const shortAddr = address.trim()
      ? `${address.trim().slice(0, 6)}..${address.trim().slice(-4)}`
      : "Default Wallet";
    setSyncLabel(matched ? `${matched.label} (${shortAddr})` : shortAddr);
    setScanning(true);
    try {
      const url = address
        ? `/api/wallet?address=${encodeURIComponent(address)}`
        : "/api/wallet";
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${activeToken}` },
        signal: ctrl.signal
      });
      if (res.ok) {
        const data: WalletScanResult = await res.json();
        if (data.address) {
          walletCacheRef.current[data.address.toLowerCase()] = data;
          setWalletInput(data.address);
          localStorage.setItem("prism_active_wallet", data.address);
        }
        setWalletData(data);
      }
    } catch (err: any) {
      if (err?.name === "AbortError") return;
    } finally {
      if (scanAbortRef.current === ctrl) setScanning(false);
    }
  }

  async function loadWorkspace(activeToken: string) {
    try {
      const headers = { Authorization: `Bearer ${activeToken}` };
      try {
        const pRes = await fetch("/api/portfolio", { headers });
        if (pRes.ok) {
          const pData = await pRes.json();
          setHoldings(pData.holdings || []);
          setTotalUSD(pData.total_usd || 0);
          setTotalPnLUSD(pData.total_pnl_usd || 0);
          setTotalPnLPct(pData.total_pnl_pct || 0);
        }
      } catch {}

      let loadedWallets: SavedWalletRow[] = [];
      if (isSupabaseConfigured && supabase) {
        const { data: rows } = await supabase
          .from("saved_wallets")
          .select("*")
          .order("created_at", { ascending: false });
        loadedWallets = (rows || []).map((r: any) => ({
          id: r.id,
          user_id: r.user_id,
          label: r.label || "Wallet",
          address: r.address,
          chain_type: r.chain_type === "SOL" ? "SOL" : "EVM"
        }));
        setSavedWallets(loadedWallets);
        localStorage.setItem("prism_saved_wallets_v2", JSON.stringify(loadedWallets));
      } else {
        try {
          const wRes = await fetch("/api/wallets", { headers: { Authorization: `Bearer ${activeToken}` } });
          if (wRes.ok) {
            const wData = await wRes.json();
            loadedWallets = Array.isArray(wData.wallets) ? wData.wallets : [];
            setSavedWallets(loadedWallets);
            localStorage.setItem("prism_saved_wallets_v2", JSON.stringify(loadedWallets));
          }
        } catch {}
      }
      const saved = localStorage.getItem("prism_active_wallet") || "";
      const validSaved = loadedWallets.some((w) => w.address.toLowerCase() === saved.toLowerCase())
        ? saved
        : loadedWallets[0]?.address || "";
      if (validSaved) {
        await scanWallet(validSaved, activeToken);
      } else {
        localStorage.removeItem("prism_active_wallet");
        setWalletInput("");
        setWalletData(null);
        setScanning(false);
      }
    } catch {
      setScanning(false);
    }
  }

  useEffect(() => {
    document.title = "Prism";
    if (isSupabaseConfigured && supabase) {
      const applySession = (
        session: { access_token: string; user: { id: string; email?: string; user_metadata?: Record<string, any> } } | null,
        isSignOut = false
      ) => {
        if (session?.user) {
          const u = session.user;
          const uname =
            (u.user_metadata?.username as string | undefined) ||
            (u.email || "user").split("@")[0];
          const tok = session.access_token;
          localStorage.setItem("prism_token", tok);
          setToken(tok);
          setUser({ id: u.id, username: uname, email: u.email || "", plan: "free" });
          setAuthChecked(true);
          if (lastLoadedTokenRef.current !== tok) {
            lastLoadedTokenRef.current = tok;
            loadWorkspace(tok);
          }
        } else {
          if (isSignOut) {
            lastLoadedTokenRef.current = null;
            localStorage.removeItem("prism_token");
            setToken(null);
            setUser(null);
          }
          setAuthChecked(true);
        }
      };

      supabase.auth.getSession().then(({ data }) => applySession(data.session, false));
      const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
        if (event === "PASSWORD_RECOVERY") {
          setRecoveryMode(true);
        }
        applySession(session, event === "SIGNED_OUT");
      });
      return () => sub.subscription.unsubscribe();
    }
    if (!token) {
      setAuthChecked(true);
      return;
    }
    fetch("/api/auth/me", { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((data) => {
        setUser(data.user);
        setAuthChecked(true);
        loadWorkspace(token);
      })
      .catch(() => {
        localStorage.removeItem("prism_token");
        setToken(null);
        setUser(null);
        setAuthChecked(true);
      });
  }, []);

  function handleAuthenticated(newToken: string, newUser: UserInfo) {
    localStorage.setItem("prism_token", newToken);
    setToken(newToken);
    setUser(newUser);
    loadWorkspace(newToken);
  }

  async function handleLogout() {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    }
    localStorage.removeItem("prism_token");
    localStorage.removeItem("prism_saved_wallets_v2");
    localStorage.removeItem("prism_active_wallet");
    localStorage.removeItem("prism_manual_assets");
    walletCacheRef.current = {};
    aiCacheRef.current = {};
    setSavedWallets([]);
    setWalletData(null);
    setWalletInput("");
    setManualAssets([]);
    setAiReport(null);
    setToken(null);
    setUser(null);
  }

  const isValidAddress = (v: string) =>
    /^0x[a-fA-F0-9]{40}$/.test(v) || /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(v);

  async function saveNamedWallet(address: string, customLabel?: string) {
    const trimmed = address.trim();
    if (!isValidAddress(trimmed)) return;
    const chainType: "EVM" | "SOL" = trimmed.startsWith("0x") ? "EVM" : "SOL";
    const label = (customLabel || "").trim() || `${chainType} Wallet`;

    setSavedWallets((prev) => {
      const existing = prev.find((w) => w.address.toLowerCase() === trimmed.toLowerCase());
      const next = existing
        ? prev.map((w) => (w.address.toLowerCase() === trimmed.toLowerCase() ? { ...w, label } : w))
        : [{ label, address: trimmed, chain_type: chainType }, ...prev].slice(0, 15);
      localStorage.setItem("prism_saved_wallets_v2", JSON.stringify(next));
      return next;
    });

    const isSupaUser = Boolean(isSupabaseConfigured && supabase && user && /^[0-9a-f-]{36}$/i.test(user.id));
    if (isSupaUser && supabase && user) {
      await supabase.from("saved_wallets").upsert(
        { user_id: user.id, label, address: trimmed, chain_type: chainType },
        { onConflict: "user_id,address" }
      );
    } else if (token) {
      await fetch("/api/wallets", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ label, address: trimmed, chain_type: chainType })
      });
    }
  }

  async function removeSavedWallet(address: string) {
    const remaining = savedWallets.filter((w) => w.address.toLowerCase() !== address.toLowerCase());
    setSavedWallets(remaining);
    localStorage.setItem("prism_saved_wallets_v2", JSON.stringify(remaining));

    const isSupaUser = Boolean(isSupabaseConfigured && supabase && user && /^[0-9a-f-]{36}$/i.test(user.id));
    if (isSupaUser && supabase && user) {
      await supabase.from("saved_wallets").delete().eq("user_id", user.id).eq("address", address);
    } else if (token) {
      await fetch(`/api/wallets?address=${encodeURIComponent(address)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` }
      });
    }

    const activeAddr = (walletInput || walletData?.address || "").toLowerCase();
    if (activeAddr === address.toLowerCase() || remaining.length === 0) {
      if (remaining.length > 0 && token) {
        await scanWallet(remaining[0].address, token);
      } else {
        localStorage.removeItem("prism_active_wallet");
        setWalletInput("");
        setWalletData(null);
        setAiReport(null);
        setBundleMode(false);
        setScanning(false);
      }
    }
  }

  async function handleWalletChange(val: string) {
    const trimmed = val.trim();
    setWalletInput(trimmed);
    if (!isValidAddress(trimmed) || !token) return;
    localStorage.setItem("prism_active_wallet", trimmed);
    // Fire background active-wallet persistence without blocking switch
    fetch("/api/wallet/save", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ address: trimmed })
    }).catch(() => {});
    await scanWallet(trimmed, token);
  }

  async function handleAddHolding(symbol: string, amount: number, buyPrice: number) {
    if (!token) return;
    await fetch("/api/portfolio", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ symbol, amount, buy_price: buyPrice })
    });
    await loadWorkspace(token);
  }

  async function handleCreateAlert(symbol: string, targetPrice: number) {
    if (!token) return;
    await fetch("/api/alerts", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        symbol,
        condition: "ABOVE",
        target_price: targetPrice,
        channel: "Telegram"
      })
    });
    await loadWorkspace(token);
  }

  if (publicUser) {
    return (
      <PublicProfile
        username={publicUser}
        onBack={() => {
          window.history.pushState({}, "", "/");
          setPublicUser(null);
        }}
      />
    );
  }

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#0E1013] p-6 sm:p-10 text-[#F2F2EF]">
        <Skeleton loading={true} id="auth-boot" label="Loading Prism">
          <div className="mx-auto max-w-5xl space-y-6">
            <div className="h-10 w-48 rounded-xl bg-[#15181F]" />
            <div className="h-24 w-full rounded-2xl bg-[#15181F]" />
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="h-28 rounded-2xl bg-[#15181F]" />
              <div className="h-28 rounded-2xl bg-[#15181F]" />
              <div className="h-28 rounded-2xl bg-[#15181F]" />
            </div>
          </div>
        </Skeleton>
      </div>
    );
  }

  if (!user || !token) {
    if (authScreen) {
      return (
        <AuthPage
          initialMode={authScreen}
          onBack={() => setAuthScreen(null)}
          onAuthenticated={(tok, usr) => {
            setAuthScreen(null);
            handleAuthenticated(tok, usr);
          }}
        />
      );
    }
    return <LandingPage onOpenAuth={(m) => setAuthScreen(m)} />;
  }

  const navItems: { id: NavSection; label: string; icon: typeof LayoutDashboard }[] = [
    { id: "overview", label: "Portfolio", icon: LayoutDashboard },
    { id: "advisor", label: "AI Advisor", icon: Sparkles },
    { id: "risk", label: "DeFi Risk", icon: ShieldAlert },
    { id: "activity", label: "Activity", icon: History },
    { id: "tax", label: "Tax", icon: ReceiptText }
  ];

  const offchainUSD = manualAssets.reduce((sum, a) => sum + evaluateManualAssetUSD(a), 0);
  const netWorth = (walletData?.total_net_worth_usd ?? totalUSD) + offchainUSD;
  const hf = walletData?.overall_health_factor ?? 99;

  // Compute live PnL & top holdings for PnL Share Card from actual active portfolio
  const spotDeltaUSD = (walletData?.tokens || []).reduce(
    (sum, t) => sum + t.value_usd * ((t.change_24h || 0) / 100),
    0
  );
  const perpPnlUSD = (walletData?.perp_positions || []).reduce(
    (sum, p) => sum + (p.unrealized_pnl_usd || 0),
    0
  );
  const perpMarginUSD = (walletData?.perp_positions || []).reduce(
    (sum, p) => sum + (p.margin_usd || 0),
    0
  );
  const predPnlUSD = (walletData?.prediction_positions || []).reduce(
    (sum, pr) => sum + (pr.pnl_usd || 0),
    0
  );
  const livePnLUSD = walletData ? spotDeltaUSD + perpPnlUSD + predPnlUSD : totalPnLUSD;
  const activeCapitalBase =
    perpMarginUSD + (walletData?.wallet_usd || 0) + (walletData?.defi_net_usd || 0) + offchainUSD;
  const livePnLPct = (() => {
    if (!walletData) return totalPnLPct;
    if (netWorth > 0) {
      const pctOnNetWorth = (livePnLUSD / Math.max(1, netWorth - livePnLUSD)) * 100;
      // When large idle cross-margin dilutes percentage below 0.05%, show ROE on active deployed capital
      if (Math.abs(pctOnNetWorth) < 0.05 && activeCapitalBase > 0 && Math.abs(livePnLUSD) > 0.01) {
        return (livePnLUSD / activeCapitalBase) * 100;
      }
      return pctOnNetWorth;
    }
    return aiReport?.total_24h_delta_pct ?? 0;
  })();

  const shareHoldings: FlexHolding[] = (() => {
    const agg = new Map<string, FlexHolding>();
    const pushItem = (item: Omit<FlexHolding, "weight_pct">) => {
      if (item.value_usd <= 0) return;
      const key = `${item.kind}:${item.symbol.toUpperCase()}`;
      const existing = agg.get(key);
      if (!existing) {
        agg.set(key, { ...item, weight_pct: 0 });
      } else {
        const nextVal = existing.value_usd + item.value_usd;
        const nextPnl = existing.pnl_usd + item.pnl_usd;
        const weightedPct =
          nextVal > 0
            ? (existing.pnl_pct * existing.value_usd + item.pnl_pct * item.value_usd) / nextVal
            : existing.pnl_pct;
        agg.set(key, {
          ...existing,
          amount: existing.amount + item.amount,
          value_usd: nextVal,
          pnl_usd: nextPnl,
          pnl_pct: weightedPct,
          coin_id: existing.coin_id || item.coin_id,
          logo_url: existing.logo_url || item.logo_url
        });
      }
    };

    if (walletData) {
      for (const p of walletData.perp_positions || []) {
        pushItem({
          id: `perp_${p.market}`,
          symbol: p.market,
          name: `${p.side} ${p.leverage}x · ${p.protocol}`,
          amount: p.leverage,
          value_usd: p.size_usd,
          pnl_usd: p.unrealized_pnl_usd,
          pnl_pct: p.margin_usd > 0 ? (p.unrealized_pnl_usd / p.margin_usd) * 100 : 0,
          kind: "perp"
        });
      }
      for (const t of walletData.tokens || []) {
        pushItem({
          id: `spot_${t.symbol}`,
          symbol: t.symbol,
          name: t.name,
          amount: t.balance,
          value_usd: t.value_usd,
          pnl_usd: t.value_usd * ((t.change_24h || 0) / 100),
          pnl_pct: t.change_24h || 0,
          kind: "spot",
          coin_id: t.coin_id
        });
      }
      for (const a of manualAssets) {
        const v = evaluateManualAssetUSD(a);
        pushItem({
          id: a.id,
          symbol: a.symbol,
          name: a.label,
          amount: a.amount,
          value_usd: v,
          pnl_usd: 0,
          pnl_pct: 0,
          kind: a.category === "crypto" ? "spot" : a.category,
          coin_id: a.coinId,
          logo_url: a.logoUrl
        });
      }
    } else {
      for (const h of holdings) {
        pushItem({
          id: h.id,
          symbol: h.symbol,
          name: h.name,
          amount: h.amount,
          value_usd: h.value_usd,
          pnl_usd: h.pnl_usd,
          pnl_pct: h.pnl_pct,
          kind: "spot"
        });
      }
    }

    const list = Array.from(agg.values()).sort((a, b) => b.value_usd - a.value_usd);
    const totalSum = Math.max(1, list.reduce((s, x) => s + x.value_usd, 0));
    return list.map((x) => ({ ...x, weight_pct: (x.value_usd / totalSum) * 100 }));
  })();

  const activeChainNames = Array.from(
    new Set([
      ...(walletData?.chains || []).filter((c) => c.total_usd > 0).map((c) => c.chain),
      ...(walletData?.perp_positions || []).map((p) => p.chain)
    ])
  );

  return (
    <div className="flex min-h-screen bg-[#0E1013] text-[#F2F2EF]">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col justify-between overflow-y-auto border-r border-white/[0.08] bg-[#12151B] p-5 md:flex">
        <div className="space-y-7">
          <div className="flex items-center gap-2.5 px-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-[#15181F]">
              <svg viewBox="0 0 256 256" className="h-4 w-4" fill="none">
                <polygon points="44,186 114,48 158,48 88,186" fill="#A3F7BF" />
                <polygon points="98,208 168,70 212,70 142,208" fill="#F2F2EF" />
              </svg>
            </div>
            <span className="font-display text-base font-semibold tracking-tight">Prism</span>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setSection(item.id)}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? "border border-white/10 bg-[#1A1E26] text-[#F2F2EF]"
                      : "text-[#828894] hover:bg-white/[0.04] hover:text-[#F2F2EF]"
                  }`}
                >
                  <Icon className={`h-4 w-4 ${active ? "text-[#A3F7BF]" : ""}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="space-y-2 border-t border-white/[0.08] pt-5">
              <div className="flex items-center justify-between px-2">
                <span className="text-[11px] font-medium tracking-wider text-[#7C828D]">
                  WALLETS ({savedWallets.length})
                </span>
                <button
                  onClick={() => {
                    setShowSaveWalletForm((v) => !v);
                    setSaveAddrErr("");
                  }}
                  className="text-[11px] font-medium text-[#A3F7BF] hover:underline cursor-pointer"
                >
                  {showSaveWalletForm ? "Close" : "+ Add"}
                </button>
              </div>
              {showSaveWalletForm && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const addr = saveAddrInput.trim();
                    if (!isValidAddress(addr)) {
                      setSaveAddrErr("Invalid EVM or Solana address");
                      return;
                    }
                    setSaveAddrErr("");
                    await saveNamedWallet(addr, saveLabelInput);
                    setSaveLabelInput("");
                    setSaveAddrInput("");
                    setShowSaveWalletForm(false);
                    if (token) {
                      localStorage.setItem("prism_active_wallet", addr);
                      setWalletInput(addr);
                      await scanWallet(addr, token);
                    }
                  }}
                  className="space-y-2 rounded-xl border border-white/10 bg-[#15181F] p-2.5"
                >
                  <input
                    value={saveLabelInput}
                    onChange={(e) => setSaveLabelInput(e.target.value)}
                    placeholder="Label (e.g. Main, Perp)"
                    className="h-7.5 w-full rounded-lg border border-white/10 bg-[#0E1013] px-2.5 text-[11px] text-[#F2F2EF] placeholder:text-[#7C828D] focus:border-[#A3F7BF]/50 focus:outline-none"
                  />
                  <input
                    value={saveAddrInput}
                    onChange={(e) => {
                      setSaveAddrInput(e.target.value);
                      if (saveAddrErr) setSaveAddrErr("");
                    }}
                    placeholder="0x... or Solana address"
                    required
                    className="h-7.5 w-full rounded-lg border border-white/10 bg-[#0E1013] px-2.5 font-mono text-[11px] text-[#F2F2EF] placeholder:text-[#7C828D] focus:border-[#A3F7BF]/50 focus:outline-none"
                  />
                  {saveAddrErr && <div className="text-[10px] text-[#FF5A52]">{saveAddrErr}</div>}
                  <button
                    type="submit"
                    className="w-full rounded-lg bg-[#A3F7BF] py-1.5 text-[11px] font-semibold text-[#0B0E11] hover:bg-[#8deea9] cursor-pointer"
                  >
                    Add Wallet
                  </button>
                </form>
              )}
              {savedWallets.length > 1 && (
                <button
                  onClick={() => scanBundle(false)}
                  className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-medium transition-colors cursor-pointer ${
                    bundleMode ? "bg-[#A3F7BF]/12 text-[#A3F7BF]" : "text-[#D6D8DF] hover:bg-white/[0.04]"
                  }`}
                >
                  <Layers className="h-3.5 w-3.5 shrink-0" />
                  <span>All Wallets ({savedWallets.length})</span>
                </button>
              )}
              {savedWallets.map((w) => {
                const activeAddr = (walletInput || walletData?.address || "").toLowerCase();
                const active = !bundleMode && w.address.toLowerCase() === activeAddr;
                return (
                  <div
                    key={w.address}
                    className={`group flex w-full min-w-0 items-center justify-between gap-1 rounded-lg px-2 py-1.5 text-left font-mono text-[11px] transition-colors ${
                      active ? "bg-white/[0.06] text-[#A3F7BF]" : "text-[#828894] hover:text-[#F2F2EF]"
                    }`}
                  >
                    <button
                      onClick={() => handleWalletChange(w.address)}
                      className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left cursor-pointer"
                    >
                      <span className="truncate font-sans font-medium">{w.label}</span>
                      <span className="shrink-0 text-[10px] opacity-80">
                        {w.address.slice(0, 4)}..{w.address.slice(-4)}
                      </span>
                    </button>
                    <button
                      onClick={() => removeSavedWallet(w.address)}
                      title="Remove saved address"
                      className="shrink-0 opacity-0 group-hover:opacity-100 text-[#7C828D] hover:text-[#FF5A52] cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}

              {walletData && (walletData.chains || []).length > 0 && (
                <>
                  <div className="px-2 pt-3 text-[11px] font-medium tracking-wider text-[#7C828D]">
                    CHAINS
                  </div>
                  {(walletData.chains || []).map((ch) => (
                    <div key={ch.chain} className="flex items-center justify-between px-2 text-xs">
                      <span className="flex items-center gap-2 font-medium">
                        <ChainIcon chain={ch.chain} />
                        {ch.chain}
                      </span>
                      <span className="font-mono text-[#828894]">
                        {formatMoney(ch.total_usd, currency)}
                      </span>
                    </div>
                  ))}
                </>
              )}
          </div>
        </div>

        <div className="space-y-3 border-t border-white/[0.08] pt-4">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs text-[#828894]">Currency</span>
            <button
              onClick={() => setCurrencyModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#15181F] px-2.5 py-1.5 font-mono text-xs font-medium text-[#F2F2EF] transition-colors hover:border-[#A3F7BF]/50 hover:text-[#A3F7BF] cursor-pointer"
            >
              <span>{currency}</span>
              <span className="text-[10px] text-[#7C828D]">
                {(CURRENCIES[currency]?.symbol || "$").trim()}
              </span>
              <ChevronDown className="h-3 w-3 text-[#7C828D]" />
            </button>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#15181F] px-3 py-2">
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold">@{user.username}</div>
              <div className="truncate font-mono text-[10px] text-[#7C828D]">
                prism.aethereal.top/u/{user.username}
              </div>
            </div>
            <button
              onClick={handleLogout}
              title="Sign out"
              className="text-[#828894] hover:text-[#F2F2EF] cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] bg-[#0E1013] px-6 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#15181F] px-3.5 py-1.5 text-xs">
              <Wallet className="h-3.5 w-3.5 text-[#A3F7BF]" />
              {bundleMode ? (
                <span className="font-medium text-[#F2F2EF]">
                  All Wallets ({savedWallets.length})
                </span>
              ) : (
                <span className="font-mono text-[#D6D8DF]">
                  {savedWallets.find(
                    (w) => w.address.toLowerCase() === (walletData?.address || walletInput).toLowerCase()
                  )?.label || "Active Wallet"}
                  {walletData?.address
                    ? ` · ${walletData.address.slice(0, 6)}..${walletData.address.slice(-4)}`
                    : ""}
                </span>
              )}
            </div>
            <button
              onClick={() => {
                if (bundleMode) {
                  scanBundle(true);
                } else if (token && (walletInput || walletData?.address)) {
                  scanWallet(walletInput || walletData?.address || "", token, true);
                }
              }}
              disabled={scanning}
              className="rounded-full border border-white/10 bg-[#15181F] px-3 py-1.5 text-xs font-medium text-[#828894] hover:text-[#F2F2EF] disabled:opacity-50 cursor-pointer"
            >
              {scanning ? "Syncing..." : "Refresh"}
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => {
                navigator.clipboard?.writeText(`${window.location.origin}/u/${user.username}`);
                setCopiedLink(true);
                setTimeout(() => setCopiedLink(false), 1800);
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#15181F] px-3.5 py-1.5 text-xs font-medium text-[#F2F2EF] hover:bg-[#1E232D] cursor-pointer"
            >
              {copiedLink ? <Check className="h-3.5 w-3.5 text-[#A3F7BF]" /> : <Link2 className="h-3.5 w-3.5 text-[#A3F7BF]" />}
              {copiedLink ? "Copied" : `/u/${user.username}`}
            </button>

            <button
              onClick={() => setProofOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#15181F] px-3.5 py-1.5 text-xs font-medium text-[#D6D8DF] hover:border-[#A3F7BF]/40 hover:text-[#F2F2EF] cursor-pointer"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[#A3F7BF]" />
              API Proof
            </button>

            <button
              onClick={() => setAddAssetOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#15181F] px-3.5 py-1.5 text-xs font-medium text-[#F2F2EF] hover:border-[#A3F7BF]/40 hover:bg-[#1E232D] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5 text-[#A3F7BF]" />
              Add Asset
            </button>

            <button
              onClick={() => setShareOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#A3F7BF] px-3.5 py-1.5 text-xs font-semibold text-[#0B0E11] hover:bg-[#8deea9] cursor-pointer"
            >
              <Share2 className="h-3.5 w-3.5" />
              Share
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 space-y-10 px-6 py-8 sm:px-10 sm:py-10">
          {section === "overview" && !walletData && scanning && (
            <Skeleton loading={true} id="wallet-overview-init" label="Scanning wallet">
              <div className="space-y-6">
                <div className="h-12 w-64 rounded-xl bg-[#15181F]" />
                <div className="grid gap-4 sm:grid-cols-4">
                  <div className="h-20 rounded-2xl bg-[#15181F]" />
                  <div className="h-20 rounded-2xl bg-[#15181F]" />
                  <div className="h-20 rounded-2xl bg-[#15181F]" />
                  <div className="h-20 rounded-2xl bg-[#15181F]" />
                </div>
                <div className="h-64 w-full rounded-2xl bg-[#15181F]" />
              </div>
            </Skeleton>
          )}

          {section === "overview" && !walletData && !scanning && (
            <div className="mx-auto max-w-xl space-y-6 py-10">
              <div className="space-y-2">
                <div className="text-xs text-[#828894]">Total Net Worth</div>
                <div className="font-display text-4xl font-semibold tracking-tight text-[#F2F2EF]">
                  {formatMoney(offchainUSD, currency)}
                </div>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const addr = saveAddrInput.trim();
                  if (!isValidAddress(addr)) {
                    setSaveAddrErr("Invalid EVM or Solana address");
                    return;
                  }
                  setSaveAddrErr("");
                  await saveNamedWallet(addr, saveLabelInput);
                  setSaveLabelInput("");
                  setSaveAddrInput("");
                  if (token) {
                    localStorage.setItem("prism_active_wallet", addr);
                    setWalletInput(addr);
                    await scanWallet(addr, token);
                  }
                }}
                className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#14171E] p-6"
              >
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#F2F2EF]">
                    Add your first wallet
                  </h2>
                  <p className="mt-1 text-xs text-[#828894]">
                    Paste any public EVM or Solana address to scan 7 chains, DeFi, and perpetual positions.
                  </p>
                </div>
                <div className="space-y-3">
                  <input
                    value={saveLabelInput}
                    onChange={(e) => setSaveLabelInput(e.target.value)}
                    placeholder="Label (e.g. Main, Trading, Cold Storage)"
                    className="h-10 w-full rounded-xl border border-white/10 bg-[#0E1013] px-3.5 text-xs text-[#F2F2EF] placeholder:text-[#7C828D] focus:border-[#A3F7BF]/50 focus:outline-none"
                  />
                  <input
                    value={saveAddrInput}
                    onChange={(e) => {
                      setSaveAddrInput(e.target.value);
                      if (saveAddrErr) setSaveAddrErr("");
                    }}
                    placeholder="0x... or Solana address"
                    required
                    className="h-10 w-full rounded-xl border border-white/10 bg-[#0E1013] px-3.5 font-mono text-xs text-[#F2F2EF] placeholder:text-[#7C828D] focus:border-[#A3F7BF]/50 focus:outline-none"
                  />
                  {saveAddrErr && <div className="text-xs text-[#FF5A52]">{saveAddrErr}</div>}
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    className="inline-flex h-10 items-center gap-2 rounded-full bg-[#A3F7BF] px-5 text-xs font-semibold text-[#0B0E11] hover:bg-[#8deea9] cursor-pointer"
                  >
                    Track Wallet
                  </button>
                  <button
                    type="button"
                    onClick={() => setAddAssetOpen(true)}
                    className="inline-flex h-10 items-center gap-2 rounded-full border border-white/12 bg-[#15181F] px-5 text-xs font-medium text-[#F2F2EF] hover:border-white/25 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5 text-[#A3F7BF]" />
                    Add Off-Chain Asset
                  </button>
                </div>
              </form>

              {manualAssets.length > 0 && (
                <div className="space-y-2.5 rounded-2xl border border-white/[0.08] bg-[#14171E] p-5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#F2F2EF]">Tracked Off-Chain &amp; Manual Assets</span>
                    <span className="font-mono text-[#A3F7BF]">{formatMoney(offchainUSD, currency)}</span>
                  </div>
                  <div className="divide-y divide-white/[0.06]">
                    {manualAssets.map((a) => (
                      <div key={a.id} className="flex items-center justify-between py-2.5 text-xs">
                        <div>
                          <div className="font-medium text-[#F2F2EF]">{a.label}</div>
                          <div className="font-mono text-[11px] text-[#828894]">
                            {a.amount.toLocaleString()} {a.unit || a.symbol}
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono font-semibold text-[#F2F2EF]">
                            {formatMoney(evaluateManualAssetUSD(a), currency)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveManualAsset(a.id)}
                            aria-label={`Remove ${a.label}`}
                            className="text-[#7C828D] hover:text-[#FF5A52] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          {section === "overview" && walletData && (
            <Skeleton loading={scanning} id="wallet-overview" label="Scanning wallet">
              <div className="space-y-10">
              <section className="space-y-7 border-b border-white/[0.08] pb-8">
                <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
                  <div className="space-y-3">
                    <div className="flex items-center gap-2.5 text-xs text-[#828894]">
                      <span>Total Net Worth</span>
                      <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[11px] text-[#D6D8DF]">
                        {currency}
                      </span>
                      {aiReport && (
                        <span
                          className={`font-mono ${
                            aiReport.total_24h_delta_pct >= 0 ? "text-[#A3F7BF]" : "text-[#FF5A52]"
                          }`}
                        >
                          {formatPct(aiReport.total_24h_delta_pct)} 24h
                        </span>
                      )}
                    </div>
                    <div className="font-display text-5xl font-semibold tracking-tight tabular-nums sm:text-6xl">
                      {formatMoney(netWorth, currency)}
                    </div>
                  </div>

                  <div className="flex items-center gap-6">
                    <MiniAreaSpark color="#A3F7BF" points={[22, 24, 23, 28, 31, 29, 36, 40]} />
                    <div className="flex items-center gap-3">
                      <ProgressRing
                        pct={hf >= 99 ? 100 : Math.min(100, (hf / 3) * 100)}
                        color={hf < 1.2 ? "#FF5A52" : "#A3F7BF"}
                      />
                      <div className="text-xs">
                        <div className="text-[#7C828D]">Health</div>
                        <div
                          className={`font-mono text-sm font-semibold ${
                            hf < 1.2 ? "text-[#FF5A52]" : "text-[#A3F7BF]"
                          }`}
                        >
                          {hf >= 99 ? "Safe" : hf.toFixed(2)}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-x-8 gap-y-5 border-t border-white/[0.06] pt-6 sm:grid-cols-4">
                  <div>
                    <div className="text-xs text-[#7C828D]">Wallet Spot</div>
                    <div className="mt-1 font-mono text-base font-medium text-[#F2F2EF]">
                      {formatMoney(walletData.wallet_usd, currency)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#7C828D]">Perps Equity</div>
                    <div className="mt-1 font-mono text-base font-medium text-[#F2F2EF]">
                      {formatMoney(walletData.perp_equity_usd || 0, currency)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#7C828D]">DeFi Equity</div>
                    <div className="mt-1 font-mono text-base font-medium text-[#F2F2EF]">
                      {formatMoney(walletData.defi_net_usd, currency)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#7C828D]">Cash, Metals &amp; RWA</div>
                    <div className="mt-1 font-mono text-base font-medium text-[#A3F7BF]">
                      {formatMoney(offchainUSD, currency)}
                    </div>
                  </div>
                  {(walletData.total_debt_usd > 0 ||
                    (walletData.prediction_usd || 0) > 0 ||
                    (walletData.yearly_yield_usd || 0) !== 0) && (
                    <>
                      <div>
                        <div className="text-xs text-[#7C828D]">Borrowed Debt</div>
                        <div className="mt-1 font-mono text-base font-medium text-[#FF5A52]">
                          {formatMoney(walletData.total_debt_usd, currency)}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs text-[#7C828D]">Predictions</div>
                        <div className="mt-1 font-mono text-base font-medium text-[#F2F2EF]">
                          {formatMoney(walletData.prediction_usd || 0, currency)}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs text-[#7C828D]">Net Yield / yr</div>
                        <div
                          className={`mt-1 font-mono text-base font-semibold ${
                            (walletData.yearly_yield_usd || 0) >= 0 ? "text-[#A3F7BF]" : "text-[#FF5A52]"
                          }`}
                        >
                          {(walletData.yearly_yield_usd || 0) >= 0 ? "+" : ""}
                          {formatMoney(walletData.yearly_yield_usd || 0, currency)}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </section>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#12151B] p-1">
                  {(
                    [
                      { id: "all", label: "All Assets", count: null },
                      { id: "perps", label: "Perps", count: walletData.perp_positions?.length || 0 },
                      { id: "tokens", label: "Wallet", count: walletData.tokens?.length || 0 },
                      { id: "defi", label: "DeFi", count: walletData.defi_positions?.length || 0 },
                      { id: "offchain", label: "Cash & RWA", count: manualAssets.length }
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      onClick={() => setPortfolioTab(t.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        portfolioTab === t.id
                          ? "bg-[#A3F7BF] font-semibold text-[#0B0E11]"
                          : "text-[#828894] hover:text-[#F2F2EF]"
                      }`}
                    >
                      <span>{t.label}</span>
                      {t.count !== null && (
                        <span
                          className={`font-mono text-[10px] ${
                            portfolioTab === t.id ? "text-[#0B0E11]/75" : "text-[#6B717D]"
                          }`}
                        >
                          {t.count}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {(portfolioTab === "offchain" || (portfolioTab === "all" && manualAssets.length > 0)) && (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-semibold">Cash, Physical Metals &amp; RWA</h2>
                  <button
                    onClick={() => setAddAssetOpen(true)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#A3F7BF] hover:underline cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Asset
                  </button>
                </div>

                <div className="divide-y divide-white/[0.08] border-y border-white/[0.08]">
                  {manualAssets.length === 0 ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 py-6 text-xs text-[#828894]">
                      <span>Track fiat cash, physical gold &amp; silver, or RWA tokens alongside crypto.</span>
                      <button
                        onClick={() => setAddAssetOpen(true)}
                        className="rounded-lg border border-white/10 bg-[#15181F] px-3 py-1.5 font-medium text-[#F2F2EF] hover:border-[#A3F7BF]/40 cursor-pointer"
                      >
                        + Add First Asset
                      </button>
                    </div>
                  ) : (
                    manualAssets.map((a) => {
                      const valUSD = evaluateManualAssetUSD(a);
                      const typeLabel =
                        a.category === "crypto"
                          ? "Crypto"
                          : a.category === "cash"
                            ? "Fiat Cash"
                            : a.category === "metal"
                              ? "Physical Metal"
                              : "RWA";
                      return (
                        <div
                          key={a.id}
                          className="grid grid-cols-[1.6fr_1fr_1fr_auto] items-center gap-6 py-4 text-xs"
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <ManualAssetAvatar asset={a} />
                            <div className="min-w-0">
                              <div className="truncate text-sm font-semibold text-[#F2F2EF]">{a.label}</div>
                              <div className="flex items-center gap-1.5 font-mono text-[11px] text-[#828894]">
                                <span>{typeLabel}</span>
                                <span>·</span>
                                <span>{a.symbol}</span>
                              </div>
                            </div>
                          </div>

                          <div className="font-mono text-sm text-[#D6D8DF]">
                            {a.amount.toLocaleString("en-US", { maximumFractionDigits: 4 })}{" "}
                            <span className="text-xs text-[#828894]">{a.unit || a.symbol}</span>
                          </div>

                          <div className="text-right font-mono text-sm font-medium text-[#F2F2EF]">
                            {formatMoney(valUSD, currency)}
                          </div>

                          <button
                            onClick={() => handleRemoveManualAsset(a.id)}
                            title="Remove asset"
                            className="rounded-lg p-1.5 text-[#7C828D] hover:bg-white/[0.06] hover:text-[#FF5A52] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </section>
              )}

              {(portfolioTab === "defi" || (portfolioTab === "all" && (walletData.defi_positions || []).length > 0)) && (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-semibold">DeFi Positions</h2>
                  {(walletData.defi_positions || []).some((d) => d.borrowed_usd > 0) && (
                    <button
                      onClick={() => setSection("risk")}
                      className="text-xs font-medium text-[#A3F7BF] hover:underline cursor-pointer"
                    >
                      Simulate Liquidation -&gt;
                    </button>
                  )}
                </div>

                <div className="divide-y divide-white/[0.08] border-y border-white/[0.08]">
                  {(walletData.defi_positions || []).length === 0 && (
                    <div className="py-8 text-center text-xs text-[#828894]">
                      No active lending or staking positions found on this address.
                    </div>
                  )}
                  {(walletData.defi_positions || []).map((d, idx) => {
                    const ltvRatio =
                      d.supplied_usd > 0 ? Math.min(100, (d.borrowed_usd / d.supplied_usd) * 100) : 0;
                    return (
                      <div
                        key={idx}
                        className="grid grid-cols-2 items-center gap-6 py-5 sm:grid-cols-[1.5fr_1fr_1fr_1.2fr_100px]"
                      >
                        <div className="flex items-center gap-3.5">
                          <ProtocolIcon name={d.protocol} />
                          <div>
                            <div className="text-sm font-semibold">{d.protocol}</div>
                            <div className="flex items-center gap-1.5 font-mono text-[11px] text-[#828894]">
                              <ChainIcon chain={d.chain} />
                              <span>{d.chain}</span>
                              <span>·</span>
                              <span>{d.category}</span>
                            </div>
                          </div>
                        </div>

                        <div className="font-mono text-xs">
                          <div className="text-[#7C828D]">Supplied</div>
                          <div className="mt-1 text-sm font-medium text-[#F2F2EF]">
                            {formatMoney(d.supplied_usd, currency)}
                          </div>
                          <div className="text-[#A3F7BF]">+{d.supply_apy.toFixed(2)}%</div>
                        </div>

                        <div className="font-mono text-xs">
                          <div className="text-[#7C828D]">Borrowed</div>
                          <div className="mt-1 text-sm font-medium text-[#FF5A52]">
                            {formatMoney(d.borrowed_usd, currency)}
                          </div>
                          <div className="text-[#828894]">
                            {d.borrowed_usd > 0 ? `-${d.borrow_apy.toFixed(2)}%` : "0.00%"}
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex justify-between font-mono text-[11px]">
                            <span className="text-[#828894]">LTV {ltvRatio.toFixed(0)}%</span>
                            <span className="text-[#D6D8DF]">
                              {d.borrowed_usd > 0 ? `-${d.liquidation_drop_pct}% liq` : "Safe"}
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                            <div
                              className={`h-full rounded-full ${
                                d.health_factor < 1.25 ? "bg-[#FF5A52]" : "bg-[#A3F7BF]"
                              }`}
                              style={{ width: `${Math.max(4, ltvRatio)}%` }}
                            />
                          </div>
                        </div>

                        <div className="text-right font-mono text-xs">
                          <span
                            className={`rounded-md px-2.5 py-1 font-semibold ${
                              d.risk_status === "Critical"
                                ? "bg-[#FF5A52]/15 text-[#FF5A52]"
                                : "bg-[#A3F7BF]/12 text-[#A3F7BF]"
                            }`}
                          >
                            {d.borrowed_usd > 0 ? `HF ${d.health_factor.toFixed(2)}` : "No Debt"}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
              )}

              {(portfolioTab === "perps" || (portfolioTab === "all" && (walletData.perp_positions?.length || 0) > 0)) && (
                <section className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-base font-semibold">Perp DEX Futures</h2>
                    <span className="font-mono text-xs text-[#7C828D]">
                      {walletData.perp_positions?.length || 0} open positions
                    </span>
                  </div>
                  <div className="divide-y divide-white/[0.08] border-y border-white/[0.08]">
                    {(walletData.perp_positions || []).length === 0 && (
                      <div className="py-8 text-center text-xs text-[#828894]">
                        No active perpetual futures positions found.
                      </div>
                    )}
                    {(walletData.perp_positions || []).map((p, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-2 items-center gap-6 py-5 sm:grid-cols-[1.45fr_1fr_1fr_1fr_120px]"
                      >
                        <div className="flex items-center gap-3.5">
                          <ProtocolIcon name={p.protocol} />
                          <div>
                            <div className="flex items-center gap-2 text-sm font-semibold">
                              <span>{p.market}</span>
                              <span
                                className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                                  p.side === "LONG"
                                    ? "bg-[#A3F7BF]/15 text-[#A3F7BF]"
                                    : "bg-[#FF5A52]/15 text-[#FF5A52]"
                                }`}
                              >
                                {p.side} {p.leverage}x
                              </span>
                            </div>
                            <div className="mt-0.5 font-mono text-[11px] text-[#828894]">
                              {p.protocol} · {p.chain}
                            </div>
                          </div>
                        </div>

                        <div className="font-mono text-xs">
                          <div className="text-[#7C828D]">Size / Margin</div>
                          <div className="mt-1 text-sm font-medium text-[#F2F2EF]">
                            {formatMoney(p.size_usd, currency)}
                          </div>
                          <div className="mt-0.5 text-[#828894]">
                            Margin {formatMoney(p.margin_usd, currency)}
                          </div>
                        </div>

                        <div className="font-mono text-xs">
                          <div className="text-[#7C828D]">Entry / Mark</div>
                          <div className="mt-1 text-sm text-[#F2F2EF]">
                            {formatMoney(p.entry_price, currency)}
                          </div>
                          <div className="mt-0.5 text-[#828894]">{formatMoney(p.mark_price, currency)}</div>
                        </div>

                        <div className="font-mono text-xs">
                          <div className="text-[#7C828D]">Liquidation</div>
                          <div className="mt-1 text-sm text-[#FF5A52]">
                            {p.liquidation_price > 0 ? formatMoney(p.liquidation_price, currency) : "N/A"}
                          </div>
                          <div className="mt-0.5 text-[#828894]">
                            {p.liquidation_price > 0 ? `${p.liq_distance_pct.toFixed(1)}% away` : "Cross margin"}
                          </div>
                        </div>

                        <div className="text-right font-mono text-sm">
                          <div
                            className={`font-semibold ${
                              p.unrealized_pnl_usd >= 0 ? "text-[#A3F7BF]" : "text-[#FF5A52]"
                            }`}
                          >
                            {p.unrealized_pnl_usd >= 0 ? "+" : ""}
                            {formatMoney(p.unrealized_pnl_usd, currency)}
                          </div>
                          {p.risk_flag && (
                            <span className="text-[10px] text-[#FF5A52]">{p.risk_flag}</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {portfolioTab === "all" && walletData.prediction_positions?.length > 0 && (
                <section className="space-y-4">
                  <h2 className="font-display text-base font-semibold">Prediction Markets</h2>
                  <div className="divide-y divide-white/[0.08] border-y border-white/[0.08]">
                    {walletData.prediction_positions.map((pr, idx) => (
                      <div
                        key={idx}
                        className="flex flex-wrap items-center justify-between gap-4 py-4"
                      >
                        <div className="flex items-center gap-3.5">
                          <ProtocolIcon name={pr.platform} />
                          <div>
                            <div className="flex items-center gap-2 text-sm font-semibold">
                              <span>{pr.market}</span>
                              <span
                                className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                                  pr.outcome === "YES"
                                    ? "bg-[#A3F7BF]/15 text-[#A3F7BF]"
                                    : "bg-[#FF5A52]/15 text-[#FF5A52]"
                                }`}
                              >
                                {pr.outcome}
                              </span>
                            </div>
                            <div className="font-mono text-xs text-[#828894]">
                              {pr.platform} · {pr.shares} shares · Avg {pr.avg_price.toFixed(1)}c -&gt;{" "}
                              {pr.current_price.toFixed(1)}c
                            </div>
                          </div>
                        </div>
                        <div className="text-right font-mono text-sm">
                          <div className="font-medium">{formatMoney(pr.value_usd, currency)}</div>
                          <div className={pr.pnl_usd >= 0 ? "text-[#A3F7BF]" : "text-[#FF5A52]"}>
                            {pr.pnl_usd >= 0 ? "+" : ""}
                            {formatMoney(pr.pnl_usd, currency)} ({formatPct(pr.pnl_pct)})
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {(portfolioTab === "tokens" || (portfolioTab === "all" && (walletData.tokens || []).length > 0)) && (
              <section className="space-y-4">
                <h2 className="font-display text-base font-semibold">Wallet Tokens</h2>
                <div className="divide-y divide-white/[0.08] border-y border-white/[0.08]">
                  {(walletData.tokens || []).length === 0 && (
                    <div className="py-8 text-center text-xs text-[#828894]">
                      No spot tokens detected on this address.
                    </div>
                  )}
                  {(walletData.tokens || []).map((t, i) => (
                    <div
                      key={`${t.chain}-${t.symbol}-${i}`}
                      className="flex items-center justify-between py-4"
                    >
                      <div className="flex items-center gap-3.5">
                        <CoinIcon id={t.coin_id} symbol={t.symbol} />
                        <div>
                          <div className="flex items-center gap-2 text-sm font-semibold">
                            <span>{t.symbol}</span>
                            <span className="inline-flex items-center gap-1 font-mono text-[11px] font-normal text-[#828894]">
                              <ChainIcon chain={t.chain} />
                              {t.chain}
                            </span>
                          </div>
                          <div className="mt-0.5 font-mono text-xs text-[#7C828D]">
                            {t.balance} {t.symbol} · {formatMoney(t.price_usd, currency)}
                          </div>
                        </div>
                      </div>
                      <div className="text-right font-mono text-sm">
                        <div className="font-medium">{formatMoney(t.value_usd, currency)}</div>
                        <div className={t.change_24h >= 0 ? "text-[#A3F7BF]" : "text-[#FF5A52]"}>
                          {formatPct(t.change_24h)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
              )}
              </div>
            </Skeleton>
          )}

          {section === "risk" && (
            <Skeleton loading={scanning} id="defi-risk" label="Auditing DeFi positions">
              {walletData ? (
            <div className="space-y-8">
              <section className="space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
                  <div>
                    <h2 className="font-display text-2xl font-semibold">Position Risk Audit</h2>
                    <p className="mt-1 text-xs text-[#828894]">
                      Detects withdrawal bottlenecks (high pool utilization) and borrow positions
                      close to liquidation
                    </p>
                  </div>
                  <div className="font-mono text-xs">
                    {(walletData.defi_positions || []).some((p) => p.risk_flags?.length > 0) ? (
                      <span className="rounded-md bg-[#FF5A52]/15 px-3 py-1.5 font-semibold text-[#FF5A52]">
                        {(walletData.defi_positions || []).reduce(
                          (acc, p) => acc + (p.risk_flags?.length || 0),
                          0
                        )}{" "}
                        Active Risks Detected
                      </span>
                    ) : (
                      <span className="rounded-md bg-[#A3F7BF]/15 px-3 py-1.5 font-semibold text-[#A3F7BF]">
                        All Positions Safe
                      </span>
                    )}
                  </div>
                </div>

                <div className="divide-y divide-white/[0.08] border-b border-white/[0.08]">
                  {(walletData.defi_positions || []).length === 0 && (
                    <div className="py-8 text-center text-xs text-[#828894]">
                      No active DeFi positions detected on this wallet.
                    </div>
                  )}
                  {(walletData.defi_positions || []).map((d, idx) => {
                    const hasRisk = (d.risk_flags?.length || 0) > 0;
                    const highUtil = d.utilization_pct >= 90;
                    return (
                      <div
                        key={idx}
                        className="grid items-center gap-4 py-5 sm:grid-cols-[1.4fr_1fr_1fr_1.4fr]"
                      >
                        <div className="flex items-center gap-3">
                          <ProtocolIcon name={d.protocol} />
                          <div>
                            <div className="text-sm font-semibold">
                              {d.protocol} · {d.chain}
                            </div>
                            <div className="font-mono text-xs text-[#828894]">
                              Supplied {formatMoney(d.supplied_usd, currency)}
                              {d.borrowed_usd > 0
                                ? ` · Debt ${formatMoney(d.borrowed_usd, currency)}`
                                : ""}
                            </div>
                          </div>
                        </div>

                        <div className="space-y-1.5 font-mono text-xs">
                          <div className="flex justify-between">
                            <span className="text-[#828894]">Pool Utilization</span>
                            <span className={highUtil ? "text-[#FF5A52] font-semibold" : "text-[#F2F2EF]"}>
                              {d.utilization_pct.toFixed(1)}%
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                            <div
                              className={`h-full rounded-full ${
                                highUtil ? "bg-[#FF5A52]" : "bg-[#A3F7BF]"
                              }`}
                              style={{ width: `${Math.min(100, d.utilization_pct)}%` }}
                            />
                          </div>
                          <div className="text-[11px] text-[#7C828D]">
                            Withdrawable: {formatMoney(d.available_withdraw_usd, currency)}
                          </div>
                        </div>

                        <div className="font-mono text-xs">
                          <div className="text-[#7C828D]">Liquidation Buffer</div>
                          {d.borrowed_usd > 0 ? (
                            <>
                              <div
                                className={`mt-0.5 text-sm font-semibold ${
                                  d.health_factor < 1.25 ? "text-[#FF5A52]" : "text-[#A3F7BF]"
                                }`}
                              >
                                HF {d.health_factor.toFixed(2)}
                              </div>
                              <div className="text-[11px] text-[#828894]">
                                -{d.liquidation_drop_pct}% drop to liquidate
                              </div>
                            </>
                          ) : (
                            <div className="mt-0.5 text-sm text-[#828894]">No Borrow</div>
                          )}
                        </div>

                        <div className="flex flex-wrap justify-end gap-1.5">
                          {hasRisk ? (
                            d.risk_flags.map((flag, fi) => (
                              <span
                                key={fi}
                                className="rounded-md bg-[#FF5A52]/15 px-2.5 py-1 font-mono text-[11px] font-medium text-[#FF5A52]"
                              >
                                {flag}
                              </span>
                            ))
                          ) : (
                            <span className="rounded-md bg-[#A3F7BF]/12 px-2.5 py-1 font-mono text-[11px] font-medium text-[#A3F7BF]">
                              Liquid &amp; Safe
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {(walletData.defi_positions || []).some((d) => d.borrowed_usd > 0) && (
                <>
                  <section className="border-b border-white/[0.08] pb-7">
                    <div className="flex flex-wrap items-end justify-between gap-4">
                      <div>
                        <h3 className="font-display text-lg font-semibold">
                          Collateral Price Drop Simulator
                        </h3>
                        <p className="mt-1 text-xs text-[#828894]">
                          Simulate a sudden drop to see which borrow position gets liquidated first
                        </p>
                      </div>
                      <div className="font-mono text-2xl font-semibold text-[#FF5A52]">
                        -{crashDrop}% Drop
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      {[10, 25, 40, 55, 70].map((d) => (
                        <button
                          key={d}
                          onClick={() => setCrashDrop(d)}
                          className={`rounded-full border px-4 py-1.5 font-mono text-xs cursor-pointer ${
                            crashDrop === d
                              ? "border-[#FF5A52] bg-[#FF5A52]/20 text-[#FF5A52]"
                              : "border-white/10 bg-[#15181F] text-[#F2F2EF]"
                          }`}
                        >
                          -{d}%
                        </button>
                      ))}
                    </div>

                    <input
                      type="range"
                      min={5}
                      max={80}
                      step={5}
                      value={crashDrop}
                      onChange={(e) => setCrashDrop(Number(e.target.value))}
                      className="mt-5 w-full accent-[#A3F7BF]"
                    />
                  </section>

                  <div className="divide-y divide-white/[0.08] border-b border-white/[0.08]">
                    {(walletData.defi_positions || [])
                      .filter((d) => d.borrowed_usd > 0)
                      .map((d, idx) => {
                        const stressedHF = d.health_factor * (1 - crashDrop / 100);
                        const liquidated = stressedHF <= 1.0;
                        return (
                          <div key={idx} className="flex items-center justify-between py-4">
                            <div className="font-mono text-xs">
                              <span className="font-sans text-sm font-semibold text-[#F2F2EF]">
                                {d.protocol} · {d.chain}
                              </span>
                              <span className="ml-3 text-[#828894]">
                                HF {d.health_factor.toFixed(2)} -&gt;{" "}
                                <strong className={liquidated ? "text-[#FF5A52]" : "text-[#A3F7BF]"}>
                                  {stressedHF.toFixed(2)}
                                </strong>
                              </span>
                            </div>
                            <span
                              className={`rounded-md px-2.5 py-1 font-mono text-xs font-semibold ${
                                liquidated
                                  ? "bg-[#FF5A52]/20 text-[#FF5A52]"
                                  : "bg-[#A3F7BF]/15 text-[#A3F7BF]"
                              }`}
                            >
                              {liquidated ? "LIQUIDATED" : "SURVIVES"}
                            </span>
                          </div>
                        );
                      })}
                  </div>
                </>
              )}
              {walletData.approvals?.length > 0 && (
                <section className="space-y-4 pt-2">
                  <div>
                    <h3 className="font-display text-lg font-semibold">
                      Token Approval Security
                    </h3>
                    <p className="text-xs text-[#828894]">
                      Detects Unlimited spend approvals that expose tokens to smart contract risk
                    </p>
                  </div>
                  <div className="divide-y divide-white/[0.08] border-y border-white/[0.08]">
                    {walletData.approvals.map((ap, i) => (
                      <div key={i} className="flex flex-wrap items-center justify-between gap-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <ChainIcon chain={ap.chain} />
                          <div>
                            <div className="text-sm font-semibold">
                              {ap.token} -&gt; {ap.protocol}{" "}
                              <span className="font-mono text-xs font-normal text-[#828894]">
                                ({ap.spender})
                              </span>
                            </div>
                            <div className="text-xs text-[#7C828D]">{ap.reason}</div>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 font-mono text-xs">
                          <span className="text-[#D6D8DF]">{ap.allowance}</span>
                          <span
                            className={`rounded-md px-2.5 py-1 font-semibold ${
                              ap.risk_level === "High"
                                ? "bg-[#FF5A52]/15 text-[#FF5A52]"
                                : ap.risk_level === "Medium"
                                  ? "bg-[#FBBF24]/15 text-[#FBBF24]"
                                  : "bg-[#A3F7BF]/12 text-[#A3F7BF]"
                            }`}
                          >
                            {ap.risk_level} Risk
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
              ) : (
                <div className="mx-auto max-w-md rounded-2xl border border-white/[0.08] bg-[#14171E] p-8 text-center space-y-3">
                  <div className="font-display text-base font-semibold text-[#F2F2EF]">No wallet tracked yet</div>
                  <p className="text-xs text-[#828894]">Add an EVM or Solana address to audit DeFi borrow health and token approvals.</p>
                  <button
                    onClick={() => setSection("overview")}
                    className="inline-flex h-9 items-center rounded-full bg-[#A3F7BF] px-5 text-xs font-semibold text-[#0B0E11] hover:bg-[#8deea9] cursor-pointer"
                  >
                    Add Wallet
                  </button>
                </div>
              )}
            </Skeleton>
          )}

          {section === "activity" && (
            <Skeleton loading={scanning} id="wallet-activity" label="Loading on-chain activity">
              {walletData ? (
                <ActivityFeed items={walletData.activity || []} currency={currency} />
              ) : (
                <div className="mx-auto max-w-md rounded-2xl border border-white/[0.08] bg-[#14171E] p-8 text-center space-y-3">
                  <div className="font-display text-base font-semibold text-[#F2F2EF]">No activity yet</div>
                  <p className="text-xs text-[#828894]">Add a wallet to view unified multi-chain transfers and Hyperliquid fills.</p>
                  <button
                    onClick={() => setSection("overview")}
                    className="inline-flex h-9 items-center rounded-full bg-[#A3F7BF] px-5 text-xs font-semibold text-[#0B0E11] hover:bg-[#8deea9] cursor-pointer"
                  >
                    Add Wallet
                  </button>
                </div>
              )}
            </Skeleton>
          )}

          {section === "advisor" && (
            walletData ? (
              <AIAdvisorPanel
                report={aiReport}
                loading={aiLoading}
                currency={currency}
                onRefresh={() => runAIAnalysis(undefined, true)}
              />
            ) : (
              <div className="mx-auto max-w-md rounded-2xl border border-white/[0.08] bg-[#14171E] p-8 text-center space-y-3">
                <div className="font-display text-base font-semibold text-[#F2F2EF]">No portfolio to analyze yet</div>
                <p className="text-xs text-[#828894]">Add a wallet to unlock CMC Market Regime, Dilution Audit, and 10-venue perp comparisons.</p>
                <button
                  onClick={() => setSection("overview")}
                  className="inline-flex h-9 items-center rounded-full bg-[#A3F7BF] px-5 text-xs font-semibold text-[#0B0E11] hover:bg-[#8deea9] cursor-pointer"
                >
                  Add Wallet
                </button>
              </div>
            )
          )}

          {section === "tax" && (
            <Skeleton loading={scanning} id="wallet-tax" label="Calculating tax report">
              {walletData ? (
                <TaxCenter wallet={walletData} manualAssets={manualAssets} currency={currency} />
              ) : (
                <div className="mx-auto max-w-md rounded-2xl border border-white/[0.08] bg-[#14171E] p-8 text-center space-y-3">
                  <div className="font-display text-base font-semibold text-[#F2F2EF]">No taxable activity yet</div>
                  <p className="text-xs text-[#828894]">Add a wallet to generate FIFO/LIFO/AVG tax reports and export CSV or JSON.</p>
                  <button
                    onClick={() => setSection("overview")}
                    className="inline-flex h-9 items-center rounded-full bg-[#A3F7BF] px-5 text-xs font-semibold text-[#0B0E11] hover:bg-[#8deea9] cursor-pointer"
                  >
                    Add Wallet
                  </button>
                </div>
              )}
            </Skeleton>
          )}

        </main>
      </div>

      <CoinDrawer
        coin={selected}
        currency={currency}
        onClose={() => setSelected(null)}
        onAddHolding={handleAddHolding}
        onCreateAlert={handleCreateAlert}
      />

      <ShareModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        totalUSD={netWorth}
        pnlUSD={livePnLUSD}
        pnlPct={livePnLPct}
        holdings={shareHoldings}
        currency={currency}
        username={user.username}
        activeChains={activeChainNames}
        breakdown={{
          walletUSD: walletData?.wallet_usd || 0,
          perpsUSD: walletData?.perp_equity_usd || 0,
          defiUSD: walletData?.defi_net_usd || 0,
          offchainUSD
        }}
      />

      <CurrencyModal
        open={currencyModalOpen}
        selected={currency}
        onSelect={(code) => {
          setCurrency(code);
          localStorage.setItem("prism_currency", code);
        }}
        onClose={() => setCurrencyModalOpen(false)}
      />

      <AddAssetModal
        open={addAssetOpen}
        displayCurrency={currency}
        onAdd={handleAddManualAsset}
        onClose={() => setAddAssetOpen(false)}
      />

      <CMCProofModal open={proofOpen} onClose={() => setProofOpen(false)} />

      {recoveryMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
          <div className="w-full max-w-sm space-y-4 rounded-3xl border border-white/10 bg-[#12151B] p-6 shadow-2xl">
            <div>
              <h3 className="font-display text-lg font-semibold text-[#F2F2EF]">Set new password</h3>
              <p className="mt-1 text-xs text-[#828894]">
                Enter a new password for your Prism account.
              </p>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (newRecoveryPw.length < 6 || !supabase) return;
                setRecoverySaving(true);
                setRecoveryMsg("");
                try {
                  const { error: uErr } = await supabase.auth.updateUser({ password: newRecoveryPw });
                  if (uErr) {
                    setRecoveryMsg(uErr.message);
                  } else {
                    setRecoveryMode(false);
                    setNewRecoveryPw("");
                  }
                } finally {
                  setRecoverySaving(false);
                }
              }}
              className="space-y-3"
            >
              <input
                type="password"
                required
                minLength={6}
                value={newRecoveryPw}
                onChange={(e) => setNewRecoveryPw(e.target.value)}
                placeholder="New password (min 6 characters)"
                className="h-10 w-full rounded-xl border border-white/10 bg-[#0E1013] px-3.5 text-sm text-[#F2F2EF] focus:border-[#A3F7BF]/50 focus:outline-none"
              />
              {recoveryMsg && <div className="text-xs text-[#FF5A52]">{recoveryMsg}</div>}
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setRecoveryMode(false)}
                  className="rounded-full border border-white/10 px-4 py-2 text-xs text-[#828894] hover:text-[#F2F2EF] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={recoverySaving}
                  className="rounded-full bg-[#A3F7BF] px-5 py-2 text-xs font-semibold text-[#0B0E11] hover:bg-[#8deea9] disabled:opacity-50 cursor-pointer"
                >
                  {recoverySaving ? "Saving..." : "Update Password"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <SyncOverlay open={scanning} label={syncLabel} />
    </div>
  );
}

export default App;
