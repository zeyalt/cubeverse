import type { DrillId } from "@/lib/trainer/drills";
import type { Theme } from "@/lib/useTheme";

/** Each drill's line colour, readable on the theme's background (the sticker colours aren't, on dark). */
const MARK: Record<Theme, Record<DrillId, string>> = {
  dark: { cross: "#5B9BFF", f2l: "#2FD07A", xf2l: "#3FD2CF", pll: "#FF5A72", ll: "#FFD500" },
  light: { cross: "#0051BA", f2l: "#00843D", xf2l: "#00757A", pll: "#C41E3A", ll: "#A88600" },
};

export const drillMark = (theme: Theme, drill: DrillId) => MARK[theme][drill];
