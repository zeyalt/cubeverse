import type { CllCase, CllCorner, CllSubcaseInfo } from "@/lib/trainer/cll";
import { DIAGRAM, checkLabelFor } from "@/lib/trainer/cll";
import { caseTopView } from "@/lib/trainer/topView";

/** The small icon beside a Sune / Antisune group heading: four corners, the opposite pair lit. */
export function CllSubcaseDiagram({ info }: { info: CllSubcaseInfo }) {
  const pct = (value: number) => `${(value / DIAGRAM.size) * 100}%`;
  return (
    <div className="relative shrink-0" style={{ width: DIAGRAM.size, height: DIAGRAM.size }} aria-hidden>
      {(["tl", "tr", "bl", "br"] as const).map((corner) => {
        const pos = DIAGRAM.cornerPos[corner];
        const lit = info.oppositeCorners.includes(corner);
        return (
          <span
            key={corner}
            className={`absolute flex items-center justify-center rounded-[4px] border text-[11px] font-extrabold ${
              lit ? "border-[#FFD500] bg-[#FFD500] text-[#4A3308]" : "border-token bg-surface text-token-muted"
            }`}
            style={{
              left: pct(DIAGRAM.pad + pos.x),
              top: pct(DIAGRAM.pad + pos.y),
              width: pct(DIAGRAM.cell),
              height: pct(DIAGRAM.cell),
            }}
          >
            {lit ? "O" : ""}
          </span>
        );
      })}
    </div>
  );
}

/*
 * Geometry of the top-view diagram, in a 100-unit box. The top face is a black plate with four
 * stickers; each side face is a trapezoid leaning away from it, as a cube looks from above.
 * Side faces are drawn once (as the back) and turned into place.
 */
const PLATE = { from: 15, to: 85 };
const CELL = { at: [17.5, 51], size: 31.5 };
const SIDE = { innerY: 13, outerY: 2.5, outerFrom: 24, outerTo: 76 };

type Side = "back" | "right" | "front" | "left";
/** Quarter turns from the back, and whether the strip runs the other way once turned. */
const SIDE_TURN: Record<Side, { turns: number; reversed: boolean }> = {
  back: { turns: 0, reversed: false },
  right: { turns: 1, reversed: false },
  front: { turns: 2, reversed: true },
  left: { turns: 3, reversed: true },
};

function onBack(u: number, v: number): [number, number] {
  const inner = PLATE.from + (PLATE.to - PLATE.from) * u;
  const outer = SIDE.outerFrom + (SIDE.outerTo - SIDE.outerFrom) * u;
  return [inner + (outer - inner) * v, SIDE.innerY + (SIDE.outerY - SIDE.innerY) * v];
}

function turn([x, y]: [number, number], turns: number): [number, number] {
  let point: [number, number] = [x, y];
  for (let i = 0; i < turns; i++) point = [100 - point[1], point[0]];
  return point;
}

/** Sticker `index` of a side strip (as listed by `caseTopView`): its outline and centre. */
function sideSticker(side: Side, index: number) {
  const { turns, reversed } = SIDE_TURN[side];
  const slot = reversed ? 1 - index : index;
  const [u0, u1] = slot === 0 ? [0.035, 0.485] : [0.515, 0.965];
  const [v0, v1] = [0.1, 0.9];
  const corners = [onBack(u0, v0), onBack(u1, v0), onBack(u1, v1), onBack(u0, v1)].map((p) => turn(p, turns));
  return {
    points: corners.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" "),
    centre: turn(onBack((u0 + u1) / 2, 0.5), turns),
  };
}

const SIDE_BODY = [onBack(0, 0), onBack(1, 0), onBack(1, 1), onBack(0, 1)];

/** Centre of the side sticker a check letter refers to. */
function checkStickerCentre(corner: CllCorner, edge: CllSubcaseInfo["checkStickers"][number]["edge"]) {
  const left = corner.endsWith("l");
  const top = corner.startsWith("t");
  const [x, y] =
    edge === "top"
      ? sideSticker("back", left ? 0 : 1).centre
      : edge === "bottom"
        ? sideSticker("front", left ? 0 : 1).centre
        : edge === "left"
          ? sideSticker("left", top ? 0 : 1).centre
          : sideSticker("right", top ? 0 : 1).centre;
  return { x, y };
}

/** Top view with the side stickers around it, computed from the case's own algorithm. */
export function CllTopViewDiagram({
  cubeCase,
  info,
}: {
  cubeCase: CllCase;
  /** When given, the O / S check letters are printed on the stickers they refer to. */
  info?: CllSubcaseInfo;
}) {
  const view = caseTopView(cubeCase);
  // Gradient ids must be unique on a page that shows many diagrams.
  const sheen = `cll-sheen-${cubeCase.id}`;
  const sides = (["back", "right", "front", "left"] as const).flatMap((side) =>
    view[side].map((fill, index) => ({ fill, ...sideSticker(side, index) })),
  );
  const labels = [
    // The top-face corners marked "O": where the opposite colours are.
    ...(info?.oppositeCorners ?? []).map((corner) => ({
      key: corner,
      text: "O",
      r: 7,
      x: CELL.at[corner.endsWith("l") ? 0 : 1] + CELL.size / 2,
      y: CELL.at[corner.startsWith("t") ? 0 : 1] + CELL.size / 2,
    })),
    ...(info?.checkStickers ?? []).map(({ corner, edge }) => ({
      key: `${corner}-${edge}`,
      text: checkLabelFor(cubeCase),
      r: 5,
      ...checkStickerCentre(corner, edge),
    })),
  ];

  return (
    <div className="flex aspect-square w-full items-center justify-center self-center rounded-xl border border-token bg-[radial-gradient(circle_at_50%_40%,rgba(255,255,255,0.07),transparent_70%)] p-[7%]">
      <svg
        viewBox="0 0 100 100"
        role="img"
        aria-label={`${cubeCase.id} seen from above, with the side stickers around the top face`}
        className="h-full w-full overflow-visible drop-shadow-[0_6px_10px_rgba(0,0,0,0.45)]"
      >
        <defs>
          <linearGradient id={sheen} x1="0" y1="0" x2="0.6" y2="1">
            <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.38" />
            <stop offset="0.45" stopColor="#FFFFFF" stopOpacity="0.06" />
            <stop offset="1" stopColor="#000000" stopOpacity="0.12" />
          </linearGradient>
        </defs>

        {/* Cube body: the four side faces, then the top plate. */}
        {[0, 1, 2, 3].map((turns) => (
          <polygon
            key={turns}
            points={SIDE_BODY.map((p) => turn(p, turns).map((n) => n.toFixed(2)).join(",")).join(" ")}
            fill="#141416"
            stroke="#141416"
            strokeWidth={1.2}
            strokeLinejoin="round"
          />
        ))}
        <rect x={PLATE.from} y={PLATE.from} width={PLATE.to - PLATE.from} height={PLATE.to - PLATE.from} rx={5} fill="#0B0B0C" />

        {sides.map((sticker, i) => (
          <g key={`side-${i}`}>
            <polygon points={sticker.points} fill={sticker.fill} stroke={sticker.fill} strokeWidth={1.4} strokeLinejoin="round" />
            <polygon points={sticker.points} fill={`url(#${sheen})`} />
          </g>
        ))}
        {view.top.map((fill, i) => {
          const x = CELL.at[i % 2];
          const y = CELL.at[i >> 1];
          return (
            <g key={`top-${i}`}>
              <rect x={x} y={y} width={CELL.size} height={CELL.size} rx={4.5} fill={fill} />
              <rect x={x} y={y} width={CELL.size} height={CELL.size} rx={4.5} fill={`url(#${sheen})`} />
            </g>
          );
        })}

        {labels.map(({ key, text, r, x, y }) => (
          <g key={key}>
            <circle cx={x} cy={y} r={r} fill="rgba(10,10,12,0.72)" />
            <text
              x={x}
              y={y}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={r * 1.25}
              fontWeight={800}
              fill="#FFFFFF"
            >
              {text}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
