"use client";

import { useMemo, useState } from "react";
import {
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Segmented } from "@/components/smartcube/Segmented";
import { DNF, formatCs } from "@/lib/cubing";
import { chartColors } from "@/lib/chartTheme";
import { useTheme, type Theme } from "@/lib/useTheme";
import {
  dayLabel,
  inRange,
  progressHeadline,
  sessionsFor,
  solvePoints,
  type DrillEvent,
  type DrillId,
  type DrillRange,
  type DrillSolve,
} from "@/lib/trainer/drills";


/** Each drill's line colour, readable on the theme's background (the sticker colours aren't, on dark). */
const MARK: Record<Theme, Record<DrillId, string>> = {
  dark: { cross: "#5B9BFF", f2l: "#2FD07A", xf2l: "#3FD2CF", pll: "#FF5A72", ll: "#FFD500" },
  light: { cross: "#0051BA", f2l: "#00843D", xf2l: "#00757A", pll: "#C41E3A", ll: "#A88600" },
};

export const drillMark = (theme: Theme, drill: DrillId) => MARK[theme][drill];

function remembered<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  try {
    const value = localStorage.getItem(key);
    return allowed.includes(value as T) ? (value as T) : fallback;
  } catch {
    return fallback;
  }
}

function remember(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Not remembered in private mode.
  }
}

export function DrillProgress({
  solves,
  eventId,
  drill,
  target,
}: {
  solves: readonly DrillSolve[];
  eventId: DrillEvent;
  drill: DrillId;
  target: number | null;
}) {
  const { theme } = useTheme();
  const [range, setRange] = useState<DrillRange>(() => remembered("cubeverse.trainer.range", ["7", "30", "all"], "all"));

  const sessions = useMemo(() => sessionsFor(solves, eventId, drill), [solves, eventId, drill]);
  const ranged = useMemo(() => inRange(sessions, range), [sessions, range]);
  const head = progressHeadline(ranged, drill, eventId, target, range);
  const { points } = useMemo(() => solvePoints(sessions, range), [sessions, range]);
  const colour = drillMark(theme, drill);

  return (
    <section className="mt-8" aria-labelledby="drill-progress-title">
      <h2 id="drill-progress-title" className="font-display text-xl font-extrabold text-token text-balance">
        {head.title}
      </h2>
      <p className="mt-1 text-sm text-token-muted">{head.subtitle}</p>

      <div className="mt-3 w-full sm:w-72">
          <Segmented
            label="Time range"
            size="sm"
            value={range}
            onChange={(v) => {
              setRange(v);
              remember("cubeverse.trainer.range", v);
            }}
            options={[
              { value: "7", label: "7 days" },
              { value: "30", label: "30 days" },
              { value: "all", label: "All time" },
            ]}
          />
      </div>

      <div className="surface mt-4 min-w-0 p-3">
        <SolvesChart points={points} target={target} colour={colour} theme={theme} />
        <Legend colour={colour} />
      </div>
    </section>
  );
}


const CHART_H = 260;

/** Low and high for the y axis: the target always shows, and the slowest 5% don't flatten the rest. */
function yDomain(values: number[], target: number | null): [number, number] {
  const sorted = [...values].sort((a, b) => a - b);
  const q95 = sorted[Math.floor((sorted.length - 1) * 0.95)] ?? 0;
  let lo = Math.min(sorted[0] ?? 0, target ?? Infinity);
  let hi = Math.max(q95, target ?? 0);
  const pad = Math.max((hi - lo) * 0.1, hi * 0.06, 10);
  lo = Math.max(0, lo - pad);
  hi += pad;
  return [Math.floor(lo), Math.ceil(hi)];
}

function Empty({ text }: { text: string }) {
  return (
    <div className="flex items-center justify-center text-sm text-token-muted" style={{ height: CHART_H }}>
      {text}
    </div>
  );
}

function TargetLine({ target, theme }: { target: number | null; theme: Theme }) {
  if (target === null) return null;
  const colour = theme === "light" ? "#1A1208" : "#F5EFE3";
  return (
    <ReferenceLine
      y={target}
      stroke={colour}
      strokeDasharray="6 5"
      strokeWidth={1.5}
      ifOverflow="extendDomain"
      label={{ value: `target ${formatCs(target)}s`, position: "insideBottomRight", fill: colour, fontSize: 11 }}
    />
  );
}

function SolvesChart({
  points,
  target,
  colour,
  theme,
}: {
  points: ReturnType<typeof solvePoints>["points"];
  target: number | null;
  colour: string;
  theme: Theme;
}) {
  const cc = chartColors(theme);
  const data = points.map((p) => ({
    n: p.index + 1,
    date: p.date,
    time: p.time === DNF ? null : p.time,
    rolling: p.rolling,
    pb: p.isPb && p.time !== DNF ? p.time : null,
  }));
  const finite = data.map((d) => d.time).filter((t): t is number => t !== null);
  if (!finite.length) return <Empty text="No solves in this range yet" />;
  const domain = yDomain([...finite, ...data.map((d) => d.rolling).filter((r): r is number => r !== null)], target);
  // A tick at the first solve of each day, thinned so labels don't collide.
  const dayStarts = data.filter((d, i) => i === 0 || d.date !== data[i - 1].date).map((d) => d.n);
  const step = Math.ceil(dayStarts.length / 4);
  const ticks = dayStarts.filter((_, i) => i % step === 0);
  const dateOf = (n: number) => data[n - 1]?.date;
  const ink = theme === "light" ? "#1A1208" : "#F5EFE3";

  return (
    <ResponsiveContainer width="100%" height={CHART_H}>
      <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <XAxis
          dataKey="n"
          type="number"
          domain={[1, Math.max(2, data.length)]}
          ticks={ticks}
          tickFormatter={(n: number) => (dateOf(n) ? dayLabel(dateOf(n)!) : "")}
          tick={{ fontSize: 10, fill: cc.tick }}
          axisLine={{ stroke: cc.axis }}
          tickLine={false}
        />
        <YAxis
          domain={domain}
          allowDataOverflow
          tickFormatter={(v: number) => formatCs(v)}
          tick={{ fontSize: 10, fill: cc.tick }}
          axisLine={{ stroke: cc.axis }}
          tickLine={false}
          width={44}
        />
        <Tooltip
          cursor={false}
          content={({ active, payload }) => {
            const row = active ? (payload?.[0]?.payload as (typeof data)[number] | undefined) : undefined;
            if (!row) return null;
            return (
              <div style={{ background: cc.tooltipBg, border: cc.tooltipBorder, color: cc.tooltipText }} className="rounded-lg px-2.5 py-1.5 text-xs">
                <div className="font-semibold">
                  Solve {row.n} · {dayLabel(row.date)}
                </div>
                <div>{row.time === null ? "DNF" : `${formatCs(row.time)}s`}</div>
                {row.rolling !== null && <div>Rolling {formatCs(row.rolling)}s</div>}
              </div>
            );
          }}
        />
        <TargetLine target={target} theme={theme} />
        <Scatter dataKey="time" name="Solve" fill={colour} fillOpacity={0.45} shape="circle" isAnimationActive={false} />
        <Line dataKey="rolling" name="Rolling" stroke={colour} strokeWidth={3} dot={false} connectNulls isAnimationActive={false} />
        <Scatter dataKey="pb" name="Personal best" fill={ink} shape="circle" isAnimationActive={false} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

function Legend({ colour }: { colour: string }) {
  const dot = (style: React.CSSProperties) => (
    <i aria-hidden className="mr-1.5 inline-block size-3 rounded-full align-[-1px]" style={style} />
  );
  return (
    <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-token-muted">
      <span>{dot({ background: colour, opacity: 0.45 })}Each solve</span>
      <span>{dot({ background: colour })}Rolling average</span>
      <span>{dot({ background: "var(--kid-fg)" })}New personal best</span>
      <span>Dashed line: target</span>
    </p>
  );
}
