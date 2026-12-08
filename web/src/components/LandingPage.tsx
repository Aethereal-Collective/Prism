import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useScroll, useTransform } from "framer-motion";
import { ArrowRight, ArrowUp, Check, ChevronDown, ChevronLeft, ChevronRight, X } from "lucide-react";

interface Props {
  onOpenAuth: (mode: "login" | "register") => void;
}

type FeatureTab = "advisor" | "yield" | "perp" | "risk";

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

const STAGGER_CONTAINER = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.08, delayChildren: 0.04 }
  }
};

const FADE_UP = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: EASE_OUT }
  }
};

function ProductMockup({
  src,
  alt,
  url,
  tilt = "left",
  onZoom
}: {
  src: string;
  alt: string;
  url: string;
  tilt?: "left" | "right" | "center";
  onZoom: () => void;
}) {
  const restTransform =
    tilt === "left"
      ? "perspective(1400px) rotateY(-7deg) rotateX(4deg) rotateZ(-0.6deg)"
      : tilt === "right"
        ? "perspective(1400px) rotateY(7deg) rotateX(4deg) rotateZ(0.6deg)"
        : "perspective(1400px) rotateX(5deg)";

  return (
    <div className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-[#0D1016] p-4 sm:p-7">
      <div
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          background:
            "radial-gradient(ellipse 70% 55% at 50% 0%, rgba(163, 247, 191, 0.14), transparent 70%)"
        }}
      />
      <div
        onClick={onZoom}
        style={{ transform: restTransform }}
        className="group relative mx-auto overflow-hidden rounded-2xl border border-white/[0.15] border-t-white/25 bg-[#0B0D10] shadow-[0_32px_80px_-20px_rgba(0,0,0,0.95),0_0_40px_-15px_rgba(163,247,191,0.18)] transition-transform duration-500 ease-out hover:[transform:perspective(1400px)_rotateY(0deg)_rotateX(0deg)_rotateZ(0deg)_scale(1.015)] cursor-zoom-in"
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] bg-[#14171F] px-3.5 py-2">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
            <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
            <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
          </div>
          <span className="rounded-md bg-[#0B0D10] px-3 py-0.5 font-mono text-[10px] text-[#8A909E]">
            {url}
          </span>
          <span className="font-mono text-[10px] text-[#A3F7BF] opacity-0 transition-opacity group-hover:opacity-100">
            Zoom
          </span>
        </div>
        <img src={src} alt={alt} className="block w-full object-contain" />
      </div>
    </div>
  );
}

const FEATURE_TABS: {
  id: FeatureTab;
  label: string;
  title: string;
  desc: string;
  cta: string;
  shot: string;
}[] = [
  {
    id: "advisor",
    label: "AI Analytics",
    title: "AI analytics across spot, DeFi, and perps",
    desc: "Scores every wallet, borrow position, and open perpetual contract to surface concrete dollar-impact actions.",
    cta: "Open AI Analytics",
    shot: "/screenshots/advisor.png"
  },
  {
    id: "yield",
    label: "Opportunity Finder",
    title: "Find better yield for idle assets",
    desc: "Matches uninvested stables, ETH, and SOL against high-TVL audited pools and estimates extra yearly yield.",
    cta: "Find Yield Opportunities",
    shot: "/screenshots/yield.png"
  },
  {
    id: "perp",
    label: "Perp Opportunities",
    title: "Find cheaper funding & fees across 10 venues",
    desc: "Compares live funding APR and maker/taker bps across 10 CEX & DEX venues including Hyperliquid, Binance, Bybit, OKX, and dYdX.",
    cta: "Compare Perp Venues",
    shot: "/screenshots/perp.png"
  },
  {
    id: "risk",
    label: "Asset Dashboard",
    title: "All-in-one multi-chain asset dashboard",
    desc: "Combines 7 EVM & Solana chains, DeFi borrows, liquidation simulations, and 24h gainers/losers in one view.",
    cta: "Open Asset Dashboard",
    shot: "/screenshots/portfolio.png"
  }
];

const CAROUSEL_SLIDES = [
  {
    title: "Actionable AI recommendations",
    caption: "Prioritized signals ranked by estimated annual dollar impact.",
    src: "/screenshots/advisor.png"
  },
  {
    title: "Unified multi-chain overview",
    caption: "7 EVM & Solana chains aggregated into one net-worth view.",
    src: "/screenshots/portfolio.png"
  },
  {
    title: "10-venue perpetual funding matrix",
    caption: "Live annualized funding and fee comparison across CEX & DEX venues before you trade.",
    src: "/screenshots/perp.png"
  }
];

const BENEFIT_ITEMS = [
  {
    title: "Idle yield discovery",
    desc: "Flags tokens sitting at 0% APY and surfaces audited lending or staking alternatives with TVL above $5M.",
    metric: "+$594/yr",
    detail: "Idle ETH (2.78% APY) & USDC (9.40% APY)"
  },
  {
    title: "Perp funding & fee optimization",
    desc: "Calculates whether holding LONG or SHORT is cheaper across 10 CEX & DEX venues including Hyperliquid, Binance, Bybit, OKX, and dYdX.",
    metric: "Save 40%+",
    detail: "Accounts for 1h/8h funding APR + taker bps"
  },
  {
    title: "DeFi liquidation simulator",
    desc: "Simulates 5% to 60% collateral drops on active borrows so you know your exact Health Factor buffer.",
    metric: "HF 1.80+",
    detail: "Instant liquidation threshold preview"
  },
  {
    title: "Multi-address cloud sync",
    desc: "Save labeled EVM and Solana wallets under one account and bundle-scan all of them together.",
    metric: "7 Chains",
    detail: "Ethereum, Arbitrum, Base, Optimism, Polygon, BSC, Solana"
  }
];

const MARQUEE_ROW_1 = [
  { tag: "YIELD", text: "Idle ETH $21,367 -> 2.78% APY (+$594/yr)" },
  { tag: "PERP", text: "ETH-PERP LONG cheaper on dYdX (-3.69% APR)" },
  { tag: "MOVER", text: "ETH +$459.40 (+2.15%) 24h portfolio lead" },
  { tag: "RISK", text: "0 high-risk unlimited token approvals" },
  { tag: "BUNDLE", text: "7 chains scanned in one unified net worth" }
];

const MARQUEE_ROW_2 = [
  { tag: "PERP", text: "BTC-PERP funding spread saves ~$91/mo per $10k" },
  { tag: "YIELD", text: "USDC idle on Arbitrum -> 9.40% audited pool" },
  { tag: "RISK", text: "Health Factor simulation up to -60% market drop" },
  { tag: "MOVER", text: "Instant 24h top gainers & top losers ranking" },
  { tag: "SYNC", text: "Save & label unlimited EVM + Solana wallets" }
];

const FAQS = [
  {
    q: "Which blockchains and protocols are supported?",
    a: "Prism scans Ethereum, Arbitrum, Base, Optimism, Polygon, BSC, and Solana, alongside Aave V3 borrows, Hyperliquid perpetuals, and Polymarket positions."
  },
  {
    q: "How does the Perp Funding & Fee Matrix work?",
    a: "It pulls live funding rates across 10 CEX and DEX venues including Hyperliquid, Binance Futures, Bybit, OKX, Bitget, Gate.io, MEXC, dYdX, Orderly, and Paradex, then scores each venue based on your LONG or SHORT direction plus maker/taker fees."
  },
  {
    q: "Can I track multiple wallets at the same time?",
    a: "Yes. Save multiple labeled EVM and Solana addresses to your account and run All Wallets to combine balances, DeFi positions, and AI recommendations."
  },
  {
    q: "Do I need to connect a wallet signer or share private keys?",
    a: "No. Prism only reads public on-chain addresses. Your keys never leave your wallet."
  },
  {
    q: "Is Prism free to use?",
    a: "Yes. Create a free account to track your multi-chain wallets, DeFi positions, perpetual markets, and tax reports."
  }
];

const AETHEREAL_SOCIALS = [
  {
    label: "Discord",
    href: "https://discord.gg/aethereal",
    svg: (
      <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current">
        <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03z" />
      </svg>
    )
  },
  {
    label: "X",
    href: "https://x.com/aethereal_co",
    svg: (
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    )
  },
  {
    label: "LinkedIn",
    href: "https://www.linkedin.com/company/aethereal-collective",
    svg: (
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current">
        <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
      </svg>
    )
  },
  {
    label: "GitHub",
    href: "https://github.com/Aethereal-Collective",
    svg: (
      <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current">
        <path d="M12 2A10 10 0 0 0 2 12c0 4.42 2.87 8.17 6.84 9.5.5.08.66-.23.66-.5v-1.69c-2.77.6-3.36-1.34-3.36-1.34-.46-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.87 1.52 2.34 1.07 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.92 0-1.11.38-2 1.03-2.71-.1-.25-.45-1.29.1-2.64 0 0 .84-.27 2.75 1.02.79-.22 1.65-.33 2.5-.33.85 0 1.71.11 2.5.33 1.91-1.29 2.75-1.02 2.75-1.02.55 1.35.2 2.39.1 2.64.65.71 1.03 1.6 1.03 2.71 0 3.82-2.34 4.66-4.57 4.91.36.31.69.92.69 1.85V21c0 .27.16.59.67.5C19.14 20.16 22 16.42 22 12A10 10 0 0 0 12 2z" />
      </svg>
    )
  },
  {
    label: "Medium",
    href: "https://medium.com/@aethereal_co",
    svg: (
      <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current">
        <path d="M13.54 12a6.8 6.8 0 0 1-6.77 6.82A6.8 6.8 0 0 1 0 12a6.8 6.8 0 0 1 6.77-6.82A6.8 6.8 0 0 1 13.54 12zm7.42 0c0 3.54-1.51 6.42-3.38 6.42-1.87 0-3.39-2.88-3.39-6.42s1.52-6.42 3.39-6.42 3.38 2.88 3.38 6.42zm2.94 0c0 3.17-.53 5.75-1.19 5.75-.66 0-1.19-2.58-1.19-5.75s.53-5.75 1.19-5.75c.66 0 1.19 2.58 1.19 5.75z" />
      </svg>
    )
  },
  {
    label: "Email",
    href: "mailto:aethereal.hq@gmail.com",
    svg: (
      <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="1.8">
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="m3 7 9 6 9-6" />
      </svg>
    )
  }
];

export function LandingPage({ onOpenAuth }: Props) {
  const [featureTab, setFeatureTab] = useState<FeatureTab>("advisor");
  const [[slideIdx, slideDir], setSlideState] = useState<[number, number]>([0, 1]);
  const [openBenefit, setOpenBenefit] = useState(0);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [showTopBtn, setShowTopBtn] = useState(false);
  const [zoomShot, setZoomShot] = useState<{ src: string; alt: string } | null>(null);

  const heroFrameRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: heroFrameRef,
    offset: ["start end", "center center"]
  });
  const heroRotateX = useTransform(scrollYProgress, [0, 1], [6, 0]);
  const heroScale = useTransform(scrollYProgress, [0, 1], [0.96, 1]);

  useEffect(() => {
    const onScroll = () => setShowTopBtn(window.scrollY > 420);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const paginate = (dir: number) => {
    setSlideState(([prev]) => [(prev + dir + CAROUSEL_SLIDES.length) % CAROUSEL_SLIDES.length, dir]);
  };

  const activeFeature = FEATURE_TABS.find((t) => t.id === featureTab) || FEATURE_TABS[0];
  const currentSlide = CAROUSEL_SLIDES[slideIdx];

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#0B0D10] text-[#F2F2EF] selection:bg-[#A3F7BF] selection:text-[#0B0E11]">
      <header className="sticky inset-x-0 top-0 z-50 border-b border-white/[0.08] bg-[#0B0D10]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1160px] items-center justify-between px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/12 bg-[#14171E]">
              <svg viewBox="0 0 256 256" className="h-4 w-4" fill="none">
                <polygon points="44,186 114,48 158,48 88,186" fill="#A3F7BF" />
                <polygon points="98,208 168,70 212,70 142,208" fill="#F2F2EF" />
              </svg>
            </div>
            <span className="font-display text-base font-semibold tracking-tight">Prism</span>
          </div>

          <nav className="hidden items-center gap-7 text-xs font-medium text-[#828894] md:flex">
            <a href="#overview" className="transition-colors hover:text-[#F2F2EF]">
              Overview
            </a>
            <a href="#features" className="transition-colors hover:text-[#F2F2EF]">
              Features
            </a>
            <a href="#compare" className="transition-colors hover:text-[#F2F2EF]">
              Compare
            </a>
            <a href="#faq" className="transition-colors hover:text-[#F2F2EF]">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <button
              onClick={() => onOpenAuth("login")}
              className="rounded-full px-3.5 py-1.5 text-xs font-medium text-[#D6D8DF] transition-colors hover:text-[#F2F2EF] cursor-pointer"
            >
              Sign in
            </button>
            <button
              onClick={() => onOpenAuth("register")}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#A3F7BF] px-4 text-xs font-semibold text-[#0B0E11] transition-transform duration-200 hover:scale-[1.03] hover:bg-[#8deea9] cursor-pointer"
            >
              Get started
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1160px] px-6 pb-24 pt-12 sm:pt-16 lg:pt-24">
        {/* 1. Hero Section (Saazio Section 01) */}
        <motion.section
          id="home"
          variants={STAGGER_CONTAINER}
          initial="hidden"
          animate="visible"
          className="mx-auto max-w-[760px] text-center"
        >
          <motion.h1
            variants={FADE_UP}
            className="mx-auto max-w-[760px] font-display text-3xl font-medium leading-[1.08] tracking-tight sm:text-4xl md:text-5xl lg:text-6xl"
          >
            All-in-one asset dashboard.{" "}
            <span className="text-[#A3F7BF]">AI analytics &amp; opportunity finder.</span>
          </motion.h1>

          <motion.p
            variants={FADE_UP}
            className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-[#8A909E]"
          >
            Track multi-chain wallets, run AI portfolio analytics, and uncover higher-APY yields
            and cheaper perp funding in one workspace.
          </motion.p>

          <motion.div
            variants={FADE_UP}
            className="mt-7 flex flex-wrap items-center justify-center gap-3"
          >
            <button
              onClick={() => onOpenAuth("register")}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-[#A3F7BF] px-6 text-sm font-semibold text-[#0B0E11] transition-all duration-200 hover:scale-[1.03] hover:bg-[#8deea9] cursor-pointer"
            >
              Get Started
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              onClick={() => onOpenAuth("login")}
              className="inline-flex h-11 items-center rounded-full border border-white/12 bg-[#14171E] px-6 text-sm font-medium text-[#F2F2EF] transition-all duration-200 hover:border-white/25 hover:bg-[#1B1F29] cursor-pointer"
            >
              Sign in
            </button>
          </motion.div>
        </motion.section>

        {/* Scroll-linked 3D perspective Hero Dashboard Mockup */}
        <div ref={heroFrameRef} className="mt-12 sm:mt-14" style={{ perspective: 1400 }}>
          <motion.div
            style={{ rotateX: heroRotateX, scale: heroScale }}
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.2, ease: EASE_OUT }}
          >
            <ProductMockup
              src="/screenshots/portfolio.png"
              alt="Prism portfolio workspace"
              url="prism.aethereal.top/portfolio"
              tilt="center"
              onZoom={() =>
                setZoomShot({ src: "/screenshots/portfolio.png", alt: "Prism portfolio workspace" })
              }
            />
          </motion.div>
        </div>

        {/* 2. 2-Column Bento Overview (Saazio Section 02) */}
        <section id="overview" className="py-14 md:py-20 lg:py-24 space-y-12">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.5, ease: EASE_OUT }}
            className="mx-auto max-w-[760px] text-center"
          >
            <h2 className="text-balance font-display text-2xl font-medium tracking-tight sm:text-3xl md:text-4xl lg:text-5xl">
              One unified platform to manage everything
            </h2>
            <p className="mt-3 text-sm text-[#8A909E] sm:text-base">
              Spot holdings, DeFi borrows, and perpetual futures side by side.
            </p>
          </motion.div>

          <div className="grid gap-8 lg:grid-cols-2">
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.5, ease: EASE_OUT }}
              className="flex flex-col"
            >
              <div className="flex h-[320px] items-center justify-center rounded-3xl border border-white/[0.07] bg-[#10131A] p-7">
                <div className="w-full max-w-[380px] rounded-2xl border border-white/[0.08] bg-[#0B0D10] p-6 shadow-2xl">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="text-xs text-[#8A909E]">Portfolio value</div>
                      <div className="mt-1 font-display text-3xl font-semibold tracking-tight text-[#F2F2EF]">
                        $34,207
                      </div>
                      <div className="mt-1.5 flex items-center gap-2 text-xs">
                        <span className="rounded bg-[#A3F7BF]/15 px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#A3F7BF]">
                          +2.11%
                        </span>
                        <span className="text-[#7C828D]">last 24h</span>
                      </div>
                    </div>
                    <div className="flex h-9 w-9 items-center justify-center rounded-full border border-[#A3F7BF]/30 bg-[#A3F7BF]/12 font-mono text-xs font-semibold text-[#A3F7BF]">
                      $
                    </div>
                  </div>
                  <svg viewBox="0 0 320 90" className="mt-5 h-20 w-full overflow-visible">
                    <defs>
                      <linearGradient id="prismAreaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#A3F7BF" stopOpacity="0.28" />
                        <stop offset="100%" stopColor="#A3F7BF" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M0,74 C36,44 62,38 92,66 C122,82 146,34 176,36 C204,38 228,68 258,20 C276,12 296,34 320,42 L320,90 L0,90 Z"
                      fill="url(#prismAreaGrad)"
                    />
                    <motion.path
                      d="M0,74 C36,44 62,38 92,66 C122,82 146,34 176,36 C204,38 228,68 258,20 C276,12 296,34 320,42"
                      fill="none"
                      stroke="#A3F7BF"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      initial={{ pathLength: 0 }}
                      whileInView={{ pathLength: 1 }}
                      viewport={{ once: true }}
                      transition={{ duration: 1.15, ease: EASE_OUT }}
                    />
                  </svg>
                </div>
              </div>
              <div className="mt-6 space-y-2.5">
                <h3 className="font-display text-2xl font-medium tracking-tight">
                  Performance Tracking
                </h3>
                <p className="max-w-md text-sm leading-relaxed text-[#828894]">
                  Monitor spot gainers, losers, and DeFi yield with live 24h dollar impact across
                  every token.
                </p>
                <div className="pt-2">
                  <button
                    onClick={() => onOpenAuth("register")}
                    className="inline-flex rounded-full border border-white/15 px-5 py-2 text-xs font-medium text-[#F2F2EF] transition-colors hover:border-[#A3F7BF]/50 hover:text-[#A3F7BF] cursor-pointer"
                  >
                    Learn more
                  </button>
                </div>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.5, delay: 0.08, ease: EASE_OUT }}
              className="flex flex-col"
            >
              <div className="relative flex h-[320px] items-center justify-center overflow-hidden rounded-3xl border border-white/[0.07] bg-[#10131A] p-7">
                <svg viewBox="0 0 420 260" className="h-full w-full max-w-[400px]">
                  <g stroke="rgba(255,255,255,0.12)" strokeWidth="1.2" fill="none">
                    <path d="M98,64 L165,64 L165,112 L180,112" />
                    <path d="M296,52 L244,52 L244,104" />
                    <path d="M116,130 L176,130" />
                    <path d="M244,130 L322,130" />
                    <path d="M210,164 L210,204" />
                    <path d="M232,164 L232,196 L312,196" />
                  </g>
                </svg>
                <div className="absolute flex h-16 w-16 items-center justify-center rounded-2xl border border-[#A3F7BF]/45 bg-[#12201C] shadow-[0_0_36px_rgba(163,247,191,0.22)]">
                  <svg viewBox="0 0 256 256" className="h-8 w-8" fill="none">
                    <polygon points="44,186 114,48 158,48 88,186" fill="#A3F7BF" />
                    <polygon points="98,208 168,70 212,70 142,208" fill="#F2F2EF" />
                  </svg>
                </div>
                {[
                  { label: "ETH", pos: "left-[14%] top-[16%]" },
                  { label: "SOL", pos: "right-[20%] top-[12%]" },
                  { label: "ARB", pos: "left-[16%] top-[44%]" },
                  { label: "HL", pos: "right-[14%] top-[44%]" },
                  { label: "BASE", pos: "left-[43%] bottom-[12%]" },
                  { label: "dYdX", pos: "right-[16%] bottom-[16%]" }
                ].map((node) => (
                  <div
                    key={node.label}
                    className={`absolute ${node.pos} flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-[#0B0D10] font-mono text-[11px] font-semibold text-[#D6D8DF] shadow-lg`}
                  >
                    {node.label}
                  </div>
                ))}
              </div>
              <div className="mt-6 space-y-2.5">
                <h3 className="font-display text-2xl font-medium tracking-tight">
                  Multi-Chain Coverage
                </h3>
                <p className="max-w-md text-sm leading-relaxed text-[#828894]">
                  Combine EVM and Solana wallets, lending borrows, and 10 perpetual venues in one
                  place.
                </p>
                <div className="pt-2">
                  <button
                    onClick={() => onOpenAuth("register")}
                    className="inline-flex rounded-full border border-white/15 px-5 py-2 text-xs font-medium text-[#F2F2EF] transition-colors hover:border-[#A3F7BF]/50 hover:text-[#A3F7BF] cursor-pointer"
                  >
                    Learn more
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* 3. 4-Tab Interactive Feature Showcase (Saazio Section 03) */}
        <section id="features" className="py-14 md:py-20 lg:py-24 space-y-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.5, ease: EASE_OUT }}
            className="mx-auto max-w-[760px] text-center"
          >
            <h2 className="text-balance font-display text-2xl font-medium tracking-tight sm:text-3xl md:text-4xl lg:text-5xl">
              Control your portfolio from start to finish
            </h2>
          </motion.div>

          <div className="w-full rounded-full border border-white/[0.08] bg-[#121620] p-1.5">
            <div className="grid grid-cols-2 gap-1 sm:grid-cols-4">
              {FEATURE_TABS.map((tab) => {
                const active = featureTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setFeatureTab(tab.id)}
                    className={`relative z-10 rounded-full py-2.5 text-xs font-medium transition-colors cursor-pointer ${
                      active ? "text-[#F2F2EF]" : "text-[#828894] hover:text-[#F2F2EF]"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="saazioFeatureTab"
                        transition={{ type: "spring", stiffness: 400, damping: 32 }}
                        className="absolute inset-0 -z-10 rounded-full border border-white/12 bg-[#0B0D10]"
                      />
                    )}
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeFeature.id}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.28, ease: EASE_OUT }}
              className="grid items-center gap-10 pt-4 lg:grid-cols-[0.9fr_1.15fr]"
            >
              <div className="space-y-5">
                <h3 className="font-display text-2xl font-medium tracking-tight sm:text-3xl">
                  {activeFeature.title}
                </h3>
                <p className="text-sm leading-relaxed text-[#8A909E]">{activeFeature.desc}</p>
                <button
                  onClick={() => onOpenAuth("register")}
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-white/15 bg-[#121620] px-5 text-xs font-medium text-[#F2F2EF] transition-colors hover:border-[#A3F7BF]/50 hover:text-[#A3F7BF] cursor-pointer"
                >
                  {activeFeature.cta}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <ProductMockup
                src={activeFeature.shot}
                alt={activeFeature.label}
                url={`prism.aethereal.top/${activeFeature.id}`}
                tilt="left"
                onZoom={() => setZoomShot({ src: activeFeature.shot, alt: activeFeature.label })}
              />
            </motion.div>
          </AnimatePresence>
        </section>

        {/* 4. Directional 3-Slide Carousel (Saazio Section 04) */}
        <section className="py-14 md:py-20 lg:py-24 space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="font-display text-2xl font-medium tracking-tight sm:text-3xl md:text-4xl lg:text-5xl">
              Built for faster decisions
            </h2>
            <div className="flex items-center gap-2">
              <button
                onClick={() => paginate(-1)}
                aria-label="Previous slide"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/12 bg-[#14171E] text-[#F2F2EF] transition-colors hover:border-[#A3F7BF]/50 hover:text-[#A3F7BF] cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                onClick={() => paginate(1)}
                aria-label="Next slide"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/12 bg-[#14171E] text-[#F2F2EF] transition-colors hover:border-[#A3F7BF]/50 hover:text-[#A3F7BF] cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="overflow-hidden rounded-3xl border border-white/[0.1] bg-[#11141A] p-6 sm:p-8">
            <AnimatePresence mode="wait" custom={slideDir}>
              <motion.div
                key={slideIdx}
                custom={slideDir}
                initial={{ opacity: 0, x: slideDir * 44 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: slideDir * -44 }}
                transition={{ duration: 0.32, ease: EASE_OUT }}
                className="space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-display text-xl font-semibold">{currentSlide.title}</div>
                  <div className="text-xs text-[#828894]">{currentSlide.caption}</div>
                </div>
                <ProductMockup
                  src={currentSlide.src}
                  alt={currentSlide.title}
                  url="prism.aethereal.top/workspace"
                  tilt={slideIdx % 2 === 0 ? "left" : "right"}
                  onZoom={() => setZoomShot({ src: currentSlide.src, alt: currentSlide.title })}
                />
              </motion.div>
            </AnimatePresence>

            <div className="mt-6 flex justify-center gap-2">
              {CAROUSEL_SLIDES.map((s, i) => (
                <button
                  key={s.title}
                  onClick={() => setSlideState([i, i > slideIdx ? 1 : -1])}
                  aria-label={`Slide ${i + 1}`}
                  className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                    i === slideIdx ? "w-8 bg-[#A3F7BF]" : "w-2 bg-white/20 hover:bg-white/40"
                  }`}
                />
              ))}
            </div>
          </div>
        </section>

        {/* 5. Animated Height Benefits Accordion + Visualization (Saazio Section 05) */}
        <section className="py-14 md:py-20 lg:py-24 grid items-start gap-10 lg:grid-cols-2">
          <div className="space-y-6">
            <h2 className="font-display text-2xl font-medium tracking-tight sm:text-3xl md:text-4xl lg:text-5xl">
              From idle spot to active perps, all in one place
            </h2>
            <div className="divide-y divide-white/[0.08] border-y border-white/[0.08]">
              {BENEFIT_ITEMS.map((item, idx) => {
                const open = openBenefit === idx;
                return (
                  <div key={item.title} className="py-4">
                    <button
                      onClick={() => setOpenBenefit(idx)}
                      className="flex w-full items-center justify-between text-left cursor-pointer"
                    >
                      <span className="font-display text-base font-semibold text-[#F2F2EF]">
                        {item.title}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 text-[#828894] transition-transform duration-300 ${
                          open ? "rotate-180 text-[#A3F7BF]" : ""
                        }`}
                      />
                    </button>
                    <AnimatePresence initial={false}>
                      {open && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.25, ease: EASE_OUT }}
                          className="overflow-hidden"
                        >
                          <p className="pt-2.5 text-xs leading-relaxed text-[#8A909E]">{item.desc}</p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={openBenefit}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.26, ease: EASE_OUT }}
              className="rounded-3xl border border-white/[0.1] bg-[#11141A] p-7"
            >
              <div className="font-mono text-xs text-[#828894]">
                {BENEFIT_ITEMS[openBenefit].title}
              </div>
              <div className="mt-3 font-display text-4xl font-semibold text-[#A3F7BF]">
                {BENEFIT_ITEMS[openBenefit].metric}
              </div>
              <p className="mt-2 text-sm text-[#D6D8DF]">{BENEFIT_ITEMS[openBenefit].detail}</p>
              <div className="mt-6">
                <ProductMockup
                  src={
                    openBenefit % 2 === 0
                      ? "/screenshots/advisor.png"
                      : "/screenshots/portfolio.png"
                  }
                  alt={BENEFIT_ITEMS[openBenefit].title}
                  url="prism.aethereal.top/analytics"
                  tilt="left"
                  onZoom={() =>
                    setZoomShot({
                      src:
                        openBenefit % 2 === 0
                          ? "/screenshots/advisor.png"
                          : "/screenshots/portfolio.png",
                      alt: BENEFIT_ITEMS[openBenefit].title
                    })
                  }
                />
              </div>
            </motion.div>
          </AnimatePresence>
        </section>

        {/* 6. Dual-Row Opposite Infinite Signal Marquee (Saazio Section 06) */}
        <section className="py-12 md:py-16 space-y-4">
          <div
            className="overflow-hidden"
            style={{
              maskImage: "linear-gradient(to right, transparent, black 10%, black 90%, transparent)"
            }}
          >
            <motion.div
              animate={{ x: ["0%", "-50%"] }}
              transition={{ duration: 32, repeat: Infinity, ease: "linear" }}
              className="flex w-max gap-4"
            >
              {[...MARQUEE_ROW_1, ...MARQUEE_ROW_1].map((item, idx) => (
                <div
                  key={`r1-${idx}`}
                  className="flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-[#11141A] px-5 py-3.5 text-xs"
                >
                  <span className="rounded bg-[#A3F7BF]/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#A3F7BF]">
                    {item.tag}
                  </span>
                  <span className="whitespace-nowrap text-[#D6D8DF]">{item.text}</span>
                </div>
              ))}
            </motion.div>
          </div>

          <div
            className="overflow-hidden"
            style={{
              maskImage: "linear-gradient(to right, transparent, black 10%, black 90%, transparent)"
            }}
          >
            <motion.div
              animate={{ x: ["-50%", "0%"] }}
              transition={{ duration: 36, repeat: Infinity, ease: "linear" }}
              className="flex w-max gap-4"
            >
              {[...MARQUEE_ROW_2, ...MARQUEE_ROW_2].map((item, idx) => (
                <div
                  key={`r2-${idx}`}
                  className="flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-[#11141A] px-5 py-3.5 text-xs"
                >
                  <span className="rounded bg-white/[0.07] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#F2F2EF]">
                    {item.tag}
                  </span>
                  <span className="whitespace-nowrap text-[#9EA4B0]">{item.text}</span>
                </div>
              ))}
            </motion.div>
          </div>
        </section>

        {/* 7. 2-Column Comparison Grid (Saazio Section 09) */}
        <section id="compare" className="py-14 md:py-20 lg:py-24 space-y-12">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.5, ease: EASE_OUT }}
            className="mx-auto max-w-[760px] text-center"
          >
            <h2 className="text-balance font-display text-2xl font-medium tracking-tight sm:text-3xl md:text-4xl lg:text-5xl">
              Why traders choose Prism
            </h2>
          </motion.div>

          <div className="grid gap-4 rounded-3xl border border-white/[0.08] bg-[#0F1218] p-4 sm:p-5 md:grid-cols-2">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.5, ease: EASE_OUT }}
              className="p-6 sm:p-8 space-y-6"
            >
              <div className="border-b border-white/[0.08] pb-5 font-display text-xl font-medium text-[#F2F2EF]">
                Other trackers
              </div>
              <ul className="space-y-4 text-sm text-[#8A909E]">
                {[
                  "Static token balance lists with no actionable advice",
                  "No detection for idle assets earning 0% APY",
                  "No cross-exchange perp funding or fee comparison",
                  "No DeFi borrow liquidation stress simulator",
                  "Manual wallet switching across separate tabs"
                ].map((txt) => (
                  <li key={txt} className="flex items-start gap-3">
                    <X className="mt-0.5 h-4 w-4 shrink-0 text-[#6B717D]" />
                    <span>{txt}</span>
                  </li>
                ))}
              </ul>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.5, ease: EASE_OUT }}
              className="rounded-2xl border border-[#A3F7BF]/25 bg-[#101819] p-6 sm:p-8 space-y-6"
              style={{
                backgroundImage:
                  "radial-gradient(ellipse 80% 70% at 90% 10%, rgba(163, 247, 191, 0.16), transparent 70%)"
              }}
            >
              <div className="flex items-center gap-3 border-b border-white/[0.08] pb-5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#A3F7BF]">
                  <svg viewBox="0 0 256 256" className="h-4 w-4" fill="none">
                    <polygon points="44,186 114,48 158,48 88,186" fill="#0B0E11" />
                    <polygon points="98,208 168,70 212,70 142,208" fill="#0B0E11" />
                  </svg>
                </span>
                <span className="font-display text-xl font-medium text-[#F2F2EF]">Prism</span>
              </div>
              <ul className="space-y-4 text-sm text-[#F2F2EF]">
                {[
                  "AI Portfolio Health Score with ranked action items",
                  "Automatic idle yield matching against audited pools",
                  "Live 10-venue perp funding & fee optimizer",
                  "Interactive collateral-drop Health Factor simulator",
                  "Multi-address EVM & Solana bundle with cloud sync"
                ].map((txt) => (
                  <li key={txt} className="flex items-start gap-3">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#A3F7BF]" />
                    <span>{txt}</span>
                  </li>
                ))}
              </ul>
            </motion.div>
          </div>
        </section>

        {/* 8. Numbered FAQ Accordion (Saazio Section 10) */}
        <section id="faq" className="py-14 md:py-20 lg:py-24 space-y-10">
          <h2 className="mx-auto max-w-[760px] text-balance text-center font-display text-2xl font-medium tracking-tight sm:text-3xl md:text-4xl lg:text-5xl">
            Everything you need to know
          </h2>

          <div className="mx-auto max-w-3xl divide-y divide-white/[0.08] border-y border-white/[0.08]">
            {FAQS.map((f, i) => {
              const open = openFaq === i;
              return (
                <div key={f.q} className="py-5">
                  <button
                    onClick={() => setOpenFaq(open ? null : i)}
                    className="flex w-full items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-4">
                      <span className="font-mono text-xs text-[#A3F7BF]">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span className="font-display text-base font-medium text-[#F2F2EF]">
                        {f.q}
                      </span>
                    </div>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#828894] transition-transform duration-300 ${
                        open ? "rotate-180 text-[#A3F7BF]" : ""
                      }`}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {open && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.25, ease: EASE_OUT }}
                        className="overflow-hidden"
                      >
                        <p className="pt-3 pl-9 text-xs leading-relaxed text-[#8A909E]">{f.a}</p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </section>

        {/* 9. Final Concentric Radar Arc CTA (Saazio Section 12) */}
        <section className="relative overflow-hidden py-12 md:py-20 text-center">
          <div className="relative mx-auto flex aspect-[2/1] w-full max-w-3xl items-end justify-center overflow-hidden">
            <svg viewBox="0 0 640 320" className="h-full w-full">
              <line x1="20" y1="319" x2="620" y2="319" stroke="rgba(255,255,255,0.1)" strokeWidth="1" />
              {[30, 60, 90, 120, 150].map((deg) => {
                const rad = (deg * Math.PI) / 180;
                const x2 = 320 + Math.cos(rad) * 290;
                const y2 = 319 - Math.sin(rad) * 290;
                return (
                  <line
                    key={deg}
                    x1="320"
                    y1="319"
                    x2={x2}
                    y2={y2}
                    stroke="rgba(255,255,255,0.07)"
                    strokeWidth="1"
                  />
                );
              })}
              {[285, 225, 165, 105].map((r, idx) => (
                <motion.circle
                  key={r}
                  cx="320"
                  cy="319"
                  r={r}
                  fill="none"
                  stroke="rgba(255, 255, 255, 0.1)"
                  strokeWidth="1"
                  initial={{ opacity: 0, scale: 0.92 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.7, delay: idx * 0.08, ease: EASE_OUT }}
                  style={{ transformOrigin: "320px 319px" }}
                />
              ))}
            </svg>
            <motion.div
              animate={{ scale: [1, 1.04, 1] }}
              transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
              className="absolute bottom-2 flex h-20 w-20 items-center justify-center rounded-3xl border border-[#A3F7BF]/45 bg-[#12221D] shadow-[0_0_50px_rgba(163,247,191,0.25)]"
            >
              <svg viewBox="0 0 256 256" className="h-10 w-10" fill="none">
                <polygon points="44,186 114,48 158,48 88,186" fill="#A3F7BF" />
                <polygon points="98,208 168,70 212,70 142,208" fill="#F2F2EF" />
              </svg>
            </motion.div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.5, ease: EASE_OUT }}
            className="mt-8 space-y-5"
          >
            <h2 className="mx-auto max-w-2xl font-display text-3xl font-medium tracking-tight sm:text-4xl lg:text-5xl">
              Smarter portfolio decisions start here
            </h2>
            <p className="mx-auto max-w-lg text-sm text-[#8A909E] sm:text-base">
              Create a free account or sign in to access your unified portfolio workspace.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                onClick={() => onOpenAuth("register")}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-[#A3F7BF] px-7 text-sm font-semibold text-[#0B0E11] transition-transform duration-200 hover:scale-[1.03] hover:bg-[#8deea9] cursor-pointer"
              >
                Get Started
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={() => onOpenAuth("login")}
                className="inline-flex h-11 items-center rounded-full border border-white/12 bg-[#15181F] px-7 text-sm font-medium text-[#F2F2EF] hover:bg-[#1E232D] cursor-pointer"
              >
                Sign in
              </button>
            </div>
          </motion.div>
        </section>
      </main>

      {/* Aethereal Official Footer */}
      <footer role="contentinfo" className="border-t border-white/[0.08] bg-[#0B0D10] px-6 pb-8 pt-14">
        <div className="mx-auto max-w-[1160px]">
          <div className="flex flex-col justify-between gap-8 md:flex-row md:items-start">
            <div className="space-y-3">
              <a
                href="https://aethereal.top/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2.5"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-[#14171E]">
                  <svg viewBox="0 0 256 256" className="h-3.5 w-3.5" fill="none">
                    <polygon points="44,186 114,48 158,48 88,186" fill="#A3F7BF" />
                    <polygon points="98,208 168,70 212,70 142,208" fill="#F2F2EF" />
                  </svg>
                </span>
                <span className="font-display text-lg font-semibold tracking-tight text-[#F2F2EF]">
                  æthereal
                </span>
              </a>
              <p className="max-w-sm text-xs leading-relaxed text-[#7C828D]">
                An Indonesia-based organization working on AI, data science, blockchain, and
                fintech.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {AETHEREAL_SOCIALS.map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={item.label}
                  title={item.label}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-white/12 bg-[#12151B] text-[#9EA4B0] transition-colors hover:border-[#A3F7BF]/50 hover:text-[#A3F7BF]"
                >
                  {item.svg}
                </a>
              ))}
            </div>
          </div>

          <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-white/[0.08] pt-8 text-xs text-[#6B717D] md:flex-row">
            <span>© 2026 Aethereal. All rights reserved.</span>
            <span>Not financial advice. Do your own research.</span>
          </div>

          <div
            aria-hidden="true"
            className="mt-10 select-none text-center font-display text-[68px] font-bold leading-none tracking-[-0.04em] sm:text-[132px] md:text-[172px] bg-gradient-to-b from-white/20 to-white/[0.02] bg-clip-text text-transparent"
          >
            æthereal
          </div>
        </div>
      </footer>

      {/* Click-to-Zoom Mockup Lightbox */}
      <AnimatePresence>
        {zoomShot && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setZoomShot(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md sm:p-8 cursor-zoom-out"
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              transition={{ duration: 0.22, ease: EASE_OUT }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-h-[90vh] w-full max-w-5xl overflow-hidden rounded-2xl border border-white/15 bg-[#0E1013] shadow-2xl"
            >
              <button
                onClick={() => setZoomShot(null)}
                aria-label="Close preview"
                className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#0B0D10]/90 text-[#F2F2EF] hover:border-[#A3F7BF] hover:text-[#A3F7BF] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
              <img
                src={zoomShot.src}
                alt={zoomShot.alt}
                className="block max-h-[90vh] w-full object-contain"
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Scroll-to-Top Button (Saazio Style) */}
      <AnimatePresence>
        {showTopBtn && (
          <motion.button
            initial={{ opacity: 0, y: 16, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.9 }}
            transition={{ duration: 0.2 }}
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            aria-label="Scroll to top"
            className="fixed bottom-6 right-6 z-50 flex h-11 w-11 items-center justify-center rounded-full border border-[#A3F7BF]/40 bg-[#14171E] text-[#A3F7BF] shadow-xl transition-transform hover:scale-105 hover:bg-[#1C212C] cursor-pointer"
          >
            <ArrowUp className="h-4 w-4" />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
