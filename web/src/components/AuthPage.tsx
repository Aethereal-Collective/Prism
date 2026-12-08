import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Eye, EyeOff } from "lucide-react";
import { isSupabaseConfigured, supabase } from "../lib/supabase";

interface UserInfo {
  id: string;
  username: string;
  email: string;
  plan: string;
}

interface Props {
  initialMode?: "login" | "register";
  onBack: () => void;
  onAuthenticated: (token: string, user: UserInfo) => void;
}

export function AuthPage({ initialMode = "login", onBack, onAuthenticated }: Props) {
  const [mode, setMode] = useState<"login" | "register" | "forgot">(initialMode);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  async function submitOAuth(provider: "google" | "github") {
    if (!isSupabaseConfigured || !supabase) {
      setError("OAuth requires active cloud auth configuration.");
      return;
    }
    setError("");
    setNotice("");
    setLoading(true);
    try {
      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: window.location.origin }
      });
      if (oauthErr) setError(oauthErr.message);
    } finally {
      setLoading(false);
    }
  }

  async function submitAuth(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }

    if (mode === "forgot") {
      setLoading(true);
      try {
        if (isSupabaseConfigured && supabase) {
          const { error: resetErr } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
            redirectTo: window.location.origin
          });
          if (resetErr) {
            setError(resetErr.message);
            return;
          }
          setNotice("Password reset link sent. Check your inbox.");
          return;
        }
        setError("Password reset emails require active cloud auth configuration.");
      } finally {
        setLoading(false);
      }
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (mode === "register" && password !== confirmPw) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      if (mode === "login") {
        // Try Prism backend auth first; fall back to cloud auth if not in local store
        try {
          const res = await fetch("/api/auth/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: cleanEmail, password })
          });
          if (res.ok) {
            const data = await res.json();
            onAuthenticated(data.token, data.user);
            return;
          }
          if (!isSupabaseConfigured || !supabase) {
            const data = await res.json().catch(() => ({}));
            setError(data.error || "Invalid email or password.");
            return;
          }
        } catch {
          if (!isSupabaseConfigured || !supabase) {
            setError("Authentication service unavailable.");
            return;
          }
        }

        if (isSupabaseConfigured && supabase) {
          const { data, error: authErr } = await supabase.auth.signInWithPassword({
            email: cleanEmail,
            password
          });
          if (authErr || !data.session || !data.user) {
            setError(authErr?.message || "Invalid email or password.");
            return;
          }
          const uname =
            (data.user.user_metadata?.username as string | undefined) ||
            cleanEmail.split("@")[0].replace(/[^a-zA-Z0-9_-]/g, "");
          onAuthenticated(data.session.access_token, {
            id: data.user.id,
            username: uname,
            email: data.user.email || cleanEmail,
            plan: "free"
          });
          return;
        }
      }

      if (isSupabaseConfigured && supabase) {
        const cleanUser =
          username.trim().replace(/[^a-zA-Z0-9_-]/g, "") ||
          cleanEmail.split("@")[0].replace(/[^a-zA-Z0-9_-]/g, "");
        if (cleanUser.length < 2) {
          setError("Handle must be at least 2 characters.");
          return;
        }
        const { data, error: authErr } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: { data: { username: cleanUser } }
        });
        if (authErr) {
          setError(authErr.message);
          return;
        }
        if (data.user) {
          await supabase.from("profiles").upsert({
            id: data.user.id,
            username: cleanUser,
            email: data.user.email || cleanEmail,
            plan: "free"
          });
        }
        if (!data.session || !data.user) {
          setNotice("Account created. Confirm your email address, then sign in.");
          setMode("login");
          setPassword("");
          setConfirmPw("");
          return;
        }
        onAuthenticated(data.session.access_token, {
          id: data.user.id,
          username: cleanUser,
          email: data.user.email || cleanEmail,
          plan: "free"
        });
        return;
      }

      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), email: cleanEmail, password })
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Authentication failed.");
        return;
      }
      onAuthenticated(data.token, data.user);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-screen bg-[#0B0D10] text-[#F2F2EF] lg:grid-cols-2">
      <div className="hidden flex-col justify-between border-r border-white/[0.08] bg-[#0E1117] p-12 lg:flex">
        <button
          onClick={onBack}
          className="flex w-fit items-center gap-2 text-xs font-medium text-[#828894] transition-colors hover:text-[#F2F2EF] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Prism
        </button>

        <div className="my-auto max-w-lg space-y-6">
          <div className="space-y-3">
            <h2 className="font-display text-3xl font-medium leading-tight tracking-tight text-[#F2F2EF]">
              Track every wallet. Optimize every position.
            </h2>
            <p className="text-sm leading-relaxed text-[#8A909E]">
              Save multiple EVM and Solana addresses, monitor 24h gainers and losers, and compare
              live yield and perpetual funding rates in one workspace.
            </p>
          </div>

          <div className="overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0B0D10] shadow-2xl">
            <img
              src="/screenshots/advisor.png"
              alt="Prism workspace"
              className="block w-full object-cover object-top"
            />
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-[#6B717D]">
          <span>æthereal</span>
          <span>© 2026 Aethereal</span>
        </div>
      </div>

      <div className="flex flex-col justify-center px-6 py-12 sm:px-12">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="mx-auto w-full max-w-sm space-y-6"
        >
          <button
            onClick={onBack}
            className="flex items-center gap-2 text-xs text-[#828894] hover:text-[#F2F2EF] lg:hidden cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </button>

          <div className="space-y-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#14171E]">
              <svg viewBox="0 0 256 256" className="h-4.5 w-4.5" fill="none">
                <polygon points="44,186 114,48 158,48 88,186" fill="#A3F7BF" />
                <polygon points="98,208 168,70 212,70 142,208" fill="#F2F2EF" />
              </svg>
            </div>
            <h1 className="font-display text-2xl font-semibold tracking-tight">
              {mode === "login"
                ? "Sign in to Prism"
                : mode === "register"
                  ? "Create your account"
                  : "Reset your password"}
            </h1>
            <p className="text-xs text-[#828894]">
              {mode === "login"
                ? "Sign in with your email and password."
                : mode === "register"
                  ? "Sync your saved addresses and alerts across devices."
                  : "Enter your account email to receive a reset link."}
            </p>
          </div>

          {mode !== "forgot" && (
            <div className="flex gap-1 rounded-xl border border-white/[0.08] bg-[#12151B] p-1">
              {(["login", "register"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setMode(m);
                    setError("");
                    setNotice("");
                  }}
                  className={`flex-1 rounded-lg py-2 text-xs font-medium transition-colors cursor-pointer ${
                    mode === m
                      ? "bg-[#A3F7BF] font-semibold text-[#0B0E11]"
                      : "text-[#828894] hover:text-[#F2F2EF]"
                  }`}
                >
                  {m === "login" ? "Sign In" : "Create Account"}
                </button>
              ))}
            </div>
          )}

          {mode !== "forgot" && isSupabaseConfigured && import.meta.env.VITE_ENABLE_OAUTH === "true" && (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => submitOAuth("google")}
                  className="flex h-10 items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#12151B] text-xs font-medium text-[#F2F2EF] transition-colors hover:border-white/20 hover:bg-[#191D26] cursor-pointer"
                >
                  Google
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => submitOAuth("github")}
                  className="flex h-10 items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#12151B] text-xs font-medium text-[#F2F2EF] transition-colors hover:border-white/20 hover:bg-[#191D26] cursor-pointer"
                >
                  GitHub
                </button>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-[#6B717D]">
                <div className="h-px flex-1 bg-white/[0.08]" />
                <span>or with email</span>
                <div className="h-px flex-1 bg-white/[0.08]" />
              </div>
            </>
          )}

          <form onSubmit={submitAuth} className="space-y-4">
            {mode === "register" && (
              <div className="space-y-1">
                <label className="text-xs font-medium text-[#D6D8DF]">Handle</label>
                <div className="flex items-center rounded-xl border border-white/10 bg-[#12151B] px-3.5 focus-within:border-[#A3F7BF]/50">
                  <span className="font-mono text-xs text-[#7C828D]">prism.aethereal.top/u/</span>
                  <input
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="yourname"
                    autoComplete="username"
                    className="h-10 w-full bg-transparent pl-1 font-mono text-xs text-[#F2F2EF] focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-medium text-[#D6D8DF]">Email</label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.com"
                className="h-10 w-full rounded-xl border border-white/10 bg-[#12151B] px-3.5 text-sm text-[#F2F2EF] focus:border-[#A3F7BF]/50 focus:outline-none"
              />
            </div>

            {mode !== "forgot" && (
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-[#D6D8DF]">Password</label>
                  {mode === "login" && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode("forgot");
                        setError("");
                        setNotice("");
                      }}
                      className="text-[11px] text-[#828894] hover:text-[#A3F7BF] cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    type={showPw ? "text" : "password"}
                    required
                    minLength={6}
                    autoComplete={mode === "login" ? "current-password" : "new-password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="h-10 w-full rounded-xl border border-white/10 bg-[#12151B] pl-3.5 pr-10 text-sm text-[#F2F2EF] focus:border-[#A3F7BF]/50 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    aria-label={showPw ? "Hide password" : "Show password"}
                    className="absolute right-3 top-2.5 text-[#828894] hover:text-[#F2F2EF] cursor-pointer"
                  >
                    {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            )}

            {mode === "register" && (
              <div className="space-y-1">
                <label className="text-xs font-medium text-[#D6D8DF]">Confirm Password</label>
                <input
                  type={showPw ? "text" : "password"}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={confirmPw}
                  onChange={(e) => setConfirmPw(e.target.value)}
                  placeholder="Repeat password"
                  className="h-10 w-full rounded-xl border border-white/10 bg-[#12151B] px-3.5 text-sm text-[#F2F2EF] focus:border-[#A3F7BF]/50 focus:outline-none"
                />
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-[#FF5A52]/30 bg-[#FF5A52]/10 px-3.5 py-2.5 text-xs text-[#FF5A52]">
                {error}
              </div>
            )}

            {notice && (
              <div className="rounded-xl border border-[#A3F7BF]/30 bg-[#A3F7BF]/10 px-3.5 py-2.5 text-xs text-[#A3F7BF]">
                {notice}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#A3F7BF] text-sm font-semibold text-[#0B0E11] transition-colors hover:bg-[#8deea9] disabled:opacity-50 cursor-pointer"
            >
              {loading
                ? "Please wait..."
                : mode === "login"
                  ? "Sign in"
                  : mode === "register"
                    ? "Create account"
                    : "Send reset link"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {mode === "forgot" && (
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError("");
                setNotice("");
              }}
              className="w-full text-center text-xs text-[#828894] hover:text-[#F2F2EF] cursor-pointer"
            >
              Back to Sign In
            </button>
          )}
        </motion.div>
      </div>
    </div>
  );
}
