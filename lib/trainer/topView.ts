import { FACE_COLORS, applyNxnScramble, type Face } from "../scrambleCube";
import { reverseAlgorithm, type CllCase } from "./cll";

/**
 * The case pictures hold the cube yellow on top with blue in front (an x2 from the WCA
 * white-top, green-front orientation), so each solved face's colour moves to the opposite
 * face — except R and L, which an x2 leaves in place.
 */
const HELD: Record<Face, Face> = { U: "D", D: "U", F: "B", B: "F", R: "R", L: "L" };

/** The shades the case pictures are drawn in, so the two diagrams look the same. */
const SHADE: Record<Face, string> = {
  U: "#FFFFFF",
  D: "#FEFE54",
  F: "#62D53F",
  B: "#0000E8",
  L: "#F2A63B",
  R: "#DB2F20",
};

/** Side faces in order around the cube, for a picture drawn with a different front colour. */
const AROUND: Face[] = ["F", "R", "B", "L"];

const FACE_OF: Record<string, Face> = Object.fromEntries(
  (Object.keys(FACE_COLORS) as Face[]).map((face) => [FACE_COLORS[face], face]),
);

/** `x' … x` re-expressed as face turns; the simulator has no cube rotations. */
const UNDER_X_PRIME: Record<string, string> = { U: "B", F: "U", D: "F", B: "D", R: "R", L: "L" };

function withoutRotation(algorithm: string): string {
  const wrapped = /^x' (.+) x$/.exec(algorithm);
  if (!wrapped) return algorithm;
  return wrapped[1].replace(/[URFDLB]/g, (face) => UNDER_X_PRIME[face]);
}

export interface TopView {
  /** Back-left, back-right, front-left, front-right. */
  top: string[];
  /** Each strip left-to-right (back, front) or back-to-front (left, right). */
  back: string[];
  front: string[];
  left: string[];
  right: string[];
}

/** Turns the whole picture a quarter clockwise. */
function quarterTurn(v: TopView): TopView {
  return {
    top: [v.top[2], v.top[0], v.top[3], v.top[1]],
    back: [v.left[1], v.left[0]],
    right: [...v.back],
    front: [v.right[1], v.right[0]],
    left: [...v.front],
  };
}

/** The top layer seen from above, matching the case's picture. */
export function caseTopView(cubeCase: Pick<CllCase, "solve" | "viewRotate" | "viewColorTurn">): TopView {
  const { faces } = applyNxnScramble(2, reverseAlgorithm(withoutRotation(cubeCase.solve)));
  const shift = cubeCase.viewColorTurn ?? 0;
  const paint = (face: Face, cells: number[]) =>
    cells.map((cell) => {
      let held = HELD[FACE_OF[faces[face][cell]]];
      if (shift && AROUND.includes(held)) held = AROUND[(AROUND.indexOf(held) + shift) % 4];
      return SHADE[held];
    });
  let view: TopView = {
    top: paint("U", [0, 1, 2, 3]),
    back: paint("B", [1, 0]),
    front: paint("F", [0, 1]),
    left: paint("L", [0, 1]),
    right: paint("R", [1, 0]),
  };
  for (let turns = ((cubeCase.viewRotate ?? 0) / 90 + 4) % 4; turns > 0; turns--) view = quarterTurn(view);
  return view;
}

export const TOP_VIEW_SHADES = SHADE;
