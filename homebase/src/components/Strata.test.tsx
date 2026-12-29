import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { Strata } from "./Strata";
import type { LayerId } from "../lib/strata";

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
});

function show(at: LayerId) {
  const onTravel = vi.fn();
  render(
    <Strata
      at={at}
      now={new Date(2026, 11, 28, 9)}
      previews={{ week: "Rest is the work" }}
      onTravel={onTravel}
      header={null}
      renderPanel={(id) => <h2>{id}</h2>}
    />,
  );
  return onTravel;
}

describe("Strata", () => {
  it("travels to a layer when its name is pressed", () => {
    const onTravel = show("day");
    fireEvent.click(screen.getByRole("button", { name: "This year" }));
    expect(onTravel).toHaveBeenCalledWith("year");
  });

  it("only exposes the page of the layer you are on", () => {
    show("week");
    expect(screen.getByRole("heading", { name: "week" })).toBeVisible();
    expect(screen.getByText("month")).not.toBeVisible();
  });

  it("moves one layer with the arrow keys and surfaces with Escape", () => {
    const onTravel = show("month");
    fireEvent.keyDown(document, { key: "ArrowDown" });
    fireEvent.keyDown(document, { key: "ArrowUp" });
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onTravel.mock.calls.flat()).toEqual(["year", "week", "day"]);
  });

  it("stops at the core", () => {
    const onTravel = show("life-values");
    fireEvent.keyDown(document, { key: "ArrowDown" });
    expect(onTravel).not.toHaveBeenCalled();
  });

  it("offers the way back only below the surface", () => {
    show("day");
    expect(screen.queryByRole("button", { name: "Back to the surface" })).toBeNull();
  });
});
