// Tests for StarterPracticeChooser — the first-run practice picker. It's
// the one presentational piece of SetupGate; the surrounding gate wires the
// File System Access plumbing (jsdom has no showDirectoryPicker), untested
// by repo convention.

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { MissingFolder, StarterPracticeChooser, UnsupportedBrowser } from "./SetupGate";
import { layoutPresets } from "../lib/config";

describe("StarterPracticeChooser", () => {
  const presets = layoutPresets();

  it("lists every starter practice with its description", () => {
    render(
      <StarterPracticeChooser
        presets={presets}
        defaultPresetId="morning-ritual"
        onChoose={() => {}}
      />,
    );
    for (const preset of presets) {
      expect(screen.getByText(preset.title)).toBeInTheDocument();
      expect(screen.getByText(preset.description)).toBeInTheDocument();
    }
  });

  it("preselects the default preset so clicking straight through keeps today's behavior", () => {
    render(
      <StarterPracticeChooser
        presets={presets}
        defaultPresetId="morning-ritual"
        onChoose={() => {}}
      />,
    );
    const radio = screen.getByRole("radio", { name: /morning ritual/i });
    expect(radio).toBeChecked();
    expect(screen.getByRole("button", { name: /start with morning ritual/i })).toBeInTheDocument();
  });

  it("calls onChoose with the default when Start is clicked without changing selection", () => {
    const onChoose = vi.fn();
    render(
      <StarterPracticeChooser
        presets={presets}
        defaultPresetId="morning-ritual"
        onChoose={onChoose}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /start with morning ritual/i }));
    expect(onChoose).toHaveBeenCalledOnce();
    expect(onChoose.mock.calls[0][0].id).toBe("morning-ritual");
  });

  it("calls onChoose with the practice the user selects", () => {
    const onChoose = vi.fn();
    render(
      <StarterPracticeChooser
        presets={presets}
        defaultPresetId="morning-ritual"
        onChoose={onChoose}
      />,
    );
    fireEvent.click(screen.getByRole("radio", { name: /evening shutdown/i }));
    fireEvent.click(screen.getByRole("button", { name: /start with evening shutdown/i }));
    expect(onChoose).toHaveBeenCalledOnce();
    expect(onChoose.mock.calls[0][0].id).toBe("evening-shutdown");
  });

  it("explains that the choice is only a starting point", () => {
    render(
      <StarterPracticeChooser
        presets={presets}
        defaultPresetId="morning-ritual"
        onChoose={() => {}}
      />,
    );
    expect(screen.getByText(/starting point/i)).toBeInTheDocument();
  });
});

describe("UnsupportedBrowser", () => {
  it("says what Homebase is before saying how to open it", () => {
    for (const mobile of [true, false]) {
      const { unmount } = render(<UnsupportedBrowser mobile={mobile} />);
      expect(screen.getByRole("heading", { name: /journal/i })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: /full example/i })).toHaveAttribute(
        "href",
        expect.stringContaining("welcome"),
      );
      unmount();
    }
  });

  it("tells a desktop visitor which browsers work, without promising the others", () => {
    render(<UnsupportedBrowser mobile={false} />);
    expect(screen.getByText(/Chrome, Edge, Brave, Arc or Opera/i)).toBeInTheDocument();
    expect(screen.getByText(/chosen not to support/i)).toBeInTheDocument();
    expect(screen.queryByText(/don't yet|doesn't yet|not yet/i)).not.toBeInTheDocument();
  });

  it("tells a phone visitor the device is the problem, not the browser", () => {
    render(<UnsupportedBrowser mobile={true} />);
    expect(screen.getByText(/on a computer/i)).toBeInTheDocument();
    expect(screen.getByText(/no phone or tablet browser/i)).toBeInTheDocument();
  });

  it("offers a way to carry the link to a browser that works", () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });

    render(<UnsupportedBrowser mobile={true} />);
    fireEvent.click(screen.getByRole("button", { name: /copy link/i }));

    expect(writeText).toHaveBeenCalledWith("https://homebase.you/");
    vi.unstubAllGlobals();
  });
});

describe("MissingFolder", () => {
  it("names the folder that went missing and says the writing was not deleted", () => {
    render(<MissingFolder name="journal" onChoose={() => {}} />);
    expect(screen.getByText("journal")).toBeInTheDocument();
    expect(screen.getByText(/never deletes your files/i)).toBeInTheDocument();
  });

  it("offers to choose the folder again", () => {
    const onChoose = vi.fn();
    render(<MissingFolder name={null} onChoose={onChoose} />);
    fireEvent.click(screen.getByRole("button", { name: /choose folder/i }));
    expect(onChoose).toHaveBeenCalledOnce();
  });
});
