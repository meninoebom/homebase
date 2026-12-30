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

export const CORE_COLOR = "#efa93d";
const NIGHT = ["#0b1030", "#2b3869", "#2c4773", "#243864", "#1f2a53", "#241f49", "#482044"];

// hour, then sky top, sky bottom, today, week, month, year, life goals
// Rows sit closer together where the hues change sides, morning and evening:
// blending straight from rose to green passes through gray.
const KEYFRAMES: readonly (readonly [number, readonly string[]])[] = [
  [0, NIGHT],
  [4.6, NIGHT],
  [6.3, ["#dc9486", "#f3d9b9", "#b98492", "#876384", "#5e5080", "#493c6e", "#723259"]],
  [7, ["#c6a3bf", "#f8dcba", "#c79a84", "#6a7793", "#565285", "#4a4072", "#762f5f"]],
  [7.6, ["#a9b9cf", "#f6e3c4", "#c3a883", "#537191", "#4c5a80", "#4a4377", "#7a3965"]],
  [9, ["#90c0d5", "#e7efe8", "#82b098", "#2f7069", "#325f7b", "#4a487d", "#82416c"]],
  [13, ["#569fd2", "#cee5ee", "#6ea475", "#2d6a60", "#305972", "#443f71", "#7c3860"]],
  [17, ["#78a6c3", "#f0ddb5", "#98a16e", "#4c6c5e", "#3e566b", "#4a3d6b", "#7c365a"]],
  [17.5, ["#ab9ac4", "#f5d79f", "#c6a45c", "#55607a", "#475371", "#483969", "#773457"]],
  [18, ["#d08a99", "#f5cf90", "#bf8c56", "#5f4f7c", "#513b68", "#473264", "#763053"]],
  [18.8, ["#dd674a", "#f2c375", "#b05649", "#7e3b54", "#59315d", "#412957", "#6f2a4e"]],
  [20.6, ["#32294f", "#ad606d", "#533760", "#3f2b53", "#31254b", "#2d214a", "#562145"]],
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
    layers: [...layers, parse(CORE_COLOR)],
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

/** Top and bottom of a strip of sky that text can sit anywhere on. */
export function skyBand(hour: number): [Rgb, Rgb] {
  const { skyTop, skyBottom } = daylightAt(hour);
  return [skyTop, mix(skyTop, skyBottom, 0.12)];
}
