// The home page. Your writing is drawn as a cut through a sphere: today is the
// surface, each longer horizon is a layer beneath it, and your values are the
// core. Choosing a layer travels down to it.
//
// Every frame of that travel moves six circles, their labels and two panels,
// so draw() writes to the DOM through refs and React renders only the contents.

import { useCallback, useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { useTitleBarColor } from "../hooks/useTitleBarColor";
import { CORE_COLOR, css, daylightAt, glowStrength, hourOf, textOn } from "../lib/daylight";
import { CORE, LAYERS, labelArc, panelBox, strataAt, type LayerId } from "../lib/strata";

export const LAYER_TITLE: Record<LayerId, string> = {
  day: "Today",
  week: "This week",
  month: "This month",
  year: "This year",
  "life-goals": "Life goals",
  "life-values": "Life values",
};

const NARROW = 760;
const WHEEL_QUIET_MS = 180;
const NUDGE_PX = 8;

interface Props {
  at: LayerId;
  now: Date;
  /** One line per layer, shown beside its name while you are above it. */
  previews: Partial<Record<LayerId, string | null>>;
  onTravel: (to: LayerId) => void;
  header: ReactNode;
  renderPanel: (id: LayerId) => ReactNode;
}

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

function shorten(text: string, max: number): string {
  if (max < 22) return "";
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 12)).trimEnd()}…`;
}

export function Strata({ at, now, previews, onTravel, header, renderPanel }: Props) {
  const goal = LAYERS.indexOf(at);
  const scene = useRef<HTMLElement>(null);
  const depth = useRef(goal);
  const hour = hourOf(now);
  useTitleBarColor(daylightAt(hour).skyTop);

  const draw = useCallback(() => {
    const root = scene.current;
    if (!root) return;
    const width = root.clientWidth || 1280;
    const height = root.clientHeight || 800;
    const d = depth.current;
    const strata = strataAt(d, width, height);
    const light = daylightAt(hour);
    const x = width / 2;
    const get = <T extends Element>(part: string) =>
      root.querySelector<T>(`[data-part="${part}"]`)!;

    root.style.background = css(light.skyBottom);
    get<HTMLElement>("header").style.color = css(textOn(light.skyTop));
    get("sky-top").setAttribute("stop-color", css(light.skyTop));
    get("sky-bottom").setAttribute("stop-color", css(light.skyBottom));
    get("air").setAttribute("height", String(Math.max(90, strata.tops[0] + 90)));

    LAYERS.forEach((_, i) => {
      const radius = strata.center - strata.tops[i];
      const near = Math.max(0, 1 - Math.abs(d - i) * 2.2);
      const passed = i < d;
      const text = css(textOn(light.layers[i]));

      const circle = get(`circle-${i}`);
      circle.setAttribute("cx", String(x));
      circle.setAttribute("cy", String(strata.center));
      circle.setAttribute("r", String(radius));
      if (i < CORE) circle.setAttribute("fill", css(light.layers[i]));

      const { radius: r, angle } = labelArc(strata, i, d, width);
      const dx = Math.sin(angle) * r;
      const y = strata.center - Math.cos(angle) * r;
      get(`arc-${i}`).setAttribute("d", `M${x - dx} ${y}A${r} ${r} 0 0 1 ${x + dx} ${y}`);
      const label = get(`label-${i}`);
      label.setAttribute("fill", text);
      label.setAttribute("opacity", String(Math.max(0, 1 - near * 3)));
      label.setAttribute("font-size", passed ? "16" : "20");
      const preview = get<SVGElement>(`preview-${i}`);
      // A long label on a tight curve would run downhill off the screen.
      const room = Math.min(width * 0.66, 720, 2 * Math.sqrt(2 * r * 26)) - 130;
      preview.textContent =
        passed || width < NARROW ? "" : shorten(preview.dataset.text ?? "", room / 8.8);

      const gap = (strata.tops[i + 1] ?? height) - strata.tops[i];
      const button = get<HTMLElement>(`go-${i}`);
      button.style.top = `${strata.tops[i] + 4}px`;
      button.style.height = `${Math.max(24, Math.min(gap, 54) - 8)}px`;
      button.style.color = text;
      button.style.display = Math.abs(d - i) < 0.5 ? "none" : "";

      const panel = get<HTMLElement>(`panel-${i}`);
      const shown = near > 0.02;
      panel.style.visibility = shown ? "visible" : "hidden";
      if (shown) {
        const box = panelBox(strata, i, width, height);
        panel.style.top = `${box.top - (d - i) * 40}px`;
        panel.style.height = `${Math.max(0, box.height)}px`;
        panel.style.width = `${box.width}px`;
        panel.style.opacity = String(near);
        panel.style.color = text;
      }
    });

    const core = strata.center - strata.tops[CORE];
    const reach = core + Math.min(core * 0.42, 90 + light.dark * 70);
    const glow = get("glow");
    glow.setAttribute("cx", String(x));
    glow.setAttribute("cy", String(strata.center));
    glow.setAttribute("r", String(reach));
    get("glow-edge").setAttribute("offset", String((core / reach) * 0.99));
    get("glow-edge").setAttribute("stop-opacity", String(glowStrength(light.dark)));
  }, [hour]);

  // No dependency list: a render can change a label's text, which draw() fits
  // to the window.
  useLayoutEffect(draw);

  useEffect(() => {
    const observer = new ResizeObserver(draw);
    if (scene.current) observer.observe(scene.current);
    return () => observer.disconnect();
  }, [draw]);

  const drawLatest = useRef(draw);
  useEffect(() => {
    drawLatest.current = draw;
  }, [draw]);

  useEffect(() => {
    const from = depth.current;
    if (from === goal) return;
    // The button that was pressed disappears on arrival, so focus moves on to
    // the page it opened instead of falling back to the top of the document.
    const arrive = () => {
      scene.current
        ?.querySelector<HTMLElement>(`[data-part="panel-${goal}"] h2`)
        ?.focus({ preventScroll: true });
    };
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      depth.current = goal;
      drawLatest.current();
      arrive();
      return;
    }
    const distance = Math.abs(goal - from);
    const duration = 700 + distance * 300;
    let start: number | null = null;
    let frame = requestAnimationFrame(function step(time) {
      start ??= time;
      const t = Math.min(1, (time - start) / duration);
      depth.current = t === 1 ? goal : from + (goal - from) * ease(t);
      drawLatest.current();
      if (t < 1) frame = requestAnimationFrame(step);
      else arrive();
    });
    return () => cancelAnimationFrame(frame);
  }, [goal]);

  // One wheel gesture moves one layer. A trackpad keeps sending events after
  // the fingers lift, so a gesture only ends once the events stop, and it has
  // to outlive the travel it starts or its tail would set off another one.
  //
  // Text with room to scroll gets the whole gesture. When it runs out it gives
  // slightly, and the next push the same way is held too, because that push is
  // usually someone checking whether there is more. The one after it travels.
  const wheel = useRef({
    last: -Infinity,
    pushed: 0,
    reading: false,
    spent: false,
    nudged: false,
    held: 0,
  });
  useEffect(() => {
    const root = scene.current;
    if (!root) return;
    const onWheel = (e: WheelEvent) => {
      const way = Math.sign(e.deltaY);
      if (!way || e.ctrlKey || document.querySelector('[role="dialog"]')) return;
      if (document.documentElement.scrollHeight > window.innerHeight + 1) return;
      const gesture = wheel.current;
      const text = root.querySelector<HTMLElement>(`[data-part="panel-${goal}"] [data-scroll]`);
      const below = text ? text.scrollHeight - text.clientHeight - text.scrollTop : 0;
      const room = way > 0 ? below : (text?.scrollTop ?? 0);
      if (e.timeStamp - gesture.last > WHEEL_QUIET_MS) {
        gesture.reading = room > 1;
        gesture.spent = false;
        gesture.nudged = false;
        gesture.pushed = 0;
      }
      gesture.last = e.timeStamp;
      if (gesture.spent) return;

      const nudge = () => {
        if (gesture.nudged) return;
        gesture.nudged = true;
        if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
        text?.animate?.([{}, { transform: `translateY(${-way * NUDGE_PX}px)` }, {}], {
          duration: 380,
          easing: "ease-out",
        });
      };

      if (gesture.reading) {
        gesture.held = way;
        if (room <= 1) nudge();
        else if (!text?.contains(e.target as Node)) text?.scrollBy(0, e.deltaY);
        return;
      }
      gesture.pushed += e.deltaY;
      if (Math.abs(gesture.pushed) < 30) return;
      gesture.spent = true;
      const held = gesture.held === way;
      gesture.held = 0;
      if (held) {
        nudge();
        return;
      }
      const next = goal + way;
      if (next >= 0 && next <= CORE) onTravel(LAYERS[next]);
    };
    root.addEventListener("wheel", onWheel, { passive: true });
    return () => root.removeEventListener("wheel", onWheel);
  }, [goal, onTravel]);

  useEffect(() => {
    wheel.current.held = 0;
  }, [goal]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.querySelector('[role="dialog"]')) return;
      const next = { ArrowDown: goal + 1, ArrowUp: goal - 1, Escape: 0 }[e.key];
      if (next === undefined || next < 0 || next > CORE || next === goal) return;
      e.preventDefault();
      onTravel(LAYERS[next]);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [goal, onTravel]);

  return (
    <main ref={scene} className="strata" data-deep={goal > 0}>
      <svg className="strata__art" aria-hidden="true">
        <defs>
          <linearGradient id="strata-sky" x1="0" y1="0" x2="0" y2="1">
            <stop data-part="sky-top" offset="0.3" />
            <stop data-part="sky-bottom" offset="1" />
          </linearGradient>
          <radialGradient id="strata-core">
            <stop offset="0" stopColor="#faeccb" />
            <stop offset="0.62" stopColor="#f2c675" />
            <stop offset="1" stopColor={CORE_COLOR} />
          </radialGradient>
          <radialGradient id="strata-glow">
            <stop data-part="glow-edge" stopColor={CORE_COLOR} />
            <stop offset="1" stopColor={CORE_COLOR} stopOpacity="0" />
          </radialGradient>
          {LAYERS.map((id, i) => (
            <path key={id} id={`strata-arc-${i}`} data-part={`arc-${i}`} />
          ))}
        </defs>
        <rect data-part="air" width="100%" fill="url(#strata-sky)" />
        {LAYERS.map((id, i) => (
          <g key={id}>
            {i === CORE && (
              <circle data-part="glow" className="strata__glow" fill="url(#strata-glow)" />
            )}
            <circle
              data-part={`circle-${i}`}
              className="strata__layer"
              fill={i === CORE ? "url(#strata-core)" : undefined}
              onClick={() => i !== goal && onTravel(id)}
            />
          </g>
        ))}
        {LAYERS.map((id, i) => (
          <text key={id} data-part={`label-${i}`} textAnchor="middle">
            <textPath href={`#strata-arc-${i}`} startOffset="50%">
              {LAYER_TITLE[id]}
              <tspan
                data-part={`preview-${i}`}
                data-text={previews[id] ?? ""}
                className="strata__preview"
                dx="10"
              />
            </textPath>
          </text>
        ))}
      </svg>

      <header data-part="header" className="strata__header">
        <h1>Homebase</h1>
        {header}
      </header>

      {LAYERS.map((id, i) => (
        <section
          key={id}
          data-part={`panel-${i}`}
          className="strata__panel"
          aria-label={LAYER_TITLE[id]}
        >
          {renderPanel(id)}
        </section>
      ))}

      <nav aria-label="Layers">
        {LAYERS.map((id, i) => (
          <button
            key={id}
            type="button"
            data-part={`go-${i}`}
            className="strata__go"
            aria-label={LAYER_TITLE[id]}
            onClick={() => onTravel(id)}
          />
        ))}
      </nav>

      {goal > 0 && (
        <button type="button" className="strata__up" onClick={() => onTravel("day")}>
          Back to today
        </button>
      )}
    </main>
  );
}
