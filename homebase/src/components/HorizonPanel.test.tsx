import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vite-plus/test";
import { HorizonPanel } from "./HorizonPanel";
import type { Horizon } from "../lib/period-key";
import { useStrategyStore, type RowState } from "../store/strategy";

const initial = useStrategyStore.getState().rows;
afterEach(() => useStrategyStore.setState({ rows: initial }));

function show(horizon: Horizon, patch: Partial<RowState>) {
  useStrategyStore.setState((s) => ({
    rows: { ...s.rows, [horizon]: { ...s.rows[horizon], ...patch } },
  }));
  render(<HorizonPanel horizon={horizon} active={false} onOpen={() => {}} />);
}

describe("HorizonPanel", () => {
  it("names the current period for a horizon that has one", () => {
    show("week", { loaded: true });
    expect(screen.getByRole("heading", { name: "This week" })).toBeInTheDocument();
    expect(screen.getByText(/^Week \d{1,2}, \d{4}$/)).toBeInTheDocument();
  });

  it("invites writing when the horizon is empty", () => {
    show("life-values", { loaded: true, content: "" });
    expect(screen.getByRole("button", { name: "Begin" })).toBeInTheDocument();
  });

  it("says nothing about an empty page until the file has been read", () => {
    show("life-values", { loaded: false, content: "" });
    expect(screen.queryByRole("button", { name: "Begin" })).toBeNull();
  });

  it("shows an unreadable file as an error, never as an empty page", () => {
    show("life-values", { loadError: true, content: "" });
    expect(screen.getByRole("alert")).toHaveTextContent(/couldn.t be opened/i);
    expect(screen.queryByRole("button", { name: "Begin" })).toBeNull();
  });

  it("shows carried text with where it came from", () => {
    const content = "Lead.\n\n- one";
    show("week", { loaded: true, content, carryOver: { content, sourcePeriod: "2026-W18" } });
    expect(screen.getByText(/Carried from/)).toBeInTheDocument();
    expect(screen.getByText("one")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Open/ })).toBeInTheDocument();
  });
});
