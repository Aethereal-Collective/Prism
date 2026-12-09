import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Skeleton } from "skullet/react";
import { formatPct } from "@/lib/utils";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

interface PublicData {
  username: string;
  plan: string;
  total_pnl_pct: number;
  holdings: { symbol: string; name: string; pnl_pct: number; weight_pct: number }[];
}

export function PublicProfile({ username, onBack }: { username: string; onBack: () => void }) {
  const [data, setData] = useState<PublicData | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      if (isSupabaseConfigured && supabase) {
        const { data: prof } = await supabase
          .from("profiles")
          .select("username, plan")
          .eq("username", username)
          .maybeSingle();
        if (prof && active) {
          setData({
            username: prof.username,
            plan: prof.plan || "free",
            total_pnl_pct: 0,
            holdings: []
          });
          return;
        }
      }
      try {
        const r = await fetch(`/api/u/${encodeURIComponent(username)}`);
        if (!r.ok) throw new Error("not found");
        const json = await r.json();
        if (active) setData(json);
      } catch {
        if (active) setError(true);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [username]);

  return (
    <div className="min-h-screen bg-[#0E1013] px-6 py-12 text-[#F2F2EF]">
      <div className="mx-auto max-w-xl space-y-6">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm text-[#828894] hover:text-[#F2F2EF] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Prism
        </button>

        {error ? (
          <div className="rounded-2xl border border-white/10 bg-[#12151B] p-8 text-center text-sm text-[#828894]">
            Profile @{username} not found.
          </div>
        ) : (
          <Skeleton loading={!data} id="public-profile" label="Loading profile">
            <div className="rounded-2xl border border-white/10 bg-[#12151B] p-7">
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-5">
                <div>
                  <div className="font-mono text-xs text-[#A3F7BF]">
                    prism.aethereal.top/u/{data?.username || username}
                  </div>
                  <h1 className="mt-1 font-display text-2xl font-semibold">
                    @{data?.username || username}
                  </h1>
                </div>
                <div className="text-right">
                  <div className="text-xs text-[#828894]">Net Return</div>
                  <div
                    className={`font-mono text-2xl font-bold ${
                      (data?.total_pnl_pct ?? 0) >= 0 ? "text-[#A3F7BF]" : "text-[#FF5A52]"
                    }`}
                  >
                    {formatPct(data?.total_pnl_pct ?? 0)}
                  </div>
                </div>
              </div>

              <div className="mt-5 space-y-2.5">
                <div className="text-xs text-[#828894]">
                  Allocation &amp; Performance (Balances Hidden)
                </div>
                {(data?.holdings || []).length === 0 ? (
                  <div className="rounded-xl border border-white/[0.06] bg-[#15181F] px-4 py-6 text-center text-xs text-[#828894]">
                    No public positions shared yet.
                  </div>
                ) : (
                  (data?.holdings || []).map((h) => (
                    <div
                      key={h.symbol}
                      className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-[#15181F] px-4 py-3"
                    >
                      <div>
                        <span className="font-semibold">{h.symbol}</span>
                        <span className="ml-2 text-xs text-[#828894]">{h.name}</span>
                      </div>
                      <div className="flex items-center gap-4 font-mono text-xs">
                        <span className="text-[#828894]">{h.weight_pct}%</span>
                        <span
                          className={
                            h.pnl_pct >= 0
                              ? "font-semibold text-[#A3F7BF]"
                              : "font-semibold text-[#FF5A52]"
                          }
                        >
                          {formatPct(h.pnl_pct)}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </Skeleton>
        )}
      </div>
    </div>
  );
}
