/**
 * What the build report says about this build. Everything here is a fact that
 * was checked: the results are copied from real runs of the commands, and
 * anything the demo only simulates, or deliberately never does, is listed as
 * such. Re-run the checks and update the numbers before changing a claim.
 */

export type ModuleId = "supply" | "places" | "signal" | "circle" | "spaces" | "found" | "phone" | "pair";

export interface ModuleInfo {
  id: ModuleId;
  name: string;
  /** "core" is from the brief; "extra" was added on top of it. */
  kind: "core" | "extra";
  tagline: string;
  text: string;
  /** Where to try it in the app. */
  href: string;
}

export const BUILT_FOR = "Touch Grass Builders · Edition 2 · 12 December 2026";

export const REPO = {
  url: "https://github.com/siddhant-pardeshi/commonground",
  clone: "git clone https://github.com/siddhant-pardeshi/commonground.git",
  issues: "https://github.com/siddhant-pardeshi/commonground/issues",
  owner: "siddhant-pardeshi",
  name: "commonground",
};

/** The one spine every module shares. */
export const SPINE = [
  { step: "Notice", text: "A person sees something: a price, a bench, a problem, a lost item." },
  { step: "Structure", text: "A form, a fixed rule or a model turns it into fields." },
  { step: "Confirm", text: "The person checks every field. Nothing is published without them." },
  { step: "Act", text: "A pledge, a booking, a report, a claim, a walk." },
];

export const MODULES: ModuleInfo[] = [
  {
    id: "supply",
    kind: "core",
    name: "SupplyCircle",
    tagline: "Buy together, pay less",
    text: "Cafés pool demand for one ingredient. Each quote's landed price, the minimum that unlocks it and every pledge's share of the delivery fee are worked out from the pledges and quotes, never typed in. A pledge is interest, not a payment.",
    href: "/buy",
  },
  {
    id: "places",
    kind: "core",
    name: "Parkability",
    tagline: "Know a place before you go",
    text: "Neighbours record what a bench, path or entrance is like: surface, steps, width, seating, shade, water, toilets. Filter them on a map. Guidance from people who were there, never an accessibility certificate.",
    href: "/places",
  },
  {
    id: "signal",
    kind: "core",
    name: "CivicSignal",
    tagline: "A noticed problem becomes a report",
    text: "Describe a public-space problem by hand, by voice or with a photo. A model may suggest the fields; a person always confirms them. The report carries a status and a share text in English and Marathi, and is always labelled a community report.",
    href: "/signal",
  },
  {
    id: "circle",
    kind: "core",
    name: "Touch Grass Together",
    tagline: "Ten minutes outside, with people",
    text: "An opt-in circle of two to four people for a ten-minute walk, matched by a fixed scoring table that shows its reasons. First names only, a code of conduct, easy to leave, report and block. Not a dating feature.",
    href: "/connect",
  },
  {
    id: "spaces",
    kind: "extra",
    name: "SpaceFinder",
    tagline: "Find a room with a free seat",
    text: "Study rooms, labs, meeting rooms and shelters with how full each one is, its capacity and what it has. A booking request is checked against opening hours and free seats and recorded with a reference you can cancel.",
    href: "/spaces",
  },
  {
    id: "found",
    kind: "extra",
    name: "FindIt",
    tagline: "Lost things find their person",
    text: "Lost and found in one searchable list with photos and places. Matches come from fixed rules and say why. A finder keeps one detail back, so only someone who can describe the item can claim it.",
    href: "/found",
  },
  {
    id: "phone",
    kind: "extra",
    name: "Lost phone recovery",
    tagline: "A card that never shows your number",
    text: "Report a lost phone and get a recovery card: a six-character code and a public note with no phone number or address on it. Whoever finds it scans the card and says where it can be collected.",
    href: "/found?new=1",
  },
  {
    id: "pair",
    kind: "extra",
    name: "PairUp",
    tagline: "Find each other, then walk",
    text: "Two people who already know each other pick a trail and a landmark, share a six-character code, meet there and walk the stops. No live location: each person says when they have arrived.",
    href: "/connect#pairup-title",
  },
];

/** Runs for real, on the device, in this app. */
export const REAL = [
  "Every page, form and calculation runs for real in your browser.",
  "Co-buy maths: pooled quantity, tier unlocks, landed price per kilo and each café's share of the delivery fee.",
  "Booking requests checked against opening hours, free seats and your earlier requests.",
  "Lost-and-found matches with the reason behind every point, and claims checked against a detail only the owner knows.",
  "Pairing codes, a matching table that shows its reasons, and a walk guide with directions between stops.",
  "Share images and recovery cards, each with a scannable QR code.",
  "AI structuring of a notice where it is switched on. Until then the button says so.",
  "A five-step tour where every step is a real action, and every step can be undone.",
  "Your data stays on this device, with a download of everything it holds.",
];

/** Shown to demonstrate the flow, and marked as such wherever it appears. */
export const SIMULATED = [
  { text: "The neighbourhood: cafés, suppliers, benches, rooms and listings.", why: "The app has no real partners to speak for yet." },
  { text: "Room availability in SpaceFinder.", why: "No institution shares a live feed here, so it is worked out from a sample timetable and says so." },
  { text: "Other people: circle members, a finder reporting a phone, a partner arriving in PairUp.", why: "There is no account system and no server to meet through. Those buttons are marked as simulated." },
  { text: "The impact totals: rupees saved, kilos pledged, cafés counted.", why: "They are totals of the pledges on this device, not audited figures." },
];

/** Left out on purpose. Each one is a promise the app makes to the people who use it. */
export const NEVER = [
  "No accounts, login or phone number. Guest mode is the only mode.",
  "No payments. A pledge is interest; money never moves through the app.",
  "No report is presented as an official municipal complaint.",
  "No place is certified as safe or accessible.",
  "No live location is shared, in PairUp or anywhere else.",
  "No private contact details and no direct messages.",
  "No dating mechanics: circles are opt-in, tied to the venue, first-name only, and easy to leave, report or block.",
  "No key, token or secret in client code or in the repository.",
  "No faked AI call, and no AI result published without a person confirming it.",
];

export interface Check {
  name: string;
  result: string;
  ok: boolean;
}

export const CHECKED_ON = "12 December 2026";

export const CHECKS: Check[] = [
  { name: "Lint", result: "0 errors", ok: true },
  { name: "Types", result: "0 errors, strict", ok: true },
  { name: "Unit tests", result: "82 passing, 0 failing", ok: true },
  { name: "Production build", result: "passes", ok: true },
];

export interface Stat {
  value: number;
  label: string;
  note: string;
}

/** Counted on the day of the checks. */
export const COUNTS = { modules: 8, pages: 11, apiRoutes: 2, tests: 82 };

export const STATS: Stat[] = [
  { value: COUNTS.modules, label: "modules", note: "one shared spine" },
  { value: COUNTS.pages, label: "pages", note: "one screen for each job" },
  { value: COUNTS.tests, label: "unit tests", note: "0 failing" },
  { value: 0, label: "accounts required", note: "no login, ever" },
];
