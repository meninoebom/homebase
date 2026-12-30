import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { TodayPanel } from "./TodayPanel";
import { defaultConfig } from "../lib/config";
import { useRitualStore } from "../store/ritual";

const NOW = new Date(2026, 11, 28, 9);
const EMPTY = { loaded: false, config: null, drafts: {}, draftsError: false };
afterEach(() => useRitualStore.setState(EMPTY));

describe("TodayPanel", () => {
  it("lists every section with its question and marks the next blank one", () => {
    useRitualStore.setState({
      loaded: true,
      config: defaultConfig(),
      drafts: { dreams: "**A house** by the sea.\n\nMore." },
    });
    render(<TodayPanel now={NOW} onOpen={() => {}} />);
    expect(screen.getByText("Monday, December 28")).toBeInTheDocument();
    const rows = screen.getAllByRole("button");
    expect(rows).toHaveLength(defaultConfig().slots.length);
    expect(rows[0]).toHaveTextContent("DreamsA house by the sea.Keep writing");
    expect(rows[1]).toHaveTextContent("What's alive in you right now?Write");
    expect(rows.map((row) => row.dataset.next)).toEqual(["false", "true", "false", "false"]);
  });

  it("opens the section that was chosen", () => {
    const onOpen = vi.fn();
    useRitualStore.setState({ loaded: true, config: defaultConfig(), drafts: {} });
    render(<TodayPanel now={NOW} onOpen={onOpen} />);
    fireEvent.click(screen.getByRole("button", { name: /Gratitude/ }));
    expect(onOpen).toHaveBeenCalledWith("gratitude");
  });

  it("does not pass an unreadable day off as a blank one", () => {
    useRitualStore.setState({ loaded: true, config: defaultConfig(), draftsError: true });
    render(<TodayPanel now={NOW} onOpen={() => {}} />);
    expect(screen.getByRole("button")).toHaveTextContent("couldn’t be opened");
  });

  it("says so when there are no sections", () => {
    useRitualStore.setState({ loaded: true, config: { ...defaultConfig(), slots: [] } });
    render(<TodayPanel now={NOW} onOpen={() => {}} />);
    expect(screen.getByRole("button")).toHaveTextContent("no sections yet");
  });
});
