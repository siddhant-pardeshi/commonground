"use client";
/**
 * The illustrated park map. It is drawn in SVG, so it never needs tiles,
 * a key or a network, and it always works beside the list that goes with it.
 * Positions are map units, not geographic coordinates.
 */
import type { ReactNode } from "react";
import { PLACES } from "@/lib/seed";
import type { Place } from "@/lib/types";
import { cx } from "./ui";

export interface MapPin {
  place: Place;
  /** Shown inside the pin instead of an icon. */
  count?: number;
  /** What assistive technology reads out. */
  label: string;
  /** Selected pins get a heavier look. */
  active?: boolean;
  onSelect?: () => void;
}

interface ParkMapProps {
  pins: MapPin[];
  /** One sentence describing what the map shows, for screen readers. */
  caption: string;
  /** Place ids to join with a dashed line, in order. */
  route?: string[];
  routeTone?: string;
  compact?: boolean;
}

const PATHS = [
  "M9 88Q13 82 17 77Q20 70 22 66",
  "M34 46C30 39 25 33 20 27",
  "M23 49Q18 47 13 46",
  "M46 51C52 46 56 44 63 43C72 42 80 41 87 38",
  "M46 51C56 57 64 61 73 68C80 73 85 81 87 89",
  "M9 88C24 94 40 93 55 91C68 90 78 92 87 89",
  "M73 68C76 56 80 48 87 38",
];

const TREES: [number, number, number][] = [
  [12, 22, 2.6], [17, 16, 2.2], [25, 14, 2.6], [31, 21, 2.0], [10, 34, 2.2],
  [50, 13, 2.4], [58, 10, 2.0], [71, 9, 2.6], [81, 12, 2.2], [89, 23, 2.4],
  [91, 58, 2.6], [93, 70, 2.0], [84, 77, 2.2], [45, 32, 2.2], [51, 31, 1.7],
  [7, 63, 2.4], [9, 52, 2.0], [24, 85, 2.2], [66, 85, 2.2], [43, 84, 2.0],
];

/** Petals on the Garden Loop, which the sample notes describe as a walk through flower beds. */
const PETALS = Array.from({ length: 14 }, (_, i) => {
  const angle = (i / 14) * Math.PI * 2;
  return [34 + Math.cos(angle) * 17, 61 + Math.sin(angle) * 15] as [number, number];
});

const PETAL_COLOURS = ["#c9693f", "#e2a63d", "#fff8ec"];

function routePath(route: string[]): string {
  const points = route.map((id) => PLACES.find((p) => p.id === id)).filter((p): p is Place => Boolean(p));
  if (points.length < 2) return "";
  return points.map((p, i) => `${i === 0 ? "M" : "L"}${p.x} ${p.y}`).join(" ");
}

export function ParkMap({ pins, caption, route, routeTone = "#a8324f", compact }: ParkMapProps) {
  const pinned = new Set(pins.map((pin) => pin.place.id));
  const labelled = PLACES.filter((place) => !pinned.has(place.id));
  const line = route ? routePath(route) : null;

  return (
    <figure className={cx("relative w-full", compact ? "max-w-[22rem]" : "max-w-[34rem]")}>
      <div className="relative aspect-square w-full overflow-hidden rounded-card border border-line bg-paper shadow-card">
        <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" role="img" aria-label={caption}>
          {/* Ground and the open lawn */}
          <rect width="100" height="100" fill="#faf5ea" />
          <ellipse cx="72" cy="68" rx="13.5" ry="8.5" fill="#e2efe6" />
          <ellipse cx="20" cy="26" rx="12" ry="10" fill="#eee8d9" />

          {/* The lake */}
          <ellipse cx="67" cy="26" rx="20" ry="11" fill="#cfe3ef" stroke="#7fa9c2" strokeWidth="0.7" />
          <path d="M56 26c3-1.2 6-1.2 9 0s6 1.2 9 0" fill="none" stroke="#8db6cd" strokeWidth="0.6" strokeLinecap="round" />
          <path d="M60 31c2.4-1 4.8-1 7.2 0s4.8 1 7.2 0" fill="none" stroke="#8db6cd" strokeWidth="0.6" strokeLinecap="round" />

          {/* Groves */}
          {TREES.map(([x, y, r]) => (
            <g key={`${x}-${y}`}>
              <circle cx={x} cy={y + 0.5} r={r} fill="#1f5138" opacity="0.12" />
              <circle cx={x} cy={y} r={r} fill="#8fbf9f" stroke="#1f5138" strokeWidth="0.45" />
              <circle cx={x - r * 0.3} cy={y - r * 0.3} r={r * 0.38} fill="#c5dfc9" />
            </g>
          ))}

          {/* Paths */}
          {PATHS.map((d) => (
            <path key={d} d={d} fill="none" stroke="#b9a98f" strokeWidth="1.5" strokeLinecap="round" />
          ))}
          <ellipse cx="34" cy="61" rx="17" ry="15" fill="none" stroke="#b9d3bf" strokeWidth="2.4" />
          {PETALS.map(([x, y], i) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="0.75" fill={PETAL_COLOURS[i % PETAL_COLOURS.length]} stroke="#1f5138" strokeWidth="0.2" />
          ))}

          {/* A route between stops */}
          {line ? <path d={line} fill="none" stroke={routeTone} strokeWidth="1.3" strokeDasharray="2.4 2" strokeLinecap="round" strokeLinejoin="round" /> : null}

          {/* Buildings and small landmarks */}
          {PLACES.filter((p) => p.kind === "building").map((p) => (
            <rect key={p.id} x={p.x - 2.4} y={p.y - 1.9} width="4.8" height="3.8" rx="0.6" fill="#fffdf7" stroke="#8a7f6f" strokeWidth="0.5" />
          ))}

          {/* Names for the places that have no pin on this map */}
          {labelled.map((p) => (
            <g key={p.id} aria-hidden="true">
              {p.kind !== "building" ? <circle cx={p.x} cy={p.y} r="0.9" fill="#8a7f6f" /> : null}
              <text x={p.x} y={p.y - 2.4} textAnchor="middle" fontSize="2.5" fontWeight="500" fill="#4f5c54" style={{ fontFamily: "var(--font-sans)" }}>
                {p.name}
              </text>
            </g>
          ))}

          <text x="3" y="97.5" fontSize="2.2" fill="#5f6a62" style={{ fontFamily: "var(--font-sans)" }}>
            Illustrated map · not to scale
          </text>
        </svg>

        {/* Pins are real buttons, so the map can be used from a keyboard. */}
        {pins.map((pin) => (
          <button
            key={pin.place.id}
            type="button"
            className={cx("pin min-h-11 min-w-11 items-center justify-end", pin.active && "[--pulse:rgb(174_66_27_/_0.55)]")}
            style={{ left: `${pin.place.x}%`, top: `${pin.place.y}%` }}
            aria-pressed={pin.onSelect ? Boolean(pin.active) : undefined}
            aria-label={pin.label}
            onClick={pin.onSelect}
          >
            <i data-tone="clay" style={{ background: pin.active ? "var(--color-clay)" : "var(--color-forest)" }}>
              {pin.count !== undefined ? <span className="num">{pin.count}</span> : null}
            </i>
            <span>{pin.place.name}</span>
          </button>
        ))}
      </div>
      <figcaption className="sr-only">{caption}</figcaption>
    </figure>
  );
}

/** The list that always accompanies the map, for anyone who would rather not use it. */
export function PlaceList({ children, title }: { children: ReactNode; title: string }) {
  return (
    <div className="min-w-0">
      <h3 className="sr-only">{title}</h3>
      <ul className="space-y-2">{children}</ul>
    </div>
  );
}
