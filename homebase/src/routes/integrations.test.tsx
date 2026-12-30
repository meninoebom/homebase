import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { AI_PRIMER } from "../lib/reflect/primer";
import { IntegrationsContent } from "./integrations";

const writeText = vi.fn();

function renderContent(overrides: Partial<Parameters<typeof IntegrationsContent>[0]> = {}) {
  const props = {
    onBack: vi.fn(),
    getSetupMessage: async () => "setup message",
    getContext: async () => "my context",
    getDigest: async () => "my digest",
    ...overrides,
  };
  render(<IntegrationsContent {...props} />);
  return props;
}

const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

describe("IntegrationsContent", () => {
  beforeEach(() => {
    writeText.mockReset().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  });

  it("says what stays private", () => {
    renderContent();
    expect(screen.getByText(/nothing leaves your machine/i)).toBeInTheDocument();
    expect(screen.getByText(/daily entries stay closed unless you ask/i)).toBeInTheDocument();
    expect(screen.getByText(/not a lock/i)).toBeInTheDocument();
  });

  it.each([
    ["Copy setup message", "setup message"],
    ["Copy my current context", "my context"],
    ["Copy AI primer", AI_PRIMER],
    ["Copy last 30 days", "my digest"],
  ])("%s puts the right text on the clipboard", async (label, text) => {
    renderContent();
    press(label);
    expect(await screen.findByRole("button", { name: "Copied ✓" })).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledExactlyOnceWith(text);
  });

  it("can't be pressed twice while gathering", () => {
    renderContent({ getDigest: () => new Promise(() => {}) });
    press("Copy last 30 days");
    expect(screen.getByRole("button", { name: "Gathering…" })).toBeDisabled();
  });

  it("says so when nothing has been written yet", async () => {
    renderContent({ getContext: async () => null });
    press("Copy my current context");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "There's nothing to copy yet. Write your values or goals first.",
    );
    expect(writeText).not.toHaveBeenCalled();
  });

  it("tells a folder failure from a clipboard failure", async () => {
    renderContent({ getDigest: () => Promise.reject(new Error("gone")) });
    press("Copy last 30 days");
    expect(await screen.findByRole("alert")).toHaveTextContent(/couldn't read your folder/i);
  });

  it("surfaces a blocked clipboard instead of looking inert", async () => {
    writeText.mockRejectedValue(new Error("denied"));
    renderContent();
    press("Copy AI primer");
    expect(await screen.findByRole("alert")).toHaveTextContent(/couldn't reach your clipboard/i);
  });

  it("goes home when Homebase is clicked", () => {
    const { onBack } = renderContent();
    fireEvent.click(screen.getByRole("button", { name: /homebase/i }));
    expect(onBack).toHaveBeenCalledOnce();
  });
});
