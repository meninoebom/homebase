// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import { AI_PRIMER } from "./src/lib/reflect/primer";

const readSkill = (name: string) => readFileSync(`../skill/${name}/SKILL.md`, "utf8");

const LAYOUT = [
  "YYYY-MM-DD.md",
  "values.md",
  "life-goals.md",
  "year-YYYY.md",
  "month-YYYY-MM.md",
  "week-YYYY-Www.md",
];

describe("every description of the folder layout agrees", () => {
  it.each([
    ["primer", AI_PRIMER],
    ["homebase-reflection skill", readSkill("homebase-reflection")],
    ["homebase-context skill", readSkill("homebase-context")],
  ])("%s names each file convention", (_name, text) => {
    for (const convention of LAYOUT) expect(text).toContain(convention);
  });
});

describe("homebase-context skill", () => {
  it("keeps daily files closed unless the user asks", () => {
    expect(readSkill("homebase-context")).toContain("## Daily files: only when the user asks");
  });
});
