import { describe, expect, it } from "vite-plus/test";
import { contrast, daylightAt, glowStrength, hourOf, mix, skyBand, textOn } from "./daylight";

const EVERY_TEN_MINUTES = Array.from({ length: 145 }, (_, i) => i / 6);

describe("daylightAt", () => {
  it("runs around the clock without a jump at midnight", () => {
    expect(daylightAt(0)).toEqual(daylightAt(24));
    for (const hour of EVERY_TEN_MINUTES) expect(daylightAt(hour).layers).toHaveLength(6);
  });

  it("never changes the core", () => {
    const core = daylightAt(12).layers[5];
    for (const hour of EVERY_TEN_MINUTES) expect(daylightAt(hour).layers[5]).toEqual(core);
  });

  it("reads the local clock", () => {
    expect(hourOf(new Date(2026, 11, 28, 18, 30))).toBe(18.5);
  });
});

describe("text contrast at every hour", () => {
  it("is at least 4.5 on every layer", () => {
    for (const hour of EVERY_TEN_MINUTES)
      for (const layer of daylightAt(hour).layers)
        expect(contrast(textOn(layer), layer)).toBeGreaterThanOrEqual(4.5);
  });

  it("is at least 4.5 on the goals layer where the core glows through it", () => {
    for (const hour of EVERY_TEN_MINUTES) {
      const { layers, dark } = daylightAt(hour);
      const glowing = mix(layers[4], layers[5], glowStrength(dark) * 0.85);
      expect(contrast(textOn(layers[4]), glowing)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("is at least 4.5 anywhere on the strip of sky above the calendar", () => {
    for (const hour of EVERY_TEN_MINUTES) {
      const [top, bottom] = skyBand(hour);
      expect(contrast(textOn(top), bottom)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("is at least 4.5 on the top of the sky, behind the page links", () => {
    for (const hour of EVERY_TEN_MINUTES) {
      const { skyTop } = daylightAt(hour);
      expect(contrast(textOn(skyTop), skyTop)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
