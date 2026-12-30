import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { HorizonInvitation } from "./HorizonInvitation";

describe("HorizonInvitation", () => {
  it.each([
    ["week", /matters most this week/],
    ["month", /a good month/],
    ["year", /this year about/],
    ["life-goals", /really good at/],
    ["life-values", /want to live/],
  ] as const)("asks a question about %s and shows an example", (horizon, question) => {
    render(<HorizonInvitation horizon={horizon} />);
    expect(screen.getByText(question)).toBeInTheDocument();
    expect(screen.getByText("For example:")).toBeInTheDocument();
  });

  it("says a new period opens with the last one's text", () => {
    render(<HorizonInvitation horizon="week" />);
    expect(screen.getByText(/Next week opens with what you write here/)).toBeInTheDocument();
  });
});
