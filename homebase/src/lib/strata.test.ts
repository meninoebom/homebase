import { describe, expect, it } from "vite-plus/test";
import { CORE, LAYERS, panelBox, strataAt } from "./strata";

const SIZES = [
  [1440, 900],
  [1280, 640],
  [390, 844],
] as const;
const DEPTHS = Array.from({ length: 51 }, (_, i) => i / 10);

describe("strataAt", () => {
  it("keeps every layer inside the one above it at every depth", () => {
    for (const [w, h] of SIZES)
      for (const depth of DEPTHS) {
        const { tops, center } = strataAt(depth, w, h);
        for (let i = 1; i < tops.length; i++) expect(tops[i]).toBeGreaterThan(tops[i - 1]);
        expect(center).toBeGreaterThan(tops[CORE]);
      }
  });

  it("moves smoothly through each stop", () => {
    for (let stop = 1; stop < CORE; stop++) {
      const before = strataAt(stop - 1e-6, 1440, 900);
      const after = strataAt(stop, 1440, 900);
      expect(before.center).toBeCloseTo(after.center, 0);
      before.tops.forEach((top, i) => expect(top).toBeCloseTo(after.tops[i], 1));
    }
  });

  it("gives every layer's page room to read, even in a short window", () => {
    for (const [w, h] of SIZES)
      LAYERS.forEach((_, i) => {
        const box = panelBox(strataAt(i, w, h), i, w, h);
        expect(box.height).toBeGreaterThan(150);
        expect(box.width).toBeGreaterThan(250);
      });
  });
});
