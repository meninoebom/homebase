// The home page's colors for a given time of day. Text on a layer is always
// whichever of ink or white reads better there, so a palette change here is
// safe as long as daylight.test.ts passes.

export type Rgb = readonly [number, number, number];

export interface Daylight {
  skyTop: Rgb;
  skyBottom: Rgb;
  /** Today, week, month, year, life goals, life values. */
  layers: readonly Rgb[];
  /** 0 in daylight, 1 at night. The core glows harder in the dark. */
  dark: number;
}

const CORE = "#ffb52e";
const NIGHT = ["#0a1038", "#2b3c8c", "#2a4a86", "#23396f", "#1f2c5c", "#251f50", "#4d1b4c"];

// hour, then sky top, sky bottom, today, week, month, year, life goals
const KEYFRAMES: readonly (readonly [number, readonly string[]])[] = [
  [0, NIGHT],
  [4.6, NIGHT],
  [6.3, ["#ef8f7e", "#fdd9ac", "#c98193", "#93628f", "#64508a", "#4d3c78", "#7f2f63"]],
  [9, ["#7cc7ea", "#e3f4ee", "#6dbb8d", "#237a72", "#2c6c90", "#4c4a90", "#923a76"]],
  [13, ["#2f9be6", "#c0e7fa", "#54b05a", "#1f7564", "#275f80", "#473f82", "#8c2f6b"]],
  [17, ["#5aa6dc", "#fbe0a8", "#8aa84a", "#44735a", "#3a5a76", "#4d3b78", "#8c2d62"]],
  [18.8, ["#ee5a36", "#ffc65c", "#c04f45", "#8e3459", "#632c66", "#47265f", "#7d2355"]],
  [20.6, ["#33285f", "#c4586a", "#5a3468", "#43295f", "#332354", "#30204f", "#5f1e4d"]],
  [22, NIGHT],
  [24, NIGHT],
];

function parse(hex: string): Rgb {
  const n = Number.parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}

export function mix(a: Rgb, b: Rgb, t: number): Rgb {
  const at = (i: 0 | 1 | 2) => Math.round(a[i] + (b[i] - a[i]) * t);
  return [at(0), at(1), at(2)];
}

export function css([r, g, b]: Rgb): string {
  return `rgb(${r}, ${g}, ${b})`;
}

export function hourOf(date: Date): number {
  return date.getHours() + date.getMinutes() / 60;
}

export function daylightAt(hour: number): Daylight {
  const next = Math.max(
    1,
    KEYFRAMES.findIndex(([h]) => h > hour),
  );
  const [fromHour, from] = KEYFRAMES[next - 1];
  const [toHour, to] = KEYFRAMES[next];
  const t = (hour - fromHour) / (toHour - fromHour);
  const [skyTop, skyBottom, ...layers] = from.map((hex, i) => mix(parse(hex), parse(to[i]), t));
  const dark = hour < 12 ? (6 - hour) / 1.4 : (hour - 19.6) / 1.8;
  return {
    skyTop,
    skyBottom,
    layers: [...layers, parse(CORE)],
    dark: Math.min(1, Math.max(0, dark)),
  };
}

/** Opacity of the core's glow where it meets the layer above it. */
export function glowStrength(dark: number): number {
  return 0.32 + 0.22 * dark;
}

// Pure black: a mid-tone color needs it to reach 4.5:1 with either choice.
const INK: Rgb = [0, 0, 0];
const WHITE: Rgb = [255, 255, 255];

function luminance(color: Rgb): number {
  const [r, g, b] = color.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Ink or white, whichever reads better on this color. */
export function textOn(background: Rgb): Rgb {
  return contrast(WHITE, background) > contrast(INK, background) ? WHITE : INK;
}
