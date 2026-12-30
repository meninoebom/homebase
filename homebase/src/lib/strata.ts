// Geometry of the home page: six concentric circles seen from a depth between
// 0 (standing on today) and 5 (at the core). Pure numbers, no DOM.

import type { Horizon } from "./period-key";

export type LayerId = "day" | Horizon;

/** Surface first, core last. */
export const LAYERS: readonly LayerId[] = [
  "day",
  "week",
  "month",
  "year",
  "life-goals",
  "life-values",
];

export const CORE = LAYERS.length - 1;
const NARROW = 760;
const RING = 34;
/** Room for today's title, date and a list of four sections. */
const TODAY = 372;
const HEADER = 88;

export interface Strata {
  /** Top edge of each layer, in px from the top of the scene. */
  tops: number[];
  /** Shared center of every circle. */
  center: number;
}

function frameAt(stop: number, width: number, height: number): Strata {
  const narrow = width < NARROW;
  const band = narrow ? 46 : 54;
  const sky = narrow ? 66 : 70;
  const stacked = (i: number) => height - band * (LAYERS.length - i) - 6;
  const tops = LAYERS.map((_, i) => {
    if (stop > 0) return i <= stop ? sky + i * RING : stacked(i);
    if (i > 0) return stacked(i);
    return Math.max(HEADER, Math.min(height * 0.235, stacked(1) - TODAY));
  });
  if (stop === CORE) return { tops, center: tops[CORE] + (height - tops[CORE]) * 0.49 };
  const radius = Math.max(width, 720) * [2.1, 1.7, 1.35, 1.05, 0.85][stop];
  return { tops, center: Math.max(tops[0] + radius, tops[CORE] + height * 0.45) };
}

export function strataAt(depth: number, width: number, height: number): Strata {
  const stop = Math.min(CORE - 1, Math.floor(depth));
  const t = depth - stop;
  const a = frameAt(stop, width, height);
  const b = frameAt(stop + 1, width, height);
  const tops = a.tops.map((top, i) => top + (b.tops[i] - top) * t);
  // Blend how curved the core is, not where the center sits: the center moves
  // by thousands of px between stops, which would do all its moving at the end.
  const curveA = 1 / (a.center - a.tops[CORE]);
  const curveB = 1 / (b.center - b.tops[CORE]);
  return { tops, center: tops[CORE] + 1 / (curveA + (curveB - curveA) * t) };
}

/** Radius and half-angle for a layer's curved label. */
export function labelArc(strata: Strata, i: number, depth: number, width: number) {
  const inset = i < depth ? 23 : width < NARROW ? 30 : 35;
  const radius = strata.center - strata.tops[i] - inset;
  return { radius, angle: Math.min(radius * 1.35, width * 0.7) / radius };
}

/** Where a layer's own page sits, and how much room it has. */
export function panelBox(strata: Strata, i: number, width: number, height: number) {
  const top = strata.tops[i];
  const radius = strata.center - top;
  if (i === CORE) {
    const y = top + Math.min(74, radius * 0.24);
    return {
      top: y,
      height: strata.center + radius * 0.7 - y,
      width: Math.min(640, width - 48, radius * 1.4),
    };
  }
  const y = top + (i === 0 ? 16 : width < NARROW ? 34 : Math.min(58, height * 0.06));
  return { top: y, height: strata.tops[i + 1] - 14 - y, width: Math.min(640, width - 32) };
}
