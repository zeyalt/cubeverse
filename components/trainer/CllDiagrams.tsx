import type { CllCase, CllCorner, CllSubcaseInfo } from "@/lib/trainer/cll";
import { DIAGRAM, checkLabelFor } from "@/lib/trainer/cll";
import { caseTopView } from "@/lib/trainer/topView";
import { cn } from "@/lib/utils";

type DiagramLayout = {
  cell: number;
  tab: number;
  offset: number;
  size: number;
  corners: Record<CllCorner, { x: number; y: number }>;
};

function diagramLayout(withTabs: boolean): DiagramLayout {
  if (!withTabs) {
    return {
      cell: DIAGRAM.cell,
      tab: DIAGRAM.tab,
      offset: DIAGRAM.pad,
      size: DIAGRAM.size,
      corners: DIAGRAM.cornerPos,
    };
  }

  const cell = 34;
  const gap = 3;
  const tab = 16;
  const offset = 3 + tab;
  return {
    cell,
    tab,
    offset,
    size: offset * 2 + cell * 2 + gap,
    corners: {
      tl: { x: 0, y: 0 },
      tr: { x: cell + gap, y: 0 },
      bl: { x: 0, y: cell + gap },
      br: { x: cell + gap, y: cell + gap },
    },
  };
}

function tabPosition(
  corner: CllCorner,
  edge: CllSubcaseInfo["checkStickers"][number]["edge"],
  layout: DiagramLayout,
) {
  const pos = layout.corners[corner];
  if (edge === "top") {
    return { left: layout.offset + pos.x + layout.cell / 2 - layout.tab / 2, top: layout.offset + pos.y - layout.tab };
  }
  if (edge === "bottom") {
    return { left: layout.offset + pos.x + layout.cell / 2 - layout.tab / 2, top: layout.offset + pos.y + layout.cell };
  }
  if (edge === "left") {
    return { left: layout.offset + pos.x - layout.tab, top: layout.offset + pos.y + layout.cell / 2 - layout.tab / 2 };
  }
  return { left: layout.offset + pos.x + layout.cell, top: layout.offset + pos.y + layout.cell / 2 - layout.tab / 2 };
}

function pct(value: number, size: number): string {
  return `${(value / size) * 100}%`;
}

export function CllSubcaseDiagram({
  info,
  label,
  withTabs = false,
  className,
}: {
  info: CllSubcaseInfo;
  label?: string;
  withTabs?: boolean;
  className?: string;
}) {
  const layout = diagramLayout(withTabs);
  const fluid = Boolean(className);
  return (
    <div
      className={cn(
        "relative",
        fluid ? "aspect-square [container-type:inline-size]" : "shrink-0",
        className,
      )}
      style={fluid ? undefined : { width: layout.size, height: layout.size }}
      aria-hidden
    >
      {(["tl", "tr", "bl", "br"] as const).map((corner) => {
        const pos = layout.corners[corner];
        const lit = info.oppositeCorners.includes(corner);
        return (
          <span
            key={corner}
            className={`absolute flex items-center justify-center rounded-[4px] border font-extrabold ${
              fluid ? "text-[18cqw]" : "text-[11px]"
            } ${
              lit
                ? "border-[#FFD500] bg-[#FFD500] text-[#4A3308]"
                : "border-token bg-surface text-token-muted"
            }`}
            style={{
              left: pct(layout.offset + pos.x, layout.size),
              top: pct(layout.offset + pos.y, layout.size),
              width: pct(layout.cell, layout.size),
              height: pct(layout.cell, layout.size),
            }}
          >
            {lit ? "O" : ""}
          </span>
        );
      })}
      {withTabs &&
        label &&
        info.checkStickers.map((sticker, index) => {
          const pos = tabPosition(sticker.corner, sticker.edge, layout);
          return (
            <span
              key={`${sticker.corner}-${sticker.edge}-${index}`}
              className={`absolute flex items-center justify-center font-extrabold text-token ${
                fluid ? "text-[16cqw]" : "text-[13px]"
              }`}
              style={{
                left: pct(pos.left, layout.size),
                top: pct(pos.top, layout.size),
                width: pct(layout.tab, layout.size),
                height: pct(layout.tab, layout.size),
              }}
            >
              {label}
            </span>
          );
        })}
    </div>
  );
}

/** Centre of the side sticker a check letter refers to, in the top view's 100-unit box. */
function checkStickerCentre(corner: CllCorner, edge: CllSubcaseInfo["checkStickers"][number]["edge"]) {
  const col = corner.endsWith("l") ? 33.5 : 66.5;
  const row = corner.startsWith("t") ? 33.5 : 66.5;
  if (edge === "top") return { x: col, y: 8.5 };
  if (edge === "bottom") return { x: col, y: 91.5 };
  if (edge === "left") return { x: 8.5, y: row };
  return { x: 91.5, y: row };
}

/** Top view with the side stickers around it, computed from the case's own algorithm. */
export function CllTopViewDiagram({
  cubeCase,
  info,
}: {
  cubeCase: CllCase;
  /** When given, the O / S check letters are printed on the side stickers they refer to. */
  info?: CllSubcaseInfo;
}) {
  const view = caseTopView(cubeCase);
  // In a 100-wide box: side strips are 13 thick, the two top cells 29 wide.
  const at = [19, 52];
  const stickers = [
    ...view.top.map((fill, i) => ({ fill, x: at[i % 2], y: at[i >> 1], w: 29, h: 29 })),
    ...view.back.map((fill, i) => ({ fill, x: at[i], y: 2, w: 29, h: 13 })),
    ...view.front.map((fill, i) => ({ fill, x: at[i], y: 85, w: 29, h: 13 })),
    ...view.left.map((fill, i) => ({ fill, x: 2, y: at[i], w: 13, h: 29 })),
    ...view.right.map((fill, i) => ({ fill, x: 85, y: at[i], w: 13, h: 29 })),
  ];
  return (
    <svg
      viewBox="0 0 100 100"
      role="img"
      aria-label={`${cubeCase.id} seen from above, with the side stickers around the top face`}
      className="aspect-square w-full self-center rounded-lg border border-token bg-surface p-[8%]"
    >
      {stickers.map((s, i) => (
        <rect key={i} x={s.x} y={s.y} width={s.w} height={s.h} rx={s.w === s.h ? 6 : 3} fill={s.fill} />
      ))}
      {[
        // The top-face corners marked "O" on the check diagram: where the opposite colours are.
        ...(info?.oppositeCorners ?? []).map((corner) => ({
          key: corner,
          text: "O",
          size: 16,
          x: corner.endsWith("l") ? 33.5 : 66.5,
          y: corner.startsWith("t") ? 33.5 : 66.5,
        })),
        ...(info?.checkStickers ?? []).map(({ corner, edge }) => ({
          key: `${corner}-${edge}`,
          text: checkLabelFor(cubeCase),
          size: 12,
          ...checkStickerCentre(corner, edge),
        })),
      ].map(({ key, text, size, x, y }) => {
        return (
          <text
            key={key}
            x={x}
            y={y}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={size}
            fontWeight={900}
            fill="#FFFFFF"
            stroke="#111111"
            strokeWidth={3}
            paintOrder="stroke"
          >
            {text}
          </text>
        );
      })}
    </svg>
  );
}
