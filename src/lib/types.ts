/**
 * Domain model shared by every module.
 *
 * One rule runs through all of it: anything that came from the seed carries
 * `source: "sample"` and must be shown with a "Sample" label. Nothing in
 * this file may be presented as a verified real-world claim.
 */

/** Where a piece of content came from. */
export type Source = "sample" | "community";

/**
 * The status language used across the whole product.
 *
 * draft               saved on this device, not published yet
 * needs_review        an AI draft a person has not confirmed
 * community_submitted published by a neighbour
 * active              picked up or shared by the circle
 * resolved            closed with an outcome
 * sample              seeded demo content
 */
export const STATUSES = [
  "draft",
  "needs_review",
  "community_submitted",
  "active",
  "resolved",
  "sample",
] as const;
export type Status = (typeof STATUSES)[number];

export const STATUS_LABELS: Record<Status, string> = {
  draft: "Draft",
  needs_review: "Needs review",
  community_submitted: "Community submitted",
  active: "Active",
  resolved: "Resolved",
  sample: "Sample",
};

/* ------------------------------------------------------------------ */

export interface Option<T extends string = string> {
  id: T;
  label: string;
}

/* ------------------------------------------------------------------ */
/* People                                                              */
/* ------------------------------------------------------------------ */

export type Role = "buyer" | "supplier" | "visitor" | "steward" | "attendee" | "organizer";

export const ROLES: readonly Option<Role>[] = [
  { id: "buyer", label: "Cafe or restaurant buyer" },
  { id: "supplier", label: "Supplier" },
  { id: "visitor", label: "Park visitor or resident" },
  { id: "steward", label: "Community reporter" },
  { id: "attendee", label: "Event attendee" },
  { id: "organizer", label: "Community organizer" },
];

export type Locale = "en" | "mr";

/** A guest profile. First name only, by design: there is no account. */
export interface Profile {
  id: string;
  firstName: string;
  role: Role;
  locale: Locale;
  /** When off, seeded content is hidden and matching uses real intents only. */
  demoMode: boolean;
  createdAt: string;
  consents: {
    /** Show my first name on things I publish. */
    publicFirstName: boolean;
    /** Let a finder reach me through a relay note (never a direct number). */
    contactRelay: boolean;
  };
  /** Participants this person has blocked. Never matched with them again. */
  blockedIds: string[];
}

/* ------------------------------------------------------------------ */
/* Neighborhood and places                                             */
/* ------------------------------------------------------------------ */

export interface Neighborhood {
  id: string;
  name: string;
  city: string;
}

export type PlaceKind = "gate" | "path" | "lawn" | "waterfront" | "building" | "landmark";

/**
 * A named, generic area of the demo park. `x` and `y` are positions on the
 * illustrated map (0–100), not geographic coordinates.
 */
export interface Place {
  id: string;
  name: string;
  kind: PlaceKind;
  x: number;
  y: number;
  /** One line that helps someone find it on the ground. */
  hint: string;
}

/* ------------------------------------------------------------------ */
/* SupplyCircle: pooled purchasing                                     */
/* ------------------------------------------------------------------ */

export interface Supplier {
  id: string;
  name: string;
  source: Source;
}

export interface Quote {
  id: string;
  campaignId: string;
  supplierId: string;
  supplierName: string;
  /** Price per `unit`, before delivery. */
  unitPrice: number;
  /** Minimum pooled quantity the supplier will supply at. */
  moq: number;
  /** Flat fee for the whole drop, shared by everyone who pledged. */
  deliveryFee: number;
  leadTime: string;
  quality: string;
  source: Source;
}

export interface CoBuy {
  id: string;
  ingredient: string;
  unit: string;
  /** A stated reference retail price per `unit`, used for the savings sum. */
  retailRef: number;
  /** ISO date the circle closes. */
  deadline: string;
  notes?: string;
  source: Source;
}

/** Non-binding interest in a co-buy. Never a payment or an order. */
export interface Pledge {
  id: string;
  campaignId: string;
  /** Restaurant or guest name shown next to the pledge. */
  name: string;
  quantity: number;
  /** ISO date, optional. */
  preferredDate?: string;
  createdAt: string;
  /** True for the pledge made from this device. */
  mine: boolean;
  source: Source;
}

/* ------------------------------------------------------------------ */
/* Parkability: comfort and access observations                        */
/* ------------------------------------------------------------------ */

export type Surface = "smooth" | "uneven" | "gravel" | "unknown";
export type StepLevel = "none" | "low" | "several" | "unknown";
export type PathWidth = "roomy" | "narrow" | "unknown";
export type Availability = "available" | "limited" | "none" | "unavailable" | "unknown";
export type ShadeLevel = "high" | "some" | "low" | "unknown";
export type YesNoUnknown = "available" | "unavailable" | "unknown";
export type Obstruction = "none" | "temporary" | "significant" | "unknown";

export const SURFACES: readonly Option<Surface>[] = [
  { id: "smooth", label: "Smooth" },
  { id: "uneven", label: "Uneven" },
  { id: "gravel", label: "Gravel" },
  { id: "unknown", label: "Not sure" },
];
export const STEP_LEVELS: readonly Option<StepLevel>[] = [
  { id: "none", label: "No steps or curb" },
  { id: "low", label: "Low curb or single step" },
  { id: "several", label: "Several steps" },
  { id: "unknown", label: "Not sure" },
];
export const PATH_WIDTHS: readonly Option<PathWidth>[] = [
  { id: "roomy", label: "Roomy" },
  { id: "narrow", label: "Narrow" },
  { id: "unknown", label: "Not sure" },
];
export const SEATING: readonly Option<Availability>[] = [
  { id: "available", label: "Plenty of seating" },
  { id: "limited", label: "Limited seating" },
  { id: "none", label: "No seating" },
  { id: "unknown", label: "Not sure" },
];
export const SHADE: readonly Option<ShadeLevel>[] = [
  { id: "high", label: "Well shaded" },
  { id: "some", label: "Some shade" },
  { id: "low", label: "Mostly open sky" },
  { id: "unknown", label: "Not sure" },
];
export const YES_NO_UNKNOWN: readonly Option<YesNoUnknown>[] = [
  { id: "available", label: "Available" },
  { id: "unavailable", label: "Not available" },
  { id: "unknown", label: "Not sure" },
];
export const OBSTRUCTIONS: readonly Option<Obstruction>[] = [
  { id: "none", label: "Path is clear" },
  { id: "temporary", label: "Something temporary to go around" },
  { id: "significant", label: "Significant obstruction" },
  { id: "unknown", label: "Not sure" },
];

export interface Observation {
  id: string;
  source: Source;
  status: Status;
  /** ISO date the observation was made. */
  date: string;
  createdAt: string;
  placeId: string;
  surface: Surface;
  steps: StepLevel;
  width: PathWidth;
  seating: Availability;
  shade: ShadeLevel;
  water: YesNoUnknown;
  toilets: YesNoUnknown;
  obstruction: Obstruction;
  notes?: string;
  /** Key of a photo kept in the device's media store. */
  photoId?: string;
  author: string;
  analysis?: AIAnalysis;
}

/* ------------------------------------------------------------------ */
/* CivicSignal: public-space issue reports                             */
/* ------------------------------------------------------------------ */

export type IssueCategory =
  | "litter"
  | "damage"
  | "blocked_path"
  | "lighting"
  | "water_sanitation"
  | "access"
  | "other";

export type Priority = "low" | "medium" | "high";

export const ISSUE_CATEGORIES: readonly Option<IssueCategory>[] = [
  { id: "litter", label: "Litter or waste" },
  { id: "damage", label: "Damaged seating or infrastructure" },
  { id: "blocked_path", label: "Blocked path" },
  { id: "lighting", label: "Lighting concern" },
  { id: "water_sanitation", label: "Water or sanitation concern" },
  { id: "access", label: "Accessibility obstacle" },
  { id: "other", label: "Other" },
];

/** Community priority, deliberately not a safety-emergency scale. */
export const PRIORITIES: readonly Option<Priority>[] = [
  { id: "low", label: "Low" },
  { id: "medium", label: "Medium" },
  { id: "high", label: "High" },
];

export interface CivicIssue {
  id: string;
  source: Source;
  status: Status;
  /** ISO date the issue was noticed. */
  date: string;
  createdAt: string;
  category: IssueCategory;
  priority: Priority;
  placeId: string;
  /** Short title written by the reporter or confirmed from a draft. */
  title: string;
  /** What was seen, in the reporter's words. */
  evidence: string;
  /** What the circle could do next. One of the suggested actions. */
  action: string;
  photoId?: string;
  author: string;
  analysis?: AIAnalysis;
}

/* ------------------------------------------------------------------ */
/* AI: provenance of any machine-assisted structuring                 */
/* ------------------------------------------------------------------ */

export interface AIAnalysis {
  /** zai: a live model call. sample: seeded, already reviewed. */
  source: "zai" | "sample";
  model?: string;
  /** The model's own stated confidence. Not a verification. */
  confidence?: number;
  /** ISO time a person confirmed or edited every field. */
  reviewedAt?: string;
}

/* ------------------------------------------------------------------ */
/* SpaceFinder: rooms and open spaces                                  */
/* ------------------------------------------------------------------ */

export type SpaceKind = "study_room" | "classroom" | "lab" | "meeting_room" | "pavilion" | "hall" | "cafe";

export const SPACE_KINDS: readonly Option<SpaceKind>[] = [
  { id: "study_room", label: "Study space" },
  { id: "classroom", label: "Classroom" },
  { id: "lab", label: "Lab" },
  { id: "meeting_room", label: "Meeting room" },
  { id: "pavilion", label: "Open pavilion" },
  { id: "hall", label: "Community hall" },
  { id: "cafe", label: "Cafe seating" },
];

export type SpaceFeature = "quiet" | "power" | "wifi" | "shade" | "whiteboard" | "projector" | "step_free";

export const SPACE_FEATURES: readonly Option<SpaceFeature>[] = [
  { id: "quiet", label: "Quiet" },
  { id: "power", label: "Power sockets" },
  { id: "wifi", label: "Wi-Fi" },
  { id: "shade", label: "Shade" },
  { id: "whiteboard", label: "Whiteboard" },
  { id: "projector", label: "Projector" },
  { id: "step_free", label: "Step-free" },
];

export interface Space {
  id: string;
  name: string;
  kind: SpaceKind;
  capacity: number;
  placeId: string;
  features: SpaceFeature[];
  /** Opening hours, whole hours in India time. */
  opens: number;
  closes: number;
  /**
   * How full the space tends to be at each hour (0–1). Sample schedules:
   * "live" availability is simulated from these and must say so.
   */
  occupancy: number[];
  bookable: boolean;
  source: Source;
}

export interface Booking {
  id: string;
  spaceId: string;
  /** ISO date. */
  date: string;
  /** Start hour, whole hours in India time. */
  start: number;
  durationMin: number;
  partySize: number;
  name: string;
  purpose?: string;
  reference: string;
  createdAt: string;
  status: "requested" | "cancelled";
}

/* ------------------------------------------------------------------ */
/* FindIt: lost and found                                              */
/* ------------------------------------------------------------------ */

export type ItemCategory =
  | "wallet"
  | "id_card"
  | "keys"
  | "earphones"
  | "phone"
  | "bag"
  | "bottle"
  | "spectacles"
  | "umbrella"
  | "jewellery"
  | "other";

export const ITEM_CATEGORIES: readonly Option<ItemCategory>[] = [
  { id: "wallet", label: "Wallet" },
  { id: "id_card", label: "ID card" },
  { id: "keys", label: "Keys" },
  { id: "earphones", label: "Earphones" },
  { id: "phone", label: "Phone" },
  { id: "bag", label: "Bag" },
  { id: "bottle", label: "Water bottle" },
  { id: "spectacles", label: "Spectacles" },
  { id: "umbrella", label: "Umbrella" },
  { id: "jewellery", label: "Jewellery" },
  { id: "other", label: "Something else" },
];

export type ItemColor =
  | "black"
  | "brown"
  | "tan"
  | "blue"
  | "red"
  | "green"
  | "white"
  | "grey"
  | "silver"
  | "gold"
  | "pink"
  | "purple"
  | "orange"
  | "yellow"
  | "multicolor"
  | "other";

export const ITEM_COLORS: readonly Option<ItemColor>[] = [
  "black",
  "brown",
  "tan",
  "blue",
  "red",
  "green",
  "white",
  "grey",
  "silver",
  "gold",
  "pink",
  "purple",
  "orange",
  "yellow",
  "multicolor",
].map((id) => ({ id: id as ItemColor, label: id[0].toUpperCase() + id.slice(1) }));

export interface Listing {
  id: string;
  kind: "lost" | "found";
  source: Source;
  status: Status;
  /** ISO date the item was lost or found. */
  date: string;
  createdAt: string;
  category: ItemCategory;
  title: string;
  description: string;
  color?: ItemColor;
  brand?: string;
  placeId: string;
  photoId?: string;
  /** First name, or "Someone" when the person chose not to show it. */
  author: string;
  /**
   * Only on "found" items: a detail the finder keeps back, so only the real
   * owner can describe it. Never shown until a claim is verified.
   */
  hiddenDetail?: string;
  /** Only on lost phones. */
  phone?: PhoneDetails;
  /** Short code printed on a lost-phone recovery card. */
  recoveryCode?: string;
  /** True for listings published from this device. Only these show a recovery code. */
  mine?: boolean;
}

export interface PhoneDetails {
  look: string;
  /** Shown to whoever finds the phone. */
  finderNote?: string;
}

/** Someone saying an item is theirs, or that they found a phone. */
export interface Claim {
  id: string;
  /** The listing claimed: the found item for an owner claim, the lost phone for a finder claim. */
  listingId: string;
  /** The lost item an owner claimed from, so it can be marked found when the claim is verified. */
  lostId?: string;
  kind: "owner" | "finder";
  name: string;
  /** The hidden detail as the claimant typed it. */
  answer?: string;
  note?: string;
  createdAt: string;
  status: "pending" | "verified";
}

/* ------------------------------------------------------------------ */
/* Touch Grass Together and PairUp                                     */
/* ------------------------------------------------------------------ */

export type Intent = "build" | "walk" | "idea" | "care" | "learn";
export type Energy = "quiet" | "open" | "ready";

export const INTENTS: readonly Option<Intent>[] = [
  { id: "build", label: "Find a builder collaborator" },
  { id: "walk", label: "Take a short walk" },
  { id: "idea", label: "Share an idea" },
  { id: "care", label: "Help care for the park" },
  { id: "learn", label: "Learn from someone" },
];

export const ENERGIES: readonly Option<Energy>[] = [
  { id: "quiet", label: "Quiet, low-key" },
  { id: "open", label: "Open to chat" },
  { id: "ready", label: "Ready to collaborate" },
];

export const SKILLS: readonly string[] = [
  "design",
  "writing",
  "photography",
  "gardening",
  "maps",
  "civic",
  "ai",
  "data",
  "marketing",
  "teaching",
];

export interface ParkEvent {
  id: string;
  title: string;
  venue: string;
  /** ISO date and India-time hours. */
  date: string;
  starts: number;
  ends: number;
  source: Source;
}

/** An opt-in participant. First name only; never contact details or a location. */
export interface JoinIntent {
  id: string;
  eventId: string;
  firstName: string;
  intent: Intent;
  skills: string[];
  energy: Energy;
  /** Explicit opt-in to the code of conduct. Without it there is no matching. */
  consent: boolean;
  createdAt: string;
  mine: boolean;
  source: Source;
  /** The person has left the circle and should not be matched again. */
  left?: boolean;
}

export interface Mission {
  id: string;
  title: string;
  minutes: number;
  steps: string[];
}

export interface MatchGroup {
  id: string;
  eventId: string;
  memberIds: string[];
  mission: Mission;
  /** One plain-language reason per member pair. */
  reasons: string[];
  createdAt: string;
  status: "proposed" | "accepted" | "left";
}

/** A concern raised about another participant. Kept on the device in demo mode. */
export interface Concern {
  id: string;
  targetId: string;
  kind: "report" | "block";
  note?: string;
  createdAt: string;
}

/* ------------------------------------------------------------------ */
/* PairUp: two people who already know each other explore together     */
/* ------------------------------------------------------------------ */

export interface TrailStop {
  placeId: string;
  title: string;
  /** A tiny activity to do together at this stop. */
  prompt: string;
}

export interface Trail {
  id: string;
  code: string;
  name: string;
  minutes: number;
  blurb: string;
  stops: TrailStop[];
}

export interface Pair {
  id: string;
  /** Six letters, split into three parts: trail, meeting point, a random tail. */
  code: string;
  trailId: string;
  meetupId: string;
  ownerName: string;
  partnerName?: string;
  createdAt: string;
  /** Self-reported only: each person says when they have reached the landmark. */
  iAmHere: boolean;
  /** True only in demo mode, after "simulate partner". */
  partnerHere: boolean;
  partnerIsDemo: boolean;
  doneStopIndexes: number[];
  status: "meeting" | "together" | "done";
}

/* ------------------------------------------------------------------ */
/* Flags and the whole device state                                    */
/* ------------------------------------------------------------------ */

export type FlagKind = "incorrect" | "unsafe" | "duplicate" | "other";

export interface Flag {
  id: string;
  kind: FlagKind;
  targetId: string;
  note?: string;
  createdAt: string;
}

export interface AppState {
  version: 1;
  createdAt: string;
  profile: Profile;
  campaigns: CoBuy[];
  quotes: Quote[];
  pledges: Pledge[];
  suppliers: Supplier[];
  observations: Observation[];
  issues: CivicIssue[];
  spaces: Space[];
  bookings: Booking[];
  listings: Listing[];
  claims: Claim[];
  events: ParkEvent[];
  intents: JoinIntent[];
  groups: MatchGroup[];
  concerns: Concern[];
  pairs: Pair[];
  flags: Flag[];
  /** The demo tour: beats already run, and the ids each beat created so it can be undone. */
  tour: { done: string[]; created: Record<string, string[]> };
}
