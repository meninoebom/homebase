import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { AiNote, rememberAiNote } from "./AiNote";

describe("AiNote", () => {
  beforeEach(() => {
    const saved = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => saved.set(key, value),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("opens the setup page", () => {
    const onOpen = vi.fn();
    render(<AiNote onOpen={onOpen} />);
    fireEvent.click(screen.getByRole("button", { name: "Set it up" }));
    expect(onOpen).toHaveBeenCalledOnce();
  });

  it("stays gone once dismissed", () => {
    const first = render(<AiNote onOpen={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(screen.queryByText(/your ai can start/i)).not.toBeInTheDocument();
    first.unmount();
    render(<AiNote onOpen={vi.fn()} />);
    expect(screen.queryByText(/your ai can start/i)).not.toBeInTheDocument();
  });

  it("doesn't show to someone who has already found the page", () => {
    rememberAiNote();
    render(<AiNote onOpen={vi.fn()} />);
    expect(screen.queryByText(/your ai can start/i)).not.toBeInTheDocument();
  });
});
