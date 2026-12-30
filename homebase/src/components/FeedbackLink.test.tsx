import { render, screen } from "@testing-library/react";
import { expect, it } from "vite-plus/test";
import { FeedbackLink } from "./FeedbackLink";

it("opens GitHub's new issue page in its own tab, so the journal stays open", () => {
  render(<FeedbackLink />);
  const link = screen.getByRole("link", { name: "Feedback" });
  expect(link).toHaveAttribute("href", "https://github.com/meninoebom/homebase/issues/new/choose");
  expect(link).toHaveAttribute("target", "_blank");
});
