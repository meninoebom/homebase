import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vite-plus/test";
import { TodayPanel } from "./TodayPanel";
import { defaultConfig } from "../lib/config";
import { useRitualStore } from "../store/ritual";

const NOW = new Date(2026, 11, 28, 9);
afterEach(() => useRitualStore.setState({ config: null, drafts: {} }));

describe("TodayPanel", () => {
  it("invites writing on an empty day", () => {
    render(<TodayPanel now={NOW} onOpen={() => {}} />);
    expect(screen.getByRole("button", { name: /What’s on your mind/ })).toBeInTheDocument();
    expect(screen.getByText("Monday, December 28")).toBeInTheDocument();
  });

  it("shows the first line of what is written today", () => {
    const config = defaultConfig();
    const [slot] = config.slots;
    useRitualStore.setState({ config, drafts: { [slot.id]: "**Slow** and clear.\n\nMore." } });
    render(<TodayPanel now={NOW} onOpen={() => {}} />);
    expect(
      screen.getByRole("button", { name: /Slow and clear.*Keep writing/ }),
    ).toBeInTheDocument();
  });
});
