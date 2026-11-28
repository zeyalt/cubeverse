import { describe, expect, it } from "vitest";
import {
  CLL_CASES,
  NOTE_MAX_LENGTH,
  SUBCASE_INFO,
  SUBCASE_ORDER,
  filteredCases,
  invertMove,
  normalizeProgress,
  pickPractisedCase,
  progressPercent,
  reverseAlgorithm,
} from "./cll";

describe("reverseAlgorithm", () => {
  it("inverts a Sune", () => {
    expect(reverseAlgorithm("R U R' U R U2 R'")).toBe("R U2 R' U' R U' R'");
  });

  it("keeps half-turns as half-turns", () => {
    expect(invertMove("U2")).toBe("U2");
    expect(invertMove("U2'")).toBe("U2");
  });
});

describe("normalizeProgress", () => {
  it("fills defaults for an empty payload", () => {
    const progress = normalizeProgress(null);
    expect(progress.globalTarget).toBe(10);
    expect(progress.cases.S1).toEqual({ count: 0, note: "", passed: false });
    expect(progress.spinFamilies.Sune).toBe(true);
  });

  it("reads nested case progress and clamps the target", () => {
    const progress = normalizeProgress({
      caseIds: 2,
      globalTarget: 400,
      spinFamilies: { Sune: false },
      cases: { S1: { count: 4, note: "x".repeat(NOTE_MAX_LENGTH + 5), passed: true } },
    });
    expect(progress.globalTarget).toBe(200);
    expect(progress.spinFamilies.Sune).toBe(false);
    expect(progress.cases.S1.count).toBe(4);
    expect(progress.cases.S1.passed).toBe(true);
    expect(progress.cases.S1.note.length).toBe(NOTE_MAX_LENGTH);
  });

  it("accepts the standalone trainer's flat A1 aliases", () => {
    const progress = normalizeProgress({ A1: { count: 2, note: "", passed: false } });
    // A1 is the old AS1, which is AS5 since the renumbering.
    expect(progress.cases.AS5.count).toBe(2);
  });
});

describe("Pi categories", () => {
  it("orders the cases by bar / diagonal pattern, each with a heading", () => {
    const order = SUBCASE_ORDER.Pi!.map((key) => CLL_CASES.find((row) => row.family === "Pi" && row.subcase === key)?.id);
    expect(order).toEqual(["P1", "P2", "P3", "P4", "P5", "P6"]);
    expect(SUBCASE_ORDER.Pi!.every((key) => SUBCASE_INFO.Pi?.[key]?.title)).toBe(true);
  });
});

describe("case renumbering", () => {
  it("carries progress saved under the old names to the new ones", () => {
    const progress = normalizeProgress({ cases: { P5: { count: 7, note: "two bars" }, S1: { count: 3 } } });
    expect(progress.cases.P1).toMatchObject({ count: 7, note: "two bars" });
    expect(progress.cases.S5.count).toBe(3);
    expect(progress.cases.S1.count).toBe(0);
  });

  it("leaves progress saved under the new names alone, however often it is read", () => {
    const once = normalizeProgress({ cases: { P5: { count: 7 } } });
    const twice = normalizeProgress(JSON.parse(JSON.stringify(once)));
    expect(twice.cases.P1.count).toBe(7);
    expect(twice.cases.P5.count).toBe(0);
  });

  it("numbers Sune, Antisune and Pi top to bottom in their groups", () => {
    for (const family of ["Sune", "Antisune", "Pi"] as const) {
      const shown = SUBCASE_ORDER[family]!.flatMap((key) =>
        CLL_CASES.filter((row) => row.family === family && row.subcase === key).map((row) => row.id),
      );
      const prefix = family === "Sune" ? "S" : family === "Antisune" ? "AS" : "P";
      expect(shown).toEqual([1, 2, 3, 4, 5, 6].map((n) => `${prefix}${n}`));
    }
  });
});

describe("filteredCases", () => {
  it("keeps only unfinished cases in the family", () => {
    const progress = normalizeProgress({
      caseIds: 2,
      cases: { S1: { count: 1 }, AS1: { count: 10 }, AS2: { count: 1 } },
    });
    const ids = filteredCases(progress, "Antisune", true).map((row) => row.id);
    expect(ids).toEqual(["AS2", "AS3", "AS4", "AS5", "AS6"]);
  });
});

describe("pickPractisedCase", () => {
  it("falls back to the full pool when nothing has reps", () => {
    const progress = normalizeProgress({});
    const pool = CLL_CASES.filter((row) => row.family === "H");
    expect(pickPractisedCase(pool, progress, () => 0)?.id).toBe("H1");
  });

  it("weights towards practised cases", () => {
    const progress = normalizeProgress({
      cases: { H4: { count: 9 } },
    });
    const pool = CLL_CASES.filter((row) => row.family === "H");
    expect(pickPractisedCase(pool, progress, () => 0.99)?.id).toBe("H4");
  });
});

describe("progressPercent", () => {
  it("caps at 100", () => {
    expect(progressPercent(12, 10)).toBe(100);
    expect(progressPercent(5, 10)).toBe(50);
  });
});
