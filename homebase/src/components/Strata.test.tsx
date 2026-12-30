import { createEvent, fireEvent, render, screen } from "@testing-library/react";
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

function scene(at: LayerId, onTravel: (to: LayerId) => void) {
  return (
    <Strata
      at={at}
      now={new Date(2026, 11, 28, 9)}
      previews={{ week: "Rest is the work" }}
      onTravel={onTravel}
      header={null}
      renderPanel={(id) => (
        <>
          <h2>{id}</h2>
          <div data-scroll data-testid={`text-${id}`} />
        </>
      )}
    />
  );
}

function show(at: LayerId) {
  const onTravel = vi.fn();
  render(scene(at, onTravel));
  return onTravel;
}

function wheel(timeStamp: number, deltaY = 40) {
  const main = screen.getByRole("main");
  const event = createEvent.wheel(main, { deltaY });
  Object.defineProperty(event, "timeStamp", { value: timeStamp });
  fireEvent(main, event);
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

  it("moves one layer with the arrow keys and returns to today with Escape", () => {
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

  it("offers the way back only when you are away from today", () => {
    show("day");
    expect(screen.queryByRole("button", { name: "Back to today" })).toBeNull();
  });
});

describe("scrolling", () => {
  it("moves one layer per gesture, however long its momentum lasts", () => {
    const onTravel = vi.fn();
    const { rerender } = render(scene("day", onTravel));
    wheel(1000);
    expect(onTravel).toHaveBeenCalledExactlyOnceWith("week");
    rerender(scene("week", onTravel));
    for (let time = 1016; time < 2000; time += 16) wheel(time);
    expect(onTravel).toHaveBeenCalledOnce();
    wheel(3000);
    expect(onTravel).toHaveBeenLastCalledWith("month");
  });

  it("holds the first push past the end of text you were scrolling", () => {
    const onTravel = show("month");
    const text = screen.getByTestId("text-month");
    Object.defineProperty(text, "scrollHeight", { value: 500 });
    Object.defineProperty(text, "clientHeight", { value: 300 });
    text.scrollBy = vi.fn();
    wheel(1000);
    expect(text.scrollBy).toHaveBeenCalledWith(0, 40);
    text.scrollTop = 200;
    wheel(1016);
    wheel(2000);
    expect(onTravel).not.toHaveBeenCalled();
    wheel(3000);
    expect(onTravel).toHaveBeenCalledExactlyOnceWith("year");
  });
});
