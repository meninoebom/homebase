import { useEffect } from "react";
import { css, type Rgb } from "../lib/daylight";

/** Colors the installed app's title bar to match the top of the current page. */
export function useTitleBarColor(color: Rgb) {
  const value = css(color);
  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", value);
  }, [value]);
}
