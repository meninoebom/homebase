// A page off the home page: a strip of the current sky with the way back and
// the title, then plain cards. The colors come from lib/daylight.ts.

import type { CSSProperties, HTMLAttributes, ReactNode } from "react";
import { useNow } from "../hooks/useNow";
import { useTitleBarColor } from "../hooks/useTitleBarColor";
import { css, daylightAt, hourOf, skyBand, textOn } from "../lib/daylight";
import { LAYERS, type LayerId } from "../lib/strata";

export function skyBar(now: Date): CSSProperties {
  const [top, bottom] = skyBand(hourOf(now));
  return {
    background: `linear-gradient(${css(top)}, ${css(bottom)})`,
    color: css(textOn(top)),
  };
}

interface RoomProps {
  title: string;
  intro: ReactNode;
  onHome: () => void;
  children: ReactNode;
}

export function Room({ title, intro, onHome, children }: RoomProps) {
  const now = useNow();
  useTitleBarColor(daylightAt(hourOf(now)).skyTop);
  return (
    <main className="room">
      <header className="room__bar" style={skyBar(now)}>
        <button type="button" className="room__home" onClick={onHome}>
          <span aria-hidden="true">←</span> Homebase
        </button>
        <h1>{title}</h1>
        <p>{intro}</p>
      </header>
      {children}
    </main>
  );
}

interface SheetPageProps extends HTMLAttributes<HTMLElement> {
  layer: LayerId;
  onHome: () => void;
  actions?: ReactNode;
  children: ReactNode;
}

/** A page you write on: a white sheet on the color of the layer it belongs to. */
export function SheetPage({ layer, onHome, actions, children, ...rest }: SheetPageProps) {
  const color = daylightAt(hourOf(useNow())).layers[LAYERS.indexOf(layer)];
  useTitleBarColor(color);
  return (
    <main {...rest} className="strategy-scope layer-page" style={{ background: css(color) }}>
      <div className="layer-page__bar" style={{ color: css(textOn(color)) }}>
        <button type="button" onClick={onHome}>
          <span aria-hidden="true">←</span> Homebase
        </button>
        {actions && <div>{actions}</div>}
      </div>
      <div className="layer-page__sheet">{children}</div>
    </main>
  );
}

// Top edge of each layer in the art's 1600 x 1000 box, surface first. Wide and
// shallow like the home page, so choosing a folder feels like stepping into it.
const TOPS = [250, 660, 730, 800, 870, 940];
const CENTER = 2500;

/** The home page's sphere, seen from outside, with one white sheet in front. */
export function Doorway({ children }: { children: ReactNode }) {
  const { skyTop, skyBottom, layers } = daylightAt(hourOf(useNow()));
  useTitleBarColor(skyTop);
  return (
    <main
      className="doorway"
      style={{ background: `linear-gradient(${css(skyTop)}, ${css(skyBottom)} 70%)` }}
    >
      <svg
        className="doorway__art"
        viewBox="0 0 1600 1000"
        preserveAspectRatio="xMidYMax slice"
        aria-hidden="true"
      >
        {layers.map((color, i) => (
          <circle key={TOPS[i]} cx="800" cy={CENTER} r={CENTER - TOPS[i]} fill={css(color)} />
        ))}
      </svg>
      <div className="doorway__sheet">{children}</div>
    </main>
  );
}
