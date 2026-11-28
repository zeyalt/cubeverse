import { describe, expect, it } from "vitest";
import { CLL_CASES, SUBCASE_INFO, checkLabelFor } from "./cll";
import { TOP_VIEW_SHADES as C, caseTopView } from "./topView";

/** Read off the original case pictures (since removed), as they were shown on the card. */
const Y = C.D, G = C.F, B = C.B, R = C.R, O = C.L;
const PICTURES: Record<string, [string[], string[], string[], string[], string[]]> = {
  P1: [[O, R, O, R], [B, Y], [G, Y], [Y, Y], [G, B]],
  S6: [[B, R, Y, G], [Y, B], [O, Y], [O, G], [Y, R]],
  T3: [[Y, R, Y, B], [G, Y], [R, Y], [O, B], [G, O]],
  H4: [[B, B, G, G], [Y, Y], [Y, Y], [O, O], [R, R]],
};

const OPPOSITE: Record<string, string> = { [G]: B, [B]: G, [R]: O, [O]: R };

describe("caseTopView", () => {
  it("matches the case pictures, colour for colour", () => {
    for (const [id, [top, back, front, left, right]] of Object.entries(PICTURES)) {
      const cubeCase = CLL_CASES.find((row) => row.id === id)!;
      expect(caseTopView(cubeCase), id).toEqual({ top, back, front, left, right });
    }
  });

  it("shows each case's four yellow stickers and no white", () => {
    for (const cubeCase of CLL_CASES) {
      const v = caseTopView(cubeCase);
      const all = [...v.top, ...v.back, ...v.front, ...v.left, ...v.right];
      expect(all.filter((color) => color === Y), cubeCase.id).toHaveLength(4);
      expect(all, cubeCase.id).not.toContain(C.U);
    }
  });

  it("agrees with the O / S / D recognition letter on the right-hand side", () => {
    for (const cubeCase of CLL_CASES.filter((row) => row.checkLabel)) {
      const [a, b] = caseTopView(cubeCase).right;
      const label = a === b ? "S" : OPPOSITE[a] === b ? "O" : "D";
      expect(label, cubeCase.id).toBe(cubeCase.checkLabel);
    }
  });
});

describe("check letters on the top view", () => {
  // Side sticker a check (corner, edge) points at, as [strip, index] in the top view.
  const STICKER: Record<string, [keyof ReturnType<typeof caseTopView>, number]> = {
    "tl-top": ["back", 0], "tr-top": ["back", 1], "bl-bottom": ["front", 0], "br-bottom": ["front", 1],
    "tl-left": ["left", 0], "bl-left": ["left", 1], "tr-right": ["right", 0], "br-right": ["right", 1],
  };

  it("lands on two stickers whose colours fit the Sune / Antisune O or S letter", () => {
    for (const cubeCase of CLL_CASES.filter((row) => row.family === "Sune" || row.family === "Antisune")) {
      const info = SUBCASE_INFO[cubeCase.family]![cubeCase.subcase!];
      const view = caseTopView(cubeCase);
      const [a, b] = info.checkStickers.map(({ corner, edge }) => {
        const [strip, i] = STICKER[`${corner}-${edge}`];
        return view[strip][i];
      });
      expect(a === b ? "S" : OPPOSITE[a] === b ? "O" : "D", cubeCase.id).toBe(checkLabelFor(cubeCase));
    }
  });
});
