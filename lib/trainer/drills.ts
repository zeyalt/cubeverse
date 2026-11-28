/**
 * 3x3 and 3x3 OH drill trainer: pure logic, no React, no Supabase.
 *
 * Ported from the "Cube Targeted Practice" artifact. Its rules are kept on purpose where they
 * differ from the Practice tab's, because they are what Zayyan's existing numbers were measured
 * with:
 * - A **session** is one drill on one day.
 * - A session's **average** drops the best and worst 5% (at least one each) once there are five
 *   or more solves, and ignores DNFs, like a long WCA-style trimmed mean.
 * - **Ao5 / Ao12** are the WCA ones (`aoN` in `lib/cubing.ts`): a DNF counts as the worst time.
 *
 * All times are integer centiseconds, as everywhere else in Cubeverse. `DNF` (-1) marks a DNF.
 */

import { DNF, aoN, effectiveTime, formatCs } from "../cubing";

export type DrillEvent = "333" | "333oh";
export type DrillId = "cross" | "f2l" | "xf2l" | "pll" | "ll";
export type DrillPenalty = "none" | "plus2" | "dnf";

export const DRILL_EVENTS: { value: DrillEvent; label: string }[] = [
  { value: "333", label: "3x3" },
  { value: "333oh", label: "3x3 OH" },
];

export interface DrillDef {
  id: DrillId;
  name: string;
  /** What to time, shown under the timer. */
  hint: string;
  /** Sticker colour of the drill's tab, card and chart. */
  color: string;
  /** For a combined drill, the two drills it is made of. */
  parts?: [DrillId, DrillId];
}

export const DRILLS: DrillDef[] = [
  { id: "cross", name: "Cross", color: "#0051BA", hint: "Time the cross only." },
  {
    id: "f2l",
    name: "F2L",
    color: "#009B48",
    hint: "Solve the cross untimed, then time all four pairs without stopping.",
  },
  {
    id: "xf2l",
    name: "Cross + F2L",
    color: "#00757A",
    parts: ["cross", "f2l"],
    hint: "Time from the first move until the last F2L pair is in.",
  },
  {
    id: "pll",
    name: "PLL",
    color: "#C41E3A",
    hint: "Do all 21 PLLs in the order shown, timed as one solve. A new order appears after every solve.",
  },
  {
    id: "ll",
    name: "OLL + PLL",
    color: "#E0B000",
    hint: "Solve F2L untimed, then time OLL and PLL in one go, AUF included.",
  },
];

export const DRILL_BY_ID = Object.fromEntries(DRILLS.map((d) => [d.id, d])) as Record<DrillId, DrillDef>;

export const isDrillId = (value: unknown): value is DrillId =>
  typeof value === "string" && value in DRILL_BY_ID;
export const isDrillEvent = (value: unknown): value is DrillEvent => value === "333" || value === "333oh";

export const PLL_CASES = [
  "Aa", "Ab", "E", "F", "Ga", "Gb", "Gc", "Gd", "H", "Ja", "Jb",
  "Na", "Nb", "Ra", "Rb", "T", "Ua", "Ub", "V", "Y", "Z",
] as const;

export function shufflePll(random: () => number = Math.random): string[] {
  const order: string[] = [...PLL_CASES];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/* ---------- targets ---------- */

/** Stored in `trainer_progress` under this key, one record per cuber. */
export const DRILL_TRAINER_KEY = "drills";

export type DrillTargets = Record<DrillEvent, Record<DrillId, number | null>>;

export const DEFAULT_DRILL_TARGETS: DrillTargets = {
  "333": { cross: 150, f2l: 900, xf2l: 1050, pll: 4500, ll: 350 },
  "333oh": { cross: 250, f2l: 1500, xf2l: 1750, pll: 7500, ll: 600 },
};

/**
 * Read a stored targets record, falling back to the defaults field by field.
 *
 * A PLL target under 15 s is a leftover from when the PLL drill timed a single case; one solve is
 * now all 21, so such a target is replaced by the default, as the artifact did.
 */
export function normalizeDrillTargets(raw: unknown): DrillTargets {
  const out: DrillTargets = {
    "333": { ...DEFAULT_DRILL_TARGETS["333"] },
    "333oh": { ...DEFAULT_DRILL_TARGETS["333oh"] },
  };
  const saved = raw !== null && typeof raw === "object" ? (raw as Record<string, unknown>) : null;
  if (!saved) return out;
  for (const event of ["333", "333oh"] as const) {
    const row = saved[event];
    if (!row || typeof row !== "object") continue;
    for (const drill of DRILLS) {
      const value = (row as Record<string, unknown>)[drill.id];
      if (value === null) out[event][drill.id] = null;
      else if (typeof value === "number" && Number.isFinite(value) && value > 0) {
        out[event][drill.id] = Math.round(value);
      }
    }
    const pll = out[event].pll;
    if (pll !== null && pll < 1500) out[event].pll = DEFAULT_DRILL_TARGETS[event].pll;
  }
  return out;
}

/** The parts of a combined drill, summed: "parts: 10.50s". `null` if either part has no target. */
export function partsTarget(targets: DrillTargets, event: DrillEvent, drill: DrillId): number | null {
  const parts = DRILL_BY_ID[drill].parts;
  if (!parts) return null;
  const [a, b] = parts.map((p) => targets[event][p]);
  return a !== null && b !== null ? a + b : null;
}

/* ---------- solves ---------- */

export interface DrillDetails {
  /** Cross: move count. */
  moves?: number | null;
  /** Cross, Cross + F2L: planned the whole cross before starting. */
  planned?: boolean;
  /** F2L, Cross + F2L: pauses during the solve. */
  pauses?: number | null;
  /** PLL, OLL + PLL: a mistake, or had to redo an algorithm. */
  mistake?: boolean;
  /** PLL: the 21-case order this solve was done in. */
  pllOrder?: string[];
}

export interface DrillSolve {
  /** The idempotency key: stable from the moment the solve is timed, before and after syncing. */
  id: string;
  cuberId: string;
  eventId: DrillEvent;
  drill: DrillId;
  timeCs: number;
  penalty: DrillPenalty;
  details: DrillDetails;
  /** Local calendar day, `YYYY-MM-DD`. Which session the solve belongs to; editable. */
  sessionDate: string;
  /** When it was timed. Orders solves within a day. */
  solvedAt: string;
  /** Bumped on every edit, so the newest version of a solve wins when the queue flushes. */
  updatedAt: string;
}

export const effective = (solve: Pick<DrillSolve, "timeCs" | "penalty">): number =>
  effectiveTime(solve.timeCs, solve.penalty);

/** `YYYY-MM-DD` in local time — the day the cuber experienced, not the UTC one. */
export function localDate(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export const byTime = (a: DrillSolve, b: DrillSolve) => a.solvedAt.localeCompare(b.solvedAt);

export interface DrillSession {
  /** `event|drill|date`. */
  key: string;
  date: string;
  eventId: DrillEvent;
  drill: DrillId;
  /** Oldest first. */
  solves: DrillSolve[];
}

/** One drill's sessions, oldest day first. */
export function sessionsFor(solves: readonly DrillSolve[], eventId: DrillEvent, drill: DrillId): DrillSession[] {
  const byDate = new Map<string, DrillSolve[]>();
  for (const solve of solves) {
    if (solve.eventId !== eventId || solve.drill !== drill) continue;
    const list = byDate.get(solve.sessionDate) ?? [];
    list.push(solve);
    byDate.set(solve.sessionDate, list);
  }
  return [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, list]) => ({
      key: `${eventId}|${drill}|${date}`,
      date,
      eventId,
      drill,
      solves: list.sort(byTime),
    }));
}

/* ---------- averages ---------- */

const finiteTimes = (solves: readonly DrillSolve[]) => solves.map(effective).filter((t) => t !== DNF);

export function mean(values: readonly number[]): number | null {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
}

/** Population standard deviation, in centiseconds. */
export function sd(values: readonly number[]): number | null {
  if (values.length < 2) return null;
  const m = mean(values)!;
  return Math.sqrt(mean(values.map((v) => (v - m) ** 2))!);
}

/**
 * The artifact's average: under five times, the plain mean; from five, drop the best and worst
 * 5% (at least one each). A DNF sorts as the worst time; one left after trimming makes it a DNF.
 */
export function trimmedAverage(times: readonly number[]): number | null {
  if (!times.length) return null;
  if (times.length < 5) return times.includes(DNF) ? DNF : Math.round(mean(times)!);
  const sorted = [...times].sort((a, b) => (a === DNF ? 1 : b === DNF ? -1 : a - b));
  const k = Math.max(1, Math.ceil(times.length * 0.05));
  const middle = sorted.slice(k, sorted.length - k);
  return middle.includes(DNF) ? DNF : Math.round(mean(middle)!);
}

/** A session's average: the trimmed average of its successful solves. */
export const sessionAverage = (session: DrillSession) => trimmedAverage(finiteTimes(session.solves));

export const bestOf = (times: readonly number[]): number | null => {
  const ok = times.filter((t) => t !== DNF);
  return ok.length ? Math.min(...ok) : null;
};

/** WCA average of the last `n` times, or `null` until there are `n`. */
export function lastAo(times: readonly number[], n: number): number | null {
  return times.length >= n ? aoN(times.slice(-n)) : null;
}

export interface DrillStats {
  /** Every solve of the drill, all time. */
  count: number;
  /** Best single, all time. */
  best: number | null;
  /** The latest five and twelve solves, across days. */
  ao5: number | null;
  ao12: number | null;
  /** Today's session average, or the most recent session's when today has none. */
  average: number | null;
  /** The day `average` is from; `null` until there's a session. */
  averageDate: string | null;
}

/** The stats tiles beside the timer: one drill's whole history, with the latest session's average. */
export function drillStats(solves: readonly DrillSolve[]): DrillStats {
  const ordered = [...solves].sort((a, b) => a.sessionDate.localeCompare(b.sessionDate) || byTime(a, b));
  const times = ordered.map(effective);
  const latestDate = ordered.at(-1)?.sessionDate ?? null;
  const latest = ordered.filter((s) => s.sessionDate === latestDate);
  return {
    count: times.length,
    best: bestOf(times),
    ao5: lastAo(times, 5),
    ao12: lastAo(times, 12),
    average: latest.length ? trimmedAverage(finiteTimes(latest)) : null,
    averageDate: latestDate,
  };
}

/** Best time across every earlier solve of this drill — the bar a new solve must beat for a PB. */
export function personalBest(solves: readonly DrillSolve[]): number | null {
  return bestOf(solves.map(effective));
}

/* ---------- progress ---------- */

export type DrillRange = "7" | "30" | "all";

/** Sessions on or after the range's first day (today counts as day one). */
export function inRange(sessions: readonly DrillSession[], range: DrillRange, today = new Date()): DrillSession[] {
  if (range === "all") return [...sessions];
  const cut = new Date(today);
  cut.setDate(cut.getDate() - Number(range) + 1);
  const from = localDate(cut);
  return sessions.filter((s) => s.date >= from);
}

export interface SolvePoint {
  index: number;
  date: string;
  /** Effective time, `DNF` for a DNF. */
  time: number;
  /** Set when this solve beat every earlier one of the drill, in or out of range. */
  isPb: boolean;
  /** Rolling average of the last `window` points, `null` until there are enough. */
  rolling: number | null;
}

/** "Every solve" chart: every solve in range, with a rolling ao5 (ao12 once there are 36). */
export function solvePoints(
  sessions: readonly DrillSession[],
  range: DrillRange,
  today = new Date()
): { points: SolvePoint[]; window: number } {
  const shown = new Set(inRange(sessions, range, today).map((s) => s.key));
  let pb = Infinity;
  const points: SolvePoint[] = [];
  for (const session of sessions) {
    for (const solve of session.solves) {
      const time = effective(solve);
      const isPb = time !== DNF && time < pb;
      if (isPb) pb = time;
      if (shown.has(session.key)) points.push({ index: points.length, date: session.date, time, isPb, rolling: null });
    }
  }
  const window = points.length >= 36 ? 12 : 5;
  points.forEach((point, i) => {
    if (i < window - 1) return;
    const avg = trimmedAverage(points.slice(i - window + 1, i + 1).map((p) => p.time));
    point.rolling = avg === DNF ? null : avg;
  });
  return { points, window };
}

const dayLabel = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

export { dayLabel };

/** The progress heading and its subtitle. */
export function progressHeadline(
  sessions: readonly DrillSession[],
  drill: DrillId,
  eventId: DrillEvent,
  target: number | null,
  range: DrillRange
): { title: string; subtitle: string } {
  const name = `${eventId === "333oh" ? "OH " : ""}${DRILL_BY_ID[drill].name}`;
  if (sessions.length >= 2) {
    const first = sessionAverage(sessions[0]);
    const last = sessionAverage(sessions[sessions.length - 1]);
    if (first !== null && last !== null && first !== DNF && last !== DNF) {
      const diff = last - first;
      const gap =
        target === null
          ? "."
          : last <= target
            ? `, under the ${formatCs(target)}s target.`
            : `, ${formatCs(last - target)}s off the ${formatCs(target)}s target.`;
      return {
        title: `${name} average ${diff <= 0 ? "down" : "up"} ${formatCs(Math.abs(diff))}s since ${dayLabel(sessions[0].date)}`,
        subtitle: `Latest day ${formatCs(last)}s across ${sessions.length} days of practice${gap}`,
      };
    }
  }
  return {
    title: `${name} progress`,
    subtitle: sessions.length
      ? "One day of practice in this range so far."
      : range === "all"
        ? "Solves save automatically. Your chart appears after the first solve."
        : "No practice in this range yet.",
  };
}

/* ---------- at a glance ---------- */

export interface DrillCard {
  drill: DrillId;
  latest: number | null;
  /** Latest session average minus the first; negative is faster. */
  change: number | null;
  pb: number | null;
  /** Session averages, oldest first, for the sparkline. */
  trend: number[];
}

export function drillCard(solves: readonly DrillSolve[], eventId: DrillEvent, drill: DrillId): DrillCard {
  const sessions = sessionsFor(solves, eventId, drill);
  const trend = sessions.map(sessionAverage).filter((v): v is number => v !== null && v !== DNF);
  return {
    drill,
    latest: trend.at(-1) ?? null,
    change: trend.length > 1 ? trend[trend.length - 1] - trend[0] : null,
    pb: bestOf(sessions.flatMap((s) => s.solves.map(effective))),
    trend,
  };
}

/* ---------- export ---------- */

const csvCell = (value: string | number | null | undefined) =>
  value === null || value === undefined ? "" : String(value).replace(/[,\n"]/g, " ");

/** Every drill solve as CSV, one row per solve, in date order. One cuber's data, so no name column. */
export function drillCsv(solves: readonly DrillSolve[]): string {
  const rows = ["date,event,drill,solve,time,penalty,moves,planned,pauses,mistake,pll_order"];
  const label = Object.fromEntries(DRILL_EVENTS.map((e) => [e.value, e.label]));
  const sessions = DRILL_EVENTS.flatMap((e) => DRILLS.flatMap((d) => sessionsFor(solves, e.value, d.id))).sort(
    (a, b) => a.date.localeCompare(b.date)
  );
  for (const session of sessions) {
    session.solves.forEach((solve, i) => {
      rows.push(
        [
          session.date,
          label[session.eventId],
          session.drill,
          i + 1,
          (solve.timeCs / 100).toFixed(2),
          solve.penalty === "dnf" ? "DNF" : solve.penalty === "plus2" ? "+2" : "",
          csvCell(solve.details.moves),
          solve.details.planned === undefined ? "" : solve.details.planned ? 1 : 0,
          csvCell(solve.details.pauses),
          solve.details.mistake === undefined ? "" : solve.details.mistake ? 1 : 0,
          solve.details.pllOrder ? solve.details.pllOrder.join(" ") : "",
        ].join(",")
      );
    });
  }
  return rows.join("\n");
}
