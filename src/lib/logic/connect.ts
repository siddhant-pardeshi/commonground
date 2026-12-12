/**
 * Touch Grass Together matching and PairUp codes.
 *
 * The matching is a fixed scoring table: the same people always get the same
 * result, and every group comes with plain-language reasons. No model is
 * involved, and nothing here reads a location or a contact detail.
 */
import { mapDistance } from "../format";
import { MEETUPS, PLACES, TRAILS, placeById } from "../seed";
import type { Energy, Intent, JoinIntent, Mission, Pair, Trail } from "../types";

export const MISSIONS: Record<"walk" | "comfort" | "cobuy" | "pitch" | "care", Mission> = {
  walk: {
    id: "mission-walk",
    title: "Walk the Garden Loop and each share one local problem worth solving.",
    minutes: 10,
    steps: ["Walk once round the Loop together.", "Each person names one problem they noticed nearby.", "Pick one you would all want to work on."],
  },
  comfort: {
    id: "mission-comfort",
    title: "Find one comfort/accessibility observation and add it to CommonGround.",
    minutes: 10,
    steps: ["Find a bench, path or entrance nearby.", "Agree on what you would tell someone with a pram or a wheelchair.", "Add it from the Places tab."],
  },
  cobuy: {
    id: "mission-cobuy",
    title: "Compare one group-buy ingredient and discuss who it could help.",
    minutes: 10,
    steps: ["Open one open co-buy.", "Work out what a small cafe would save.", "Decide who nearby you would tell about it."],
  },
  pitch: {
    id: "mission-pitch",
    title: "Sketch a 30-second demo pitch together.",
    minutes: 10,
    steps: ["Agree on the problem in one sentence.", "Agree on what you would show first.", "Say it out loud once, and time it."],
  },
  care: {
    id: "mission-care",
    title: "Pick up five pieces of litter and log one CivicSignal report.",
    minutes: 10,
    steps: ["Collect five pieces each, safely.", "Note where the worst patch was.", "Report it from the Places tab."],
  },
};

/** How well two intents work together: 0 poorly, 3 ideally. */
const INTENT_PAIR: Record<Intent, Record<Intent, number>> = {
  //            build walk idea care learn
  build: { build: 3, walk: 1, idea: 3, care: 1, learn: 3 },
  walk: { build: 1, walk: 3, idea: 2, care: 3, learn: 1 },
  idea: { build: 3, walk: 2, idea: 2, care: 2, learn: 2 },
  care: { build: 1, walk: 3, idea: 2, care: 3, learn: 2 },
  learn: { build: 3, walk: 1, idea: 2, care: 2, learn: 2 },
};

/** Quiet and ready is a poor mix; everything else can work. */
const ENERGY_PAIR: Record<Energy, Record<Energy, number>> = {
  //          quiet open ready
  quiet: { quiet: 2, open: 1, ready: 0 },
  open: { quiet: 1, open: 2, ready: 1 },
  ready: { quiet: 0, open: 1, ready: 2 },
};

const ENERGY_PHRASE: Record<Energy, string> = {
  quiet: "keeping it low-key",
  open: "open to a chat",
  ready: "ready to get building",
};

const INTENT_LABEL: Record<Intent, string> = {
  build: "looking for a builder",
  walk: "up for a short walk",
  idea: "sharing an idea",
  care: "helping care for the park",
  learn: "hoping to learn",
};

/** A pair only counts as a match at or above this score. */
export const MIN_PAIR_SCORE = 3;
export const MAX_GROUP = 4;
export const MIN_GROUP = 2;

export interface PairScore {
  score: number;
  reasons: string[];
}

/** Why two people would get something out of ten minutes together. */
export function scorePair(a: JoinIntent, b: JoinIntent): PairScore {
  const intent = INTENT_PAIR[a.intent][b.intent];
  const energy = ENERGY_PAIR[a.energy][b.energy];
  const shared = a.skills.filter((s) => b.skills.includes(s));
  const bothBuilding = a.intent === "build" && b.intent === "build";
  const skills = shared.length ? 1 : bothBuilding ? 2 : 0;

  const reasons: string[] = [];
  if (energy === 2) reasons.push(`${b.firstName} is ${ENERGY_PHRASE[b.energy]}, like you.`);
  else if (energy === 1) reasons.push(`${b.firstName} is ${ENERGY_PHRASE[b.energy]}, which sits fine with ${ENERGY_PHRASE[a.energy]}.`);
  if (intent >= 2) {
    reasons.push(
      a.intent === b.intent
        ? `You are both ${INTENT_LABEL[a.intent]}.`
        : `${b.firstName} is ${INTENT_LABEL[b.intent]}, which pairs with ${INTENT_LABEL[a.intent]}.`,
    );
  }
  if (bothBuilding && !shared.length) reasons.push("Your skills do not overlap, so you would cover more ground together.");
  if (shared.length) reasons.push(`You both listed ${shared.join(" and ")}.`);
  if (energy === 0) reasons.push(`${b.firstName} has a different pace. Take it gently and say so early.`);

  return { score: intent + energy + skills, reasons };
}

/** The weakest link decides: everyone in a small group has to get along. */
function groupScore(members: JoinIntent[], candidate: JoinIntent): PairScore {
  let worst: PairScore | null = null;
  const reasons: string[] = [];
  for (const member of members) {
    const pair = scorePair(member, candidate);
    reasons.push(...pair.reasons);
    if (!worst || pair.score < worst.score) worst = pair;
  }
  return { score: worst?.score ?? 0, reasons };
}

export interface MatchResult {
  members: JoinIntent[];
  reasons: string[];
  mission: Mission;
}

/**
 * Builds one opt-in group of 2–4 around `me`, from people who have consented,
 * are still taking part and are not blocked. Returns null when nobody clears
 * the bar; the caller then shows the "invite two people" state.
 */
export function matchCircle(me: JoinIntent, others: JoinIntent[], blocked: string[] = []): MatchResult | null {
  const pool = others.filter(
    (o) => o.id !== me.id && o.eventId === me.eventId && o.consent && !o.left && !blocked.includes(o.id),
  );
  const members = [me];
  const reasons = new Set<string>();

  let rest = pool
    .map((o) => ({ person: o, ...scorePair(me, o) }))
    .filter((c) => c.score >= MIN_PAIR_SCORE)
    .sort((x, y) => y.score - x.score || x.person.id.localeCompare(y.person.id));
  if (!rest.length) return null;

  while (rest.length && members.length < MAX_GROUP) {
    const next = rest
      .map((c) => ({ ...c, group: groupScore(members, c.person) }))
      .filter((c) => c.group.score >= MIN_PAIR_SCORE)
      .sort((x, y) => y.group.score - x.group.score || x.person.id.localeCompare(y.person.id))[0];
    if (!next) break;
    members.push(next.person);
    for (const reason of next.group.reasons) reasons.add(reason);
    rest = rest.filter((c) => c.person.id !== next.person.id);
  }
  return { members, reasons: [...reasons], mission: pickMission(members) };
}

/** A ten-minute mission chosen from what the group said they came for. */
export function pickMission(members: JoinIntent[]): Mission {
  const intents = new Set(members.map((m) => m.intent));
  if (intents.has("care") && !intents.has("build")) return MISSIONS.care;
  if (intents.has("build") && (intents.has("idea") || intents.has("learn"))) return MISSIONS.pitch;
  if (intents.has("build")) return MISSIONS.comfort;
  if (intents.has("walk")) return MISSIONS.walk;
  const turn = members.reduce((sum, m) => sum + m.id.length, 0) % 3;
  return [MISSIONS.walk, MISSIONS.comfort, MISSIONS.cobuy][turn];
}

export const CODE_OF_CONDUCT: string[] = [
  "First names only. Do not ask for, share or photograph anyone's phone number, address or ID.",
  "Stay inside the venue for the whole ten minutes.",
  "Read the energy level. Quiet means quiet; nobody has to explain a one-word answer.",
  "Anyone can leave at any time, without giving a reason. Just stand up and go.",
  "To report someone, use Report in their card. It reaches the event hosts.",
  "This is not a dating event. Romantic or sexual comments are out of place here.",
];

/* ------------------------------------------------------------------ */
/* PairUp                                                              */
/* ------------------------------------------------------------------ */

/** Letters with no look-alikes, so a code survives being read aloud. */
const CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export interface Meetup {
  id: string;
  code: string;
  placeId: string;
  tip: string;
}

/** `GL-CA-7K`: two letters for the trail, two for the meeting point, a random tail. */
export function makePairCode(trailId: string, meetupId: string): string {
  const trail = TRAILS.find((t) => t.id === trailId);
  const meetup = MEETUPS.find((m) => m.id === meetupId);
  if (!trail || !meetup) throw new Error("Unknown trail or meeting point.");
  const tail = Array.from({ length: 2 }, () => CODE_LETTERS[Math.floor(Math.random() * CODE_LETTERS.length)]).join("");
  return `${trail.code}-${meetup.code}-${tail}`;
}

/** Reads a typed or scanned code back into a trail and a meeting point. */
export function decodePairCode(code: string): { trail: Trail; meetup: Meetup } | null {
  const parts = code.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (parts.length !== 6) return null;
  const trail = TRAILS.find((t) => t.code === parts.slice(0, 2));
  const meetup = MEETUPS.find((m) => m.code === parts.slice(2, 4));
  return trail && meetup ? { trail, meetup } : null;
}

export function formatPairCode(code: string): string {
  const raw = code.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return raw.length === 6 ? `${raw.slice(0, 2)}-${raw.slice(2, 4)}-${raw.slice(4)}` : raw;
}

export interface WalkGuide {
  minutes: number;
  heading: string;
  text: string;
}

/**
 * Rough guidance between two landmarks on the illustrated map. It is worked
 * out from the map, never from where anyone's phone says they are.
 */
export function walkGuide(fromPlaceId: string, toPlaceId: string): WalkGuide | null {
  const from = placeById(fromPlaceId);
  const to = placeById(toPlaceId);
  if (!from || !to) return null;
  const distance = mapDistance(from, to);
  if (distance < 1) return { minutes: 0, heading: "", text: `You are already at ${to.name}.` };
  // The whole illustrated park is a few minutes across, so 100 map units is about eight minutes on foot.
  const minutes = Math.max(1, Math.round(distance * 0.08));
  // Map y grows downwards, so north is a negative dy.
  const angle = ((Math.atan2(from.y - to.y, to.x - from.x) * 180) / Math.PI + 360) % 360;
  const heading = ["east", "north-east", "north", "north-west", "west", "south-west", "south", "south-east"][Math.round(angle / 45) % 8];
  return {
    minutes,
    heading,
    text: `From ${from.name}, head ${heading} towards ${to.name}. Roughly ${minutes} minute${minutes === 1 ? "" : "s"} on the map.`,
  };
}

/** Where a pair stands, in one line. */
export function pairSummary(pair: Pair): string {
  const trail = TRAILS.find((t) => t.id === pair.trailId);
  const meetup = MEETUPS.find((m) => m.id === pair.meetupId);
  if (pair.status === "done") return "Trail complete";
  if (pair.status === "together") return `${pair.doneStopIndexes.length} of ${trail?.stops.length ?? 0} stops done`;
  if (pair.iAmHere && pair.partnerHere) return "You have found each other";
  if (pair.iAmHere) return "You are at the meeting point, waiting";
  if (pair.partnerHere) return "Your partner is at the meeting point";
  return `Meeting at ${PLACES.find((p) => p.id === meetup?.placeId)?.name ?? "the meeting point"}`;
}

/** All the places a pair will pass through, in order, for the map. */
export function pairRoute(pair: Pair): string[] {
  const trail = TRAILS.find((t) => t.id === pair.trailId);
  return [pair.meetupId ? MEETUPS.find((m) => m.id === pair.meetupId)?.placeId ?? "" : "", ...(trail?.stops.map((s) => s.placeId) ?? [])].filter(Boolean);
}
