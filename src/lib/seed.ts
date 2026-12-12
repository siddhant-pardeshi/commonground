/**
 * Seed content for the demo neighborhood: Kamala Nehru Park / Deccan, Pune.
 *
 * Every supplier, cafe, person, observation and report here is invented and
 * marked `source: "sample"`. The places are generic areas of a park. Nothing
 * here is a claim about a real business, authority or location.
 *
 * Dates are relative to "today", so the content is built by
 * `createSeedState()` and never reads the clock while a page renders.
 */
import { addDays, todayInIndia } from "./format";
import type {
  AppState,
  CoBuy,
  CivicIssue,
  JoinIntent,
  Listing,
  Neighborhood,
  Observation,
  ParkEvent,
  Place,
  Pledge,
  Profile,
  Quote,
  Space,
  Trail,
} from "./types";

export const NEIGHBORHOOD: Neighborhood = {
  id: "kamala-nehru-park",
  name: "Kamala Nehru Park · Deccan",
  city: "Pune",
};

/** Generic areas of the demo park, with their position on the illustrated map. */
export const PLACES: Place[] = [
  { id: "main-gate", name: "Main Gate", kind: "gate", x: 9, y: 88, hint: "The wide gate on the south-west corner, by the bus stop." },
  { id: "noticeboard", name: "Noticeboard", kind: "landmark", x: 17, y: 77, hint: "The board just inside the Main Gate." },
  { id: "garden-loop", name: "Garden Loop", kind: "path", x: 34, y: 61, hint: "The circular walk through the flower beds." },
  { id: "library-annexe", name: "Library Annexe", kind: "building", x: 13, y: 46, hint: "The small brick building off the Garden Loop." },
  { id: "reading-corner", name: "Reading Corner", kind: "landmark", x: 20, y: 27, hint: "The chairs under the trees in the north-west." },
  { id: "cafe-entrance", name: "Cafe Entrance", kind: "landmark", x: 46, y: 51, hint: "The cafe where the Loop meets the lake path." },
  { id: "lake-path", name: "Lake Path", kind: "waterfront", x: 62, y: 40, hint: "The shaded walk along the lake's south shore." },
  { id: "east-lawn", name: "East Lawn", kind: "lawn", x: 73, y: 68, hint: "The big open grass, east of the cafe." },
  { id: "park-pavilion", name: "Park Pavilion", kind: "building", x: 87, y: 38, hint: "The open-sided shelter east of the lake." },
  { id: "learning-centre", name: "Learning Centre", kind: "building", x: 55, y: 91, hint: "The single-storey building south of the East Lawn." },
  { id: "community-hall", name: "Community Hall", kind: "building", x: 87, y: 89, hint: "The hall by the east gate." },
];

export function placeById(id: string): Place | undefined {
  return PLACES.find((p) => p.id === id);
}

/* ------------------------------------------------------------------ */
/* PairUp trails and meeting points                                    */
/* ------------------------------------------------------------------ */

const stop = (placeId: string, title: string, prompt: string) => ({ placeId, title, prompt });

export const TRAILS: Trail[] = [
  {
    id: "garden-loop",
    code: "GL",
    name: "Garden Loop, slowly",
    minutes: 25,
    blurb: "A short loop with benches, shade and one ramp to check.",
    stops: [
      stop("main-gate", "Meet at the gate", "Take one breath together and look up at the trees on the way in."),
      stop("garden-loop", "Walk the Loop", "Count the benches you can see from the path. Is there shade all the way round?"),
      stop("reading-corner", "Reading Corner", "Find the shadiest chair, then add a comfort note in Places."),
      stop("cafe-entrance", "Cafe Entrance", "Look at the ramp: would a pram or a wheelchair get up it? Note it either way."),
    ],
  },
  {
    id: "lake-path",
    code: "LK",
    name: "Lake Path wander",
    minutes: 20,
    blurb: "Water, a shelter and the noticeboard where lost things turn up.",
    stops: [
      stop("main-gate", "Meet at the gate", "Decide who keeps an eye out for birds and who for benches."),
      stop("lake-path", "Lake Path", "Find a bench with a view. Is it in shade right now? Add it as an observation."),
      stop("park-pavilion", "Park Pavilion", "Check whether the pavilion is free, then look it up in Spaces."),
      stop("noticeboard", "Noticeboard", "Check the board for anything lost or found, and add it to FindIt if it is missing."),
    ],
  },
  {
    id: "comfort-sweep",
    code: "CW",
    name: "Comfort sweep",
    minutes: 30,
    blurb: "A loop built for adding three useful access notes.",
    stops: [
      stop("main-gate", "Meet at the gate", "Start a note: is the entrance step-free today?"),
      stop("garden-loop", "Garden Loop", "Test the surface. Would thin wheels manage?"),
      stop("east-lawn", "East Lawn", "Find the nearest drinking water and note how far it is."),
      stop("lake-path", "Lake Path", "Pick the best bench and say why it is the best."),
      stop("cafe-entrance", "Cafe Entrance", "Finish with something cold. Note the seating and the shade."),
    ],
  },
];

/** Landmarks two people can choose as a meeting point. */
export const MEETUPS: { id: string; code: string; placeId: string; tip: string }[] = [
  { id: "at-gate", code: "MG", placeId: "main-gate", tip: "Stand to one side of the gate so the path stays clear." },
  { id: "at-cafe", code: "CA", placeId: "cafe-entrance", tip: "The bench to the left of the entrance, in the shade." },
  { id: "at-board", code: "NB", placeId: "noticeboard", tip: "Face the board; the other person will come from the gate." },
  { id: "at-pavilion", code: "PV", placeId: "park-pavilion", tip: "Under the roof, at the lake-facing opening." },
  { id: "at-reading", code: "RC", placeId: "reading-corner", tip: "The two chairs nearest the jackfruit tree." },
  { id: "at-lawn", code: "EL", placeId: "east-lawn", tip: "The lone tree on the lawn, visible from the cafe." },
];

/* ------------------------------------------------------------------ */
/* Everything below is dated, so it is built only when the state loads  */
/* ------------------------------------------------------------------ */

interface Clock {
  today: string;
  /** ISO time `daysAgo` days before now. */
  ago: (daysAgo: number) => string;
}

function quote(id: string, campaignId: string, supplierId: string, supplierName: string, unitPrice: number, moq: number, deliveryFee: number, leadTime: string, quality: string): Quote {
  return { id, campaignId, supplierId, supplierName, unitPrice, moq, deliveryFee, leadTime, quality, source: "sample" };
}

type CircleRow = [
  id: string, ingredient: string, unit: string, retailRef: number, daysToDeadline: number, notes: string, quotes: Quote[], pledges: [string, number][],
];

const CIRCLES: CircleRow[] = [
  [
    "cobuy-tomatoes", "Tomatoes", "kg", 46, 3,
    "Two grades on the table. The cheaper quote needs a bigger circle.",
    [
      quote("q-tom-green", "cobuy-tomatoes", "sup-greenbasket", "GreenBasket", 34, 60, 120, "Next day", "Grade A, firm, 20 kg crates"),
      quote("q-tom-deccan", "cobuy-tomatoes", "sup-deccan", "Deccan Farm Collective", 31, 150, 180, "2 days", "Farm sort, mixed ripeness, loose"),
    ],
    [["Cafe Aaranya", 20], ["Kitchen Seven", 18], ["Batata & Co.", 14]],
  ],
  [
    "cobuy-onions", "Onions", "kg", 38, 4,
    "The small circle is already past the first minimum. The bigger drop is cheaper still.",
    [
      quote("q-oni-deccan", "cobuy-onions", "sup-deccan", "Deccan Farm Collective", 24, 80, 150, "2 days", "Nashik red, loose"),
      quote("q-oni-green", "cobuy-onions", "sup-greenbasket", "GreenBasket", 27, 40, 120, "Next day", "Sorted, 10 kg nets"),
    ],
    [["Cafe Aaranya", 15], ["Bistro Deccan", 12], ["Chai Cart", 10], ["Kitchen Seven", 9]],
  ],
  [
    "cobuy-rice", "Basmati rice", "kg", 128, 5,
    "Aged basmati. The small minimum has just been reached.",
    [
      quote("q-rice-kirana", "cobuy-rice", "sup-kirana", "Kirana United", 105, 100, 300, "3 days", "Aged 2 years, 25 kg sacks"),
      quote("q-rice-green", "cobuy-rice", "sup-greenbasket", "GreenBasket", 112, 30, 180, "2 days", "Aged 1 year, 10 kg packs"),
    ],
    [["Tiffin Table", 12], ["Bistro Deccan", 10], ["Cafe Aaranya", 8]],
  ],
  [
    "cobuy-oil", "Cooking oil", "L", 185, 6,
    "Sunflower oil in 15 L tins. Still a long way from either minimum.",
    [
      quote("q-oil-deccan", "cobuy-oil", "sup-deccan", "Deccan Farm Collective", 141, 120, 320, "3 days", "Filtered sunflower, 15 L tins"),
      quote("q-oil-kirana", "cobuy-oil", "sup-kirana", "Kirana United", 146, 60, 260, "2 days", "Refined sunflower, 15 L tins"),
    ],
    [["Tiffin Table", 15], ["Batata & Co.", 10], ["Chai Cart", 8]],
  ],
];

function supply(clock: Clock): { campaigns: CoBuy[]; quotes: Quote[]; pledges: Pledge[] } {
  const campaigns: CoBuy[] = [];
  const quotes: Quote[] = [];
  const pledges: Pledge[] = [];
  CIRCLES.forEach(([id, ingredient, unit, retailRef, daysToDeadline, notes, rowQuotes, rowPledges], index) => {
    campaigns.push({ id, ingredient, unit, retailRef, deadline: addDays(clock.today, daysToDeadline), notes, source: "sample" });
    quotes.push(...rowQuotes);
    rowPledges.forEach(([name, quantity], i) => {
      pledges.push({
        id: `${id}-pledge-${i + 1}`,
        campaignId: id,
        name,
        quantity,
        preferredDate: addDays(clock.today, daysToDeadline + 1),
        createdAt: clock.ago(3 - index * 0.5),
        mine: false,
        source: "sample",
      });
    });
  });
  return { campaigns, quotes, pledges };
}

type ObservationFields = Omit<Observation, "id" | "source" | "status" | "date" | "createdAt" | "placeId" | "author" | "analysis">;

function observations(clock: Clock): Observation[] {
  const note = (id: string, daysAgo: number, placeId: string, author: string, fields: ObservationFields): Observation => ({
    ...fields,
    id,
    placeId,
    author,
    date: addDays(clock.today, -daysAgo),
    createdAt: clock.ago(daysAgo),
    source: "sample",
    status: "sample",
    analysis: { source: "sample", confidence: 0.9, reviewedAt: clock.ago(daysAgo) },
  });
  return [
    note("obs-gate", 2, "main-gate", "Meera", {
      surface: "smooth", steps: "none", width: "roomy", seating: "limited", shade: "some",
      water: "unavailable", toilets: "unavailable", obstruction: "none",
      notes: "Step-free from the pavement and the gate opens wide. One bench just inside.",
    }),
    note("obs-lake", 1, "lake-path", "Arjun", {
      surface: "uneven", steps: "none", width: "roomy", seating: "available", shade: "high",
      water: "unavailable", toilets: "unavailable", obstruction: "none",
      notes: "Two benches under the rain tree, both sound. The brick path is bumpy near the jetty.",
    }),
    note("obs-lawn", 3, "east-lawn", "Sana", {
      surface: "smooth", steps: "none", width: "roomy", seating: "none", shade: "low",
      water: "available", toilets: "available", obstruction: "none",
      notes: "Open and sunny. No shade at midday, so bring a hat. The drinking-water tap at the east edge works.",
    }),
    note("obs-loop", 4, "garden-loop", "Kabir", {
      surface: "gravel", steps: "none", width: "narrow", seating: "limited", shade: "some",
      water: "unavailable", toilets: "unavailable", obstruction: "temporary",
      notes: "Soft gravel the whole way. Fine on wide wheels, hard work on thin pram wheels. One bench at the north bend.",
    }),
    note("obs-cafe", 5, "cafe-entrance", "Meera", {
      surface: "smooth", steps: "low", width: "roomy", seating: "available", shade: "high",
      water: "available", toilets: "available", obstruction: "none",
      notes: "The ramp is steep and the door is heavy. Staff will prop it open if you ask.",
    }),
    note("obs-reading", 6, "reading-corner", "Farah", {
      surface: "smooth", steps: "none", width: "roomy", seating: "available", shade: "high",
      water: "unavailable", toilets: "unavailable", obstruction: "none",
      notes: "Four chairs under the jackfruit tree, all shaded through the afternoon.",
    }),
    note("obs-gate-loop", 1, "garden-loop", "Arjun", {
      surface: "smooth", steps: "several", width: "narrow", seating: "limited", shade: "some",
      water: "unavailable", toilets: "unavailable", obstruction: "unknown",
      notes: "Two steps down from the gate path onto the Loop. The grass slope beside them is an alternative, but muddy after rain.",
    }),
  ];
}

type IssueFields = Omit<CivicIssue, "id" | "source" | "status" | "date" | "createdAt" | "placeId" | "author" | "analysis">;

function issues(clock: Clock): CivicIssue[] {
  const report = (id: string, daysAgo: number, placeId: string, author: string, fields: IssueFields, status: CivicIssue["status"] = "sample"): CivicIssue => ({
    ...fields,
    id,
    placeId,
    author,
    status,
    date: addDays(clock.today, -daysAgo),
    createdAt: clock.ago(daysAgo),
    source: "sample",
    analysis: { source: "sample", confidence: 0.88, reviewedAt: clock.ago(daysAgo) },
  });
  return [
    report("iss-litter", 1, "lake-path", "Kabir", {
      category: "litter", priority: "low",
      title: "Snack packets caught in the reeds",
      evidence: "A handful of empty packets in the reeds by the south shore, about twenty metres along from the jetty.",
      action: "Add a bin and a pickup round here",
    }),
    report("iss-bench", 3, "garden-loop", "Meera", {
      category: "damage", priority: "medium",
      title: "A loose slat on the north-bend bench",
      evidence: "The middle slat lifts when you sit. It is the only bench on that stretch of the Loop.",
      action: "Ask the garden team to inspect and repair",
    }),
    report("iss-light", 2, "east-lawn", "Sana", {
      category: "lighting", priority: "medium",
      title: "A dim path light by the east edge",
      evidence: "The light beside the east path has been very faint all week. The rest of the loop is well lit.",
      action: "Check the light fitting in the evening",
    }),
    report("iss-gate", 0, "main-gate", "Arjun", {
      category: "blocked_path", priority: "high",
      title: "A cart parked across the gate ramp",
      evidence: "A delivery cart was left across the ramp for most of the morning. People had to step up onto the kerb.",
      action: "Clear the blocked path",
    }),
    report("iss-access", 8, "reading-corner", "Farah", {
      category: "access", priority: "medium",
      title: "A gravel strip hard to cross on wheels",
      evidence: "The gravel between the path and the chairs does not take a wheelchair. The chairs themselves are easy to reach once past it.",
      action: "Add a temporary ramp or clear the edge",
    }, "resolved"),
    report("iss-tap", 2, "east-lawn", "Meera", {
      category: "water_sanitation", priority: "low",
      title: "The drinking-water tap drips",
      evidence: "The tap at the east edge keeps running after it is closed. A small puddle forms underneath.",
      action: "Report a leaking tap or blocked drain to the maintenance team",
    }),
  ];
}

/** Fills a 24-hour occupancy schedule by straight-line steps between given hours. */
function occupancy(points: [number, number][]): number[] {
  return Array.from({ length: 24 }, (_, hour) => {
    const before = [...points].reverse().find(([h]) => h <= hour) ?? points[0];
    const after = points.find(([h]) => h >= hour) ?? points[points.length - 1];
    if (before[0] === after[0]) return before[1];
    const t = (hour - before[0]) / (after[0] - before[0]);
    return Math.round((before[1] + (after[1] - before[1]) * t) * 100) / 100;
  });
}

type SpaceRow = [id: string, name: string, kind: Space["kind"], capacity: number, placeId: string, features: Space["features"], opens: number, closes: number, points: [number, number][], bookable: boolean];

const SPACE_ROWS: SpaceRow[] = [
  ["sp-reading-room", "Reading Room", "study_room", 24, "library-annexe", ["quiet", "power"], 9, 20, [[9, 0.25], [11, 0.7], [13, 0.5], [15, 0.55], [17, 0.8], [19, 0.6]], false],
  ["sp-study-nook", "Study Nook", "study_room", 8, "library-annexe", ["quiet"], 9, 20, [[9, 0.1], [11, 0.5], [14, 0.6], [17, 0.75], [19, 0.4]], false],
  ["sp-meeting-room", "Meeting Room 1", "meeting_room", 10, "community-hall", ["whiteboard", "projector", "step_free"], 10, 19, [[10, 0.3], [12, 0.6], [14, 0.4], [16, 0.5], [18, 0.7]], true],
  ["sp-classroom", "Classroom 2", "classroom", 40, "learning-centre", ["whiteboard", "projector"], 8, 18, [[8, 0.6], [11, 0.85], [14, 0.3], [16, 0.5]], true],
  ["sp-maker-lab", "Maker Lab", "lab", 12, "learning-centre", ["power"], 10, 17, [[10, 0.4], [13, 0.8], [15, 0.6]], true],
  ["sp-pavilion", "Park Pavilion", "pavilion", 30, "park-pavilion", ["shade"], 6, 20, [[6, 0.1], [9, 0.3], [12, 0.55], [16, 0.6], [18, 0.75]], false],
  ["sp-cafe-corner", "Cafe Corner, long table", "cafe", 12, "cafe-entrance", ["wifi", "power", "shade"], 8, 21, [[8, 0.3], [11, 0.7], [14, 0.6], [17, 0.8], [20, 0.5]], false],
  ["sp-main-hall", "Community Hall, main hall", "hall", 120, "community-hall", ["projector", "step_free"], 9, 21, [[9, 0.2], [12, 0.4], [17, 0.3], [19, 0.6]], true],
];

function listings(clock: Clock): Listing[] {
  const base = { source: "sample" as const, status: "active" as const };
  return [
    {
      ...base, id: "lst-wallet-lost", kind: "lost", category: "wallet", date: addDays(clock.today, -2), createdAt: clock.ago(2),
      title: "Brown leather wallet",
      description: "Lost it somewhere along the Lake Path, probably on a bench. Cards inside under my name.",
      color: "brown", placeId: "lake-path", author: "Kabir",
    },
    {
      ...base, id: "lst-earphones-lost", kind: "lost", category: "earphones", date: addDays(clock.today, -1), createdAt: clock.ago(1),
      title: "White wireless earbuds in a case",
      description: "A small white charging case, about the size of a matchbox. Left on the grass on the East Lawn.",
      color: "white", placeId: "east-lawn", author: "Sana",
    },
    {
      ...base, id: "lst-keys-lost", kind: "lost", category: "keys", date: addDays(clock.today, -3), createdAt: clock.ago(3),
      title: "Three keys on a blue ring",
      description: "Two flat keys and a small padlock key on a blue rubber ring. Last seen going through the Main Gate.",
      color: "blue", placeId: "main-gate", author: "Arjun",
    },
    {
      ...base, id: "lst-wallet-found", kind: "found", category: "wallet", date: addDays(clock.today, -1), createdAt: clock.ago(1),
      title: "A wallet left on a lake bench",
      description: "Handed in at the cafe after being found on a bench on the Lake Path. I have kept a detail back so the owner can describe it.",
      color: "brown", placeId: "cafe-entrance", author: "Meera",
      hiddenDetail: "a blue library card and two ten-rupee coins",
    },
    {
      ...base, id: "lst-id-found", kind: "found", category: "id_card", date: addDays(clock.today, -2), createdAt: clock.ago(2),
      title: "A student ID card",
      description: "Found on the ground by the Cafe Entrance. Pinned to the noticeboard inside the Main Gate.",
      color: "white", placeId: "cafe-entrance", author: "Farah",
      hiddenDetail: "the college name printed at the top",
    },
    {
      ...base, id: "lst-bottle-found", kind: "found", category: "bottle", date: addDays(clock.today, -1), createdAt: clock.ago(1),
      title: "Steel water bottle",
      description: "A dented steel bottle with a black lid, left on the bench at the north bend of the Garden Loop.",
      color: "silver", placeId: "garden-loop", author: "Arjun",
      hiddenDetail: "a sticker of a bicycle on the side",
    },
  ];
}

const DEMO_INTENTS: [id: string, firstName: string, intent: JoinIntent["intent"], skills: string[], energy: JoinIntent["energy"]][] = [
  ["ji-riya", "Riya", "learn", ["design", "writing"], "open"],
  ["ji-arjun", "Arjun", "build", ["data", "maps"], "ready"],
  ["ji-sana", "Sana", "walk", ["photography"], "quiet"],
  ["ji-kabir", "Kabir", "idea", ["civic", "writing"], "open"],
  ["ji-meera", "Meera", "care", ["gardening"], "quiet"],
  ["ji-farah", "Farah", "build", ["ai", "teaching"], "ready"],
  ["ji-dev", "Dev", "learn", ["marketing"], "open"],
  ["ji-noor", "Noor", "walk", ["gardening", "photography"], "open"],
];

/* ------------------------------------------------------------------ */

export function defaultProfile(now: string): Profile {
  return {
    id: `p_${now.replace(/[^0-9]/g, "").slice(-14)}`,
    firstName: "Guest",
    role: "visitor",
    locale: "en",
    demoMode: true,
    createdAt: now,
    consents: { publicFirstName: true, contactRelay: false },
    blockedIds: [],
  };
}

/** A fresh state: the sample content plus the given profile. Call outside render only. */
export function createSeedState(now: string, profile?: Profile): AppState {
  const clock: Clock = {
    today: todayInIndia(new Date(now)),
    ago: (daysAgo) => new Date(new Date(now).getTime() - daysAgo * 86_400_000).toISOString(),
  };
  const circles = supply(clock);
  const event: ParkEvent = {
    id: "ev-demo-circle",
    title: "Touch Grass Builders · Afternoon Circle",
    venue: "Kamala Nehru Park / Deccan, Pune",
    date: clock.today,
    starts: 16,
    ends: 19,
    source: "sample",
  };
  return {
    version: 1,
    createdAt: now,
    profile: profile ?? defaultProfile(now),
    campaigns: circles.campaigns,
    quotes: circles.quotes,
    pledges: circles.pledges,
    suppliers: [
      { id: "sup-greenbasket", name: "GreenBasket", source: "sample" },
      { id: "sup-deccan", name: "Deccan Farm Collective", source: "sample" },
      { id: "sup-kirana", name: "Kirana United", source: "sample" },
    ],
    observations: observations(clock),
    issues: issues(clock),
    spaces: SPACE_ROWS.map(
      ([id, name, kind, capacity, placeId, features, opens, closes, points, bookable]): Space => ({
        id, name, kind, capacity, placeId, features, opens, closes, occupancy: occupancy(points), bookable, source: "sample",
      }),
    ),
    bookings: [],
    listings: listings(clock),
    claims: [],
    events: [event],
    intents: DEMO_INTENTS.map(([id, firstName, intent, skills, energy]) => ({
      id,
      eventId: event.id,
      firstName,
      intent,
      skills,
      energy,
      consent: true,
      createdAt: clock.ago(0.02),
      mine: false,
      source: "sample",
    })),
    groups: [],
    concerns: [],
    pairs: [],
    flags: [],
    tour: { done: [], created: {} },
  };
}
