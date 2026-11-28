import { describe, expect, it } from "vitest";
import { DNF } from "../cubing";
import {
  DEFAULT_DRILL_TARGETS,
  PLL_CASES,
  drillStats,
  drillCard,
  drillCsv,
  inRange,
  normalizeDrillTargets,
  partsTarget,
  progressHeadline,
  sessionAverage,
  sessionsFor,
  shufflePll,
  solvePoints,
  trimmedAverage,
  type DrillId,
  type DrillPenalty,
  type DrillSolve,
} from "./drills";

let n = 0;
function solve(
  drill: DrillId,
  date: string,
  timeCs: number,
  extra: Partial<DrillSolve> & { penalty?: DrillPenalty } = {}
): DrillSolve {
  n++;
  const solvedAt = `${date}T10:00:${String(n % 60).padStart(2, "0")}.${String(n).padStart(3, "0")}Z`;
  return {
    id: `s${n}`,
    cuberId: "c1",
    eventId: "333",
    drill,
    timeCs,
    penalty: "none",
    details: {},
    sessionDate: date,
    solvedAt,
    updatedAt: solvedAt,
    ...extra,
  };
}

describe("trimmedAverage (the artifact's session average)", () => {
  it("is the plain mean under five times", () => {
    expect(trimmedAverage([100, 200, 300])).toBe(200);
    expect(trimmedAverage([])).toBeNull();
  });

  it("drops one best and one worst from five to twenty times", () => {
    expect(trimmedAverage([100, 200, 300, 400, 5000])).toBe(300);
  });

  it("drops 5% from each end beyond twenty", () => {
    // 21 times → ceil(1.05) = 2 dropped each end.
    const times = [1, 2, ...Array(17).fill(500), 9000, 9001];
    expect(trimmedAverage(times)).toBe(500);
  });

  it("treats a DNF as the worst time", () => {
    expect(trimmedAverage([100, 200, 300, 400, DNF])).toBe(300);
    expect(trimmedAverage([100, 200, DNF])).toBe(DNF);
    expect(trimmedAverage([100, 200, 300, DNF, DNF])).toBe(DNF);
  });
});

describe("targets", () => {
  it("falls back to the defaults field by field", () => {
    const t = normalizeDrillTargets({ "333": { cross: 170, f2l: "fast" } });
    expect(t["333"].cross).toBe(170);
    expect(t["333"].f2l).toBe(DEFAULT_DRILL_TARGETS["333"].f2l);
    expect(t["333oh"]).toEqual(DEFAULT_DRILL_TARGETS["333oh"]);
  });

  it("replaces a single-case PLL target with the 21-case default", () => {
    expect(normalizeDrillTargets({ "333": { pll: 200 } })["333"].pll).toBe(4500);
  });

  it("keeps a cleared target cleared", () => {
    expect(normalizeDrillTargets({ "333oh": { ll: null } })["333oh"].ll).toBeNull();
  });

  it("sums a combined drill's parts", () => {
    expect(partsTarget(DEFAULT_DRILL_TARGETS, "333", "xf2l")).toBe(1050);
    expect(partsTarget(DEFAULT_DRILL_TARGETS, "333", "cross")).toBeNull();
  });
});

describe("sessions", () => {
  it("groups one drill's solves by day, oldest first, and ignores other drills and events", () => {
    const solves = [
      solve("cross", "2026-11-24", 180),
      solve("cross", "2026-11-23", 170),
      solve("f2l", "2026-11-23", 900),
      solve("cross", "2026-11-23", 160, { eventId: "333oh" }),
      solve("cross", "2026-11-23", 150),
    ];
    const sessions = sessionsFor(solves, "333", "cross");
    expect(sessions.map((s) => [s.date, s.solves.map((v) => v.timeCs)])).toEqual([
      ["2026-11-23", [170, 150]],
      ["2026-11-24", [180]],
    ]);
  });

  it("averages a session over its successful solves", () => {
    const [session] = sessionsFor(
      [solve("cross", "2026-11-23", 100), solve("cross", "2026-11-23", 300, { penalty: "dnf" }), solve("cross", "2026-11-23", 200)],
      "333",
      "cross"
    );
    expect(sessionAverage(session)).toBe(150);
  });
});

describe("drillStats", () => {
  it("covers the whole history, with the latest day's average", () => {
    const solves = [
      solve("pll", "2026-11-24", 500),
      ...[100, 200, 300, 400].map((t) => solve("pll", "2026-11-25", t)),
      solve("pll", "2026-11-25", 100, { penalty: "plus2" }),
    ];
    const stats = drillStats(solves);
    expect(stats).toMatchObject({ count: 6, best: 100, ao12: null, averageDate: "2026-11-25" });
    // Last five: 100, 200, 300, 400, 300 → drop 100 and 400 → 267.
    expect(stats.ao5).toBe(267);
    // 25 Nov alone: 100, 200, 300, 400, 300 → trimmed → 267.
    expect(stats.average).toBe(267);
  });

  it("is empty before the first solve", () => {
    expect(drillStats([])).toEqual({ count: 0, best: null, ao5: null, ao12: null, average: null, averageDate: null });
  });
});

describe("progress", () => {
  const today = new Date("2026-11-28T12:00:00");
  const solves = [
    solve("cross", "2026-11-01", 300),
    solve("cross", "2026-11-01", 280),
    solve("cross", "2026-11-25", 200),
    solve("cross", "2026-11-28", 150),
    solve("cross", "2026-11-28", 400, { penalty: "dnf" }),
  ];
  const sessions = sessionsFor(solves, "333", "cross");

  it("filters sessions to the range, counting today as day one", () => {
    expect(inRange(sessions, "7", today).map((s) => s.date)).toEqual(["2026-11-25", "2026-11-28"]);
    expect(inRange(sessions, "all", today)).toHaveLength(3);
  });

  it("marks PBs against the whole history, even outside the range", () => {
    const { points } = solvePoints(sessions, "7", today);
    expect(points.map((p) => [p.time, p.isPb])).toEqual([
      [200, true],
      [150, true],
      [DNF, false],
    ]);
  });

  it("starts the rolling average once a window is full", () => {
    const { points, window } = solvePoints(sessions, "all", today);
    expect(window).toBe(5);
    expect(points.map((p) => p.rolling)).toEqual([null, null, null, null, 260]);
  });

  it("titles the section from the first and latest day", () => {
    const head = progressHeadline(sessions, "cross", "333", 150, "all");
    expect(head.title).toBe("Cross average down 1.40s since 1 Nov");
    expect(head.subtitle).toBe("Latest day 1.50s across 3 days of practice, under the 1.50s target.");
    expect(progressHeadline([], "pll", "333oh", null, "7").title).toBe("OH PLL progress");
  });
});

describe("at a glance and export", () => {
  it("cards the latest session average, the change and the PB", () => {
    const card = drillCard(
      [solve("f2l", "2026-11-01", 1000), solve("f2l", "2026-11-02", 900), solve("f2l", "2026-11-02", 800)],
      "333",
      "f2l"
    );
    expect(card).toMatchObject({ latest: 850, change: -150, pb: 800, trend: [1000, 850] });
  });

  it("exports every solve as CSV, in date order", () => {
    const csv = drillCsv(
      [
        solve("pll", "2026-11-02", 4512, { penalty: "plus2", details: { mistake: true, pllOrder: ["T", "Y"] } }),
        solve("cross", "2026-11-01", 170, { details: { moves: 8, planned: true } }),
      ]
    ).split("\n");
    expect(csv[1]).toBe("2026-11-01,3x3,cross,1,1.70,,8,1,,,");
    expect(csv[2]).toBe("2026-11-02,3x3,pll,1,45.12,+2,,,,1,T Y");
  });

  it("shuffles all 21 PLLs", () => {
    const order = shufflePll(() => 0.5);
    expect([...order].sort()).toEqual([...PLL_CASES].sort());
  });
});
