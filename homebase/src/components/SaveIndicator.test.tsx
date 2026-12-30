import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { SaveIndicator } from "./SaveIndicator";

describe("SaveIndicator", () => {
  it("shows nothing before the first save", () => {
    const { container } = render(<SaveIndicator status="idle" />);
    expect(container.firstChild).toBeNull();
  });

  it.each(["saving", "saved"] as const)("says %s in words", (status) => {
    render(<SaveIndicator status={status} />);
    expect(screen.getByText(status)).toBeTruthy();
  });

  it("announces a failed save and says the edits are still there", () => {
    render(<SaveIndicator status="error" />);
    expect(screen.getByRole("alert").textContent).toMatch(/couldn't save.*still here/i);
  });
});
