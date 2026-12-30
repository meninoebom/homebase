import { renderHook } from "@testing-library/react";
import { afterEach, expect, it } from "vite-plus/test";
import type { Rgb } from "../lib/daylight";
import { useTitleBarColor } from "./useTitleBarColor";

afterEach(() => document.head.replaceChildren());

it("follows the page's color, using the tag already in the document", () => {
  document.head.innerHTML = '<meta name="theme-color" content="#90c0d5">';
  const { rerender } = renderHook(({ color }) => useTitleBarColor(color), {
    initialProps: { color: [1, 2, 3] as Rgb },
  });
  const tags = document.querySelectorAll('meta[name="theme-color"]');
  expect(tags).toHaveLength(1);
  expect(tags[0].getAttribute("content")).toBe("rgb(1, 2, 3)");

  rerender({ color: [4, 5, 6] });
  expect(tags[0].getAttribute("content")).toBe("rgb(4, 5, 6)");
});
