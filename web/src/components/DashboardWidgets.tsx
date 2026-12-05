import { useMemo } from "react";

export function MiniAreaSpark({
  color = "#6d5dfc",
  points = [18, 22, 19, 28, 25, 34, 31, 42]
}: {
  color?: string;
  points?: number[];
}) {
  const w = 92;
  const h = 34;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const coords = points.map((v, i) => {
    const x = (i / (points.length - 1)) * w;
    const y = h - 4 - ((v - min) / span) * (h - 8);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const areaPath = `M0,${h} L${coords.join(" L")} L${w},${h} Z`;
  const gradId = `sp_${color.replace("#", "")}`;

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} fill="none">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.22" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <polyline
        points={coords.join(" ")}
        stroke={color}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ProgressRing({ pct, color = "#6d5dfc" }: { pct: number; color?: string }) {
  const r = 18;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, pct));
  const offset = c - (clamped / 100) * c;
  return (
    <svg width="46" height="46" viewBox="0 0 46 46" className="-rotate-90">
      <circle cx="23" cy="23" r={r} stroke="rgba(0,0,0,0.08)" strokeWidth="4.5" fill="none" />
      <circle
        cx="23"
        cy="23"
        r={r}
        stroke={color}
        strokeWidth="4.5"
        strokeDasharray={c}
        strokeDashoffset={offset}
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

export function MainAreaChart({
  series,
  baseline,
  showBaseline,
  labels
}: {
  series: number[];
  baseline: number[];
  showBaseline: boolean;
  labels: string[];
}) {
  const w = 720;
  const h = 235;
  const padL = 44;
  const padR = 14;
  const padT = 18;
  const padB = 26;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;

  const allVals = showBaseline ? [...series, ...baseline] : series;
  const min = Math.min(...allVals) * 0.96;
  const max = Math.max(...allVals) * 1.03 || 1;
  const span = max - min || 1;

  const toXY = (arr: number[]) =>
    arr.map((v, i) => ({
      x: padL + (i / (arr.length - 1)) * innerW,
      y: padT + innerH - ((v - min) / span) * innerH
    }));

  const pts = toXY(series);
  const basePts = toXY(baseline);
  const lineStr = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const baseStr = basePts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const areaStr = `M${pts[0].x.toFixed(1)},${padT + innerH} L${lineStr.replace(/ /g, " L")} L${pts[pts.length - 1].x.toFixed(1)},${padT + innerH} Z`;
  const last = pts[pts.length - 1];

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-[235px] w-full">
      <defs>
        <linearGradient id="mainAreaGradDark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#A3F7BF" stopOpacity="0.26" />
          <stop offset="100%" stopColor="#A3F7BF" stopOpacity="0" />
        </linearGradient>
      </defs>

      {[0, 0.25, 0.5, 0.75, 1].map((t, i) => {
        const y = padT + innerH * (1 - t);
        const val = min + span * t;
        return (
          <g key={i}>
            <line
              x1={padL}
              y1={y}
              x2={w - padR}
              y2={y}
              stroke="rgba(255,255,255,0.06)"
              strokeWidth="1"
            />
            <text
              x={padL - 8}
              y={y + 3}
              textAnchor="end"
              fill="#7C828D"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
            >
              {val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val.toFixed(0)}
            </text>
          </g>
        );
      })}

      {showBaseline && (
        <polyline
          points={baseStr}
          fill="none"
          stroke="rgba(255,255,255,0.28)"
          strokeWidth="1.5"
          strokeDasharray="4 4"
        />
      )}

      <path d={areaStr} fill="url(#mainAreaGradDark)" />
      <polyline
        points={lineStr}
        fill="none"
        stroke="#A3F7BF"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      <circle cx={last.x} cy={last.y} r="7" fill="#A3F7BF" fillOpacity="0.2" />
      <circle cx={last.x} cy={last.y} r="3.5" fill="#A3F7BF" />

      {labels.map((lbl, idx) => {
        const x = padL + (idx / (labels.length - 1)) * innerW;
        return (
          <text
            key={lbl}
            x={x}
            y={h - 6}
            textAnchor="middle"
            fill="#7C828D"
            fontSize="10"
            fontFamily="JetBrains Mono, monospace"
          >
            {lbl}
          </text>
        );
      })}
    </svg>
  );
}

export function DonutChart({
  segments,
  centerLabel,
  centerSub
}: {
  segments: { label: string; pct: number; color: string }[];
  centerLabel: string;
  centerSub: string;
}) {
  const r = 46;
  const c = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className="flex items-center gap-6">
      <div className="relative h-[120px] w-[120px] shrink-0">
        <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
          <circle cx="60" cy="60" r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="14" />
          {segments.map((seg) => {
            const len = (seg.pct / 100) * c;
            const el = (
              <circle
                key={seg.label}
                cx="60"
                cy="60"
                r={r}
                fill="none"
                stroke={seg.color}
                strokeWidth="14"
                strokeDasharray={`${Math.max(0, len - 2)} ${c}`}
                strokeDashoffset={-offset}
              />
            );
            offset += len;
            return el;
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-mono text-sm font-semibold text-[#F2F2EF]">{centerLabel}</span>
          <span className="text-[10px] text-[#7C828D]">{centerSub}</span>
        </div>
      </div>

      <div className="flex-1 space-y-2">
        {segments.map((seg) => (
          <div key={seg.label} className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-2 text-[#D6D8DF]">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: seg.color }} />
              {seg.label}
            </span>
            <span className="font-mono text-[#828894]">{seg.pct.toFixed(0)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ActivityHeatmap() {
  const cells = useMemo(() => {
    const out: number[] = [];
    for (let i = 0; i < 20 * 7; i++) {
      const v = (i * 17 + (i % 7) * 11) % 10;
      out.push(v < 3 ? 0 : v < 5 ? 1 : v < 7 ? 2 : v < 9 ? 3 : 4);
    }
    return out;
  }, []);

  const shades = [
    "bg-black/[0.04]",
    "bg-[#6d5dfc]/20",
    "bg-[#6d5dfc]/45",
    "bg-[#6d5dfc]/70",
    "bg-[#6d5dfc]"
  ];

  return (
    <div className="grid grid-cols-20 gap-[3px]">
      {cells.map((lvl, idx) => (
        <div
          key={idx}
          className={`aspect-square rounded-[3px] transition-transform hover:scale-125 ${shades[lvl]}`}
        />
      ))}
    </div>
  );
}
