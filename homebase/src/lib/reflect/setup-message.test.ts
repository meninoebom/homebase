import { describe, expect, it } from "vite-plus/test";
import { buildSetupMessage, CONTEXT_SKILL } from "./setup-message";

describe("buildSetupMessage", () => {
  it("names the folder and carries the whole skill", () => {
    const message = buildSetupMessage("Journal");
    expect(message).toContain('My Homebase folder is named "Journal". Ask me for');
    expect(CONTEXT_SKILL).toContain("name: homebase-context");
    expect(message.endsWith(CONTEXT_SKILL)).toBe(true);
  });

  it("still asks for the path when the name isn't known", () => {
    expect(buildSetupMessage(null)).toContain("2. Ask me for the folder's full path");
  });
});
