import { DRILL_BY_ID, type DrillId } from "@/lib/trainer/drills";

/** A drill's cube-sticker swatch. Cross + F2L is half and half, like the artifact. */
export function DrillSticker({ drill, className }: { drill: DrillId; className?: string }) {
  const def = DRILL_BY_ID[drill];
  const background = def.parts
    ? `linear-gradient(135deg, ${DRILL_BY_ID[def.parts[0]].color} 50%, ${DRILL_BY_ID[def.parts[1]].color} 50%)`
    : def.color;
  return (
    <span
      aria-hidden
      className={`inline-block rounded-[4px] shadow-[inset_0_-2px_0_rgba(0,0,0,0.2),0_0_0_1px_rgba(0,0,0,0.25)] ${className ?? ""}`}
      style={{ background }}
    />
  );
}
