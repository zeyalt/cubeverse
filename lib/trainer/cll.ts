export const CLL_TRAINER_KEY = "cll-222";
export const DEFAULT_TARGET = 10;
export const NOTE_MAX_LENGTH = 200;
export const PASS_HOLD_MS = 2000;

export type CllFamily = "Sune" | "Antisune" | "Pi" | "U" | "L" | "T" | "H";
export type CllCorner = "tl" | "tr" | "bl" | "br";
export type CllEdge = "top" | "right" | "bottom" | "left";

export interface CllCase {
  id: string;
  family: CllFamily;
  subcase?: string;
  sameCheck?: boolean;
  checkLabel?: "O" | "S" | "D";
  /** Turns the drawn top view clockwise, in degrees, to match the case picture. */
  viewRotate?: number;
  /** Steps the side colours round (F→R→B→L) for a picture drawn with another front colour. */
  viewColorTurn?: number;
  solve: string;
}

export interface CllCheckSticker {
  corner: CllCorner;
  edge: CllEdge;
}

export interface CllSubcaseInfo {
  title: string;
  /** Heading is text only: the category is not about opposite-colour corners. */
  plainHeading?: boolean;
  oppositeCorners: CllCorner[];
  checkStickers: CllCheckSticker[];
}

export interface CllCaseProgress {
  count: number;
  note: string;
  passed: boolean;
}

export interface CllTrainerProgress {
  globalTarget: number;
  spinFamilies: Record<string, boolean>;
  cases: Record<string, CllCaseProgress>;
  /** 2 = Sune, Antisune and Pi numbered top to bottom in their groups. */
  caseIds?: number;
}

export const CLL_CASES: CllCase[] = [
  { id: "S1", family: "Sune", subcase: "adjacent-right", sameCheck: false, solve: "R U R' U' R' F R F' R U R' U R U2 R'" },
  { id: "S2", family: "Sune", subcase: "adjacent-right", sameCheck: true, solve: "L' U2 L U2 L F' L' F" },
  { id: "S3", family: "Sune", subcase: "adjacent-top", sameCheck: false, solve: "F R' F' R U2 R U2 R'" },
  { id: "S4", family: "Sune", subcase: "adjacent-top", sameCheck: true, solve: "L F' L' F L' U' L" },
  { id: "S5", family: "Sune", subcase: "diagonal", sameCheck: false, solve: "R U R' U R U2 R'" },
  { id: "S6", family: "Sune", subcase: "diagonal", sameCheck: true, viewRotate: 180, solve: "R U R' U R' F R F' R U2 R'" },
  { id: "AS1", family: "Antisune", subcase: "adjacent-left", sameCheck: false, solve: "L' U' L U L F' L' F L' U' L U' L' U2 L" },
  { id: "AS2", family: "Antisune", subcase: "adjacent-left", sameCheck: true, solve: "R U2 R' U2 R' F R F'" },
  { id: "AS3", family: "Antisune", subcase: "adjacent-right", sameCheck: false, solve: "F' L F L' U2 L' U2 L" },
  { id: "AS4", family: "Antisune", subcase: "adjacent-right", sameCheck: true, solve: "R' F R F' R U R'" },
  { id: "AS5", family: "Antisune", subcase: "diagonal", sameCheck: false, solve: "L' U' L U' L' U2 L" },
  { id: "AS6", family: "Antisune", subcase: "diagonal", sameCheck: true, solve: "R' U R U' R2 F R F' R U R' U' R" },
  { id: "P1", family: "Pi", subcase: "two-bars", checkLabel: "O", solve: "R U' R' F R' F R U R' F R" },
  { id: "P2", family: "Pi", subcase: "bar-left", checkLabel: "S", solve: "U' R' U' R' F R F' R U' R' U2 R" },
  { id: "P3", family: "Pi", subcase: "bar-right", checkLabel: "O", solve: "R U' R2 U R2 U R2 U' R" },
  { id: "P4", family: "Pi", subcase: "two-diagonals", checkLabel: "S", solve: "U F R2 U' R2 U R2 U R2 F'" },
  { id: "P5", family: "Pi", subcase: "diagonal-down", checkLabel: "D", solve: "R' F2 R F' U2 R U' R' U' F" },
  { id: "P6", family: "Pi", subcase: "diagonal-up", checkLabel: "D", solve: "R U2 R' U' R U R' U2 R' F R F'" },
  { id: "U1", family: "U", checkLabel: "S", solve: "R2 F2 R U R' F R2 U2 R' U' R" },
  { id: "U2", family: "U", checkLabel: "S", solve: "R U2 R U' R' F R' F2 U' F" },
  { id: "U3", family: "U", checkLabel: "D", solve: "R' U R' F R F' R U2 R' U R" },
  { id: "U4", family: "U", checkLabel: "O", solve: "F R' F' R U' R U' R' U2 R U' R'" },
  { id: "U5", family: "U", checkLabel: "D", solve: "R U' R2 F R F' R U R' U' R U R'" },
  { id: "U6", family: "U", checkLabel: "O", solve: "F R U R' U' F'" },
  { id: "L1", family: "L", solve: "R' U R' U2 R U' R' U R U' R2" },
  { id: "L2", family: "L", solve: "R U2 R2 F2 R U R' F2 R F'" },
  { id: "L3", family: "L", solve: "R U2 R' F' R U2 R' U R' F2 R" },
  { id: "L4", family: "L", solve: "F R' F' R U R U' R'" },
  { id: "L5", family: "L", solve: "F R U' R' U' R U R' F'" },
  { id: "L6", family: "L", solve: "R U2 R2 F R F' R U2 R'" },
  { id: "T1", family: "T", solve: "R' U R U2 R2 F' R U' R' F2 R2" },
  { id: "T2", family: "T", solve: "R' U R U2 R2 F R F' R" },
  { id: "T3", family: "T", viewColorTurn: 3, solve: "L' U' L U L F' L' F" },
  { id: "T4", family: "T", solve: "F R U R' U' R U' R' U' R U R' F'" },
  { id: "T5", family: "T", solve: "R U R' U' R' F R F'" },
  { id: "T6", family: "T", solve: "F U' R U2 R' U' F2 R U R'" },
  { id: "H1", family: "H", solve: "R2 U2 R' U2 R2" },
  { id: "H2", family: "H", solve: "F R2 U' R2 U' R2 U R2 F'" },
  { id: "H3", family: "H", solve: "R U R' U R U L' U R' U' L" },
  { id: "H4", family: "H", solve: "x' U2 R U2 R2 F2 R U2 x" },
];

export const CLL_FAMILIES: CllFamily[] = ["Sune", "Antisune", "Pi", "U", "L", "T", "H"];

export const SUBCASE_ORDER: Partial<Record<CllFamily, string[]>> = {
  Antisune: ["adjacent-left", "adjacent-right", "diagonal"],
  Sune: ["adjacent-right", "adjacent-top", "diagonal"],
  Pi: ["two-bars", "bar-left", "bar-right", "two-diagonals", "diagonal-down", "diagonal-up"],
};

export const SUBCASE_INFO: Partial<Record<CllFamily, Record<string, CllSubcaseInfo>>> = {
  Antisune: {
    "adjacent-left": {
      title: "Top-left / bottom-left opposite",
      oppositeCorners: ["tl", "bl"],
      checkStickers: [
        { corner: "br", edge: "bottom" },
        { corner: "bl", edge: "left" },
      ],
    },
    "adjacent-right": {
      title: "Top-left / top-right opposite",
      oppositeCorners: ["tl", "tr"],
      checkStickers: [
        { corner: "br", edge: "bottom" },
        { corner: "tr", edge: "right" },
      ],
    },
    diagonal: {
      title: "Diagonal (top-right / bottom-left) opposite",
      oppositeCorners: ["tr", "bl"],
      checkStickers: [
        { corner: "br", edge: "bottom" },
        { corner: "tr", edge: "right" },
      ],
    },
  },
  Sune: {
    "adjacent-right": {
      title: "Top-right / bottom-right opposite",
      oppositeCorners: ["tr", "br"],
      checkStickers: [
        { corner: "bl", edge: "bottom" },
        { corner: "br", edge: "right" },
      ],
    },
    "adjacent-top": {
      title: "Top-right / top-left opposite",
      oppositeCorners: ["tr", "tl"],
      checkStickers: [
        { corner: "bl", edge: "bottom" },
        { corner: "tl", edge: "left" },
      ],
    },
    diagonal: {
      title: "Diagonal (top-left / bottom-right) opposite",
      oppositeCorners: ["tl", "br"],
      checkStickers: [
        { corner: "bl", edge: "bottom" },
        { corner: "tl", edge: "left" },
      ],
    },
  },
  Pi: Object.fromEntries(
    [
      ["two-bars", "Two bars"],
      ["bar-left", "1 bar on left"],
      ["bar-right", "1 bar on right"],
      ["two-diagonals", "Two diagonals"],
      ["diagonal-down", "1 diagonal down"],
      ["diagonal-up", "1 diagonal up"],
    ].map(([key, title]) => [
      key,
      {
        title,
        plainHeading: true,
        oppositeCorners: [],
        checkStickers: [
          { corner: "tr", edge: "right" },
          { corner: "br", edge: "right" },
        ],
      } satisfies CllSubcaseInfo,
    ]),
  ),
};

const DIAGRAM_CELL = 20;
const DIAGRAM_GAP = 0.4;
const DIAGRAM_PAD = 6;

export const DIAGRAM = {
  cell: DIAGRAM_CELL,
  gap: DIAGRAM_GAP,
  pad: DIAGRAM_PAD,
  cornerPos: {
    tl: { x: 0, y: 0 },
    tr: { x: DIAGRAM_CELL + DIAGRAM_GAP, y: 0 },
    bl: { x: 0, y: DIAGRAM_CELL + DIAGRAM_GAP },
    br: { x: DIAGRAM_CELL + DIAGRAM_GAP, y: DIAGRAM_CELL + DIAGRAM_GAP },
  } satisfies Record<CllCorner, { x: number; y: number }>,
  size: DIAGRAM_PAD * 2 + DIAGRAM_CELL * 2 + DIAGRAM_GAP,
};

function emptyCaseProgress(): CllCaseProgress {
  return { count: 0, note: "", passed: false };
}

export function emptyProgress(): CllTrainerProgress {
  return {
    globalTarget: DEFAULT_TARGET,
    spinFamilies: Object.fromEntries(CLL_FAMILIES.map((family) => [family, true])),
    cases: Object.fromEntries(CLL_CASES.map((cubeCase) => [cubeCase.id, emptyCaseProgress()])),
    caseIds: CASE_IDS_VERSION,
  };
}

const CASE_IDS_VERSION = 2;

/**
 * Sune, Antisune and Pi were renumbered to read top to bottom in their groups. Progress saved
 * before that (no `caseIds`) is keyed by the old names; this is the old name of each new one.
 */
const PREVIOUS_ID: Record<string, string> = {
  S1: "S4", S2: "S2", S3: "S3", S4: "S5", S5: "S1", S6: "S6",
  AS1: "AS2", AS2: "AS4", AS3: "AS3", AS4: "AS5", AS5: "AS1", AS6: "AS6",
  P1: "P5", P2: "P6", P3: "P1", P4: "P3", P5: "P2", P6: "P4",
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function parseCaseProgress(value: unknown): CllCaseProgress {
  const row = asRecord(value);
  return {
    count: Math.max(0, Number(row?.count) || 0),
    note: typeof row?.note === "string" ? row.note.slice(0, NOTE_MAX_LENGTH) : "",
    passed: row?.passed === true,
  };
}

export function normalizeProgress(raw: unknown): CllTrainerProgress {
  const base = emptyProgress();
  const saved = asRecord(raw);
  if (!saved) return base;

  const nestedCases = asRecord(saved.cases);
  const source = nestedCases ?? saved;
  const renumbered = saved.caseIds === CASE_IDS_VERSION;
  for (const cubeCase of CLL_CASES) {
    const savedId = renumbered ? cubeCase.id : (PREVIOUS_ID[cubeCase.id] ?? cubeCase.id);
    const legacyId = savedId.replace(/^AS/, "A");
    const row = source[savedId] ?? (legacyId !== savedId ? source[legacyId] : undefined);
    if (row) base.cases[cubeCase.id] = parseCaseProgress(row);
  }

  const target = Number(saved.globalTarget);
  if (Number.isFinite(target)) base.globalTarget = Math.max(1, Math.min(200, Math.round(target)));

  const spin = asRecord(saved.spinFamilies);
  if (spin) {
    for (const family of CLL_FAMILIES) {
      if (typeof spin[family] === "boolean") base.spinFamilies[family] = spin[family];
    }
  }
  return base;
}

export function caseProgress(progress: CllTrainerProgress, id: string): CllCaseProgress {
  return progress.cases[id] ?? emptyCaseProgress();
}

export function globalTarget(progress: CllTrainerProgress): number {
  return Math.max(1, Number(progress.globalTarget) || DEFAULT_TARGET);
}

export function tokenizeAlgorithm(algorithm: string): string[] {
  return algorithm
    .replace(/\n/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((token) => token.replace(/[()]/g, "").trim())
    .filter(Boolean);
}

export function invertMove(move: string): string {
  if (move.endsWith("2") || move.endsWith("2'")) return move.replace("2'", "2");
  if (move.endsWith("'")) return move.slice(0, -1);
  return `${move}'`;
}

export function reverseAlgorithm(algorithm: string): string {
  return tokenizeAlgorithm(algorithm).reverse().map(invertMove).join(" ");
}

export function progressPercent(count: number, target: number): number {
  return Math.min(100, Math.round((count / Math.max(1, target)) * 100));
}

export function checkLabelFor(cubeCase: CllCase): string {
  return cubeCase.checkLabel ?? (cubeCase.sameCheck ? "S" : "O");
}

export function filteredCases(
  progress: CllTrainerProgress,
  family: string,
  onlyIncomplete: boolean
): CllCase[] {
  const target = globalTarget(progress);
  return CLL_CASES.filter((cubeCase) => {
    const entry = caseProgress(progress, cubeCase.id);
    const matchesFamily = family === "all" || cubeCase.family === family;
    const matchesProgress = !onlyIncomplete || entry.count < target;
    return matchesFamily && matchesProgress;
  });
}

export function pickPractisedCase(pool: CllCase[], progress: CllTrainerProgress, random = Math.random): CllCase | null {
  if (!pool.length) return null;
  const practised = pool.filter((cubeCase) => caseProgress(progress, cubeCase.id).count > 0);
  const weightedPool = practised.length ? practised : pool;
  const totalWeight = weightedPool.reduce(
    (sum, cubeCase) => sum + Math.max(1, caseProgress(progress, cubeCase.id).count),
    0
  );
  let cursor = random() * totalWeight;
  for (const cubeCase of weightedPool) {
    cursor -= Math.max(1, caseProgress(progress, cubeCase.id).count);
    if (cursor <= 0) return cubeCase;
  }
  return weightedPool[weightedPool.length - 1] ?? null;
}

export function withCasePatch(
  progress: CllTrainerProgress,
  id: string,
  patch: Partial<CllCaseProgress>
): CllTrainerProgress {
  const current = caseProgress(progress, id);
  return {
    ...progress,
    cases: {
      ...progress.cases,
      [id]: { ...current, ...patch },
    },
  };
}

export function resetProgress(progress: CllTrainerProgress): CllTrainerProgress {
  return {
    ...progress,
    cases: Object.fromEntries(CLL_CASES.map((cubeCase) => [cubeCase.id, emptyCaseProgress()])),
  };
}

const progressMemory = new Map<string, CllTrainerProgress>();

export function rememberProgress(cuberId: string, progress: CllTrainerProgress): void {
  progressMemory.set(cuberId, progress);
}

export function rememberedProgress(cuberId: string): CllTrainerProgress | undefined {
  return progressMemory.get(cuberId);
}
