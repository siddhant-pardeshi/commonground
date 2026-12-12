/**
 * Every change to the device state, as plain functions:
 * `(state, input) => nextState`. They never mutate, so the store can persist
 * whatever comes back and the demo tour can undo what it created.
 */
import { nowIso, tidiedName, uid } from "./format";
import { decodePairCode, formatPairCode, makePairCode, type MatchResult } from "./logic/connect";
import { newRecoveryCode, verifyClaim } from "./logic/lostfound";
import { bookingReference } from "./logic/spaces";
import { circleTotals } from "./logic/supply";
import { createSeedState, NEIGHBORHOOD, placeById } from "./seed";
import type {
  AppState,
  Booking,
  CivicIssue,
  Claim,
  Concern,
  Energy,
  Flag,
  Intent,
  JoinIntent,
  Listing,
  Observation,
  Pair,
  ParkEvent,
  Pledge,
  Profile,
  Quote,
  Source,
  Status,
} from "./types";

/** Seeded content is hidden when demo mode is off. */
export function visible<T extends { source: Source }>(items: T[], demoMode: boolean): T[] {
  return demoMode ? items : items.filter((item) => item.source !== "sample");
}

/* ------------------------------------------------------------------ */
/* Profile                                                             */
/* ------------------------------------------------------------------ */

export type ProfilePatch = Partial<Pick<Profile, "firstName" | "role" | "locale" | "demoMode">> & {
  consents?: Partial<Profile["consents"]>;
};

export function updateProfile(state: AppState, patch: ProfilePatch): AppState {
  return { ...state, profile: { ...state.profile, ...patch, consents: { ...state.profile.consents, ...patch.consents } } };
}

/** Back to the sample content. The profile (name, role, consents, blocks) is kept. */
export function resetToDemoData(state: AppState): AppState {
  return createSeedState(nowIso(), state.profile);
}

/** The name shown on things this person publishes. Never a contact detail. */
function authorName(state: AppState): string {
  return state.profile.consents.publicFirstName ? state.profile.firstName : "Someone";
}

/* ------------------------------------------------------------------ */
/* SupplyCircle                                                        */
/* ------------------------------------------------------------------ */

export interface PledgeInput {
  campaignId: string;
  name: string;
  quantity: number;
  preferredDate?: string;
}

/** One pledge per circle per device: a new one replaces the old one. */
export function commitPledge(state: AppState, input: PledgeInput, tourBeat?: string): AppState {
  if (!state.campaigns.some((c) => c.id === input.campaignId) || !(input.quantity > 0)) return state;
  const existing = state.pledges.find((p) => p.campaignId === input.campaignId && p.mine);
  const pledge: Pledge = {
    id: existing?.id ?? uid("pledge"),
    campaignId: input.campaignId,
    name: tidiedName(input.name) || "My kitchen",
    quantity: input.quantity,
    preferredDate: input.preferredDate,
    createdAt: nowIso(),
    mine: true,
    source: "community",
  };
  const next = { ...state, pledges: [...state.pledges.filter((p) => p.id !== pledge.id), pledge] };
  return trackTour(next, tourBeat, pledge.id);
}

export function withdrawPledge(state: AppState, campaignId: string): AppState {
  return { ...state, pledges: state.pledges.filter((p) => !(p.campaignId === campaignId && p.mine)) };
}

export interface QuoteInput {
  campaignId: string;
  supplierName: string;
  unitPrice: number;
  moq: number;
  deliveryFee: number;
  leadTime: string;
  quality: string;
  quoteId?: string;
}

/** A supplier adds or edits one quote. It is marked as theirs, not as sample data. */
export function saveQuote(state: AppState, input: QuoteInput): AppState {
  const supplierName = tidiedName(input.supplierName);
  if (!supplierName || !(input.unitPrice > 0) || !(input.moq > 0) || input.deliveryFee < 0) return state;
  const known = state.suppliers.find((s) => s.name.toLowerCase() === supplierName.toLowerCase());
  const supplier = known ?? { id: uid("sup"), name: supplierName, source: "community" as const };
  const saved: Quote = {
    id: input.quoteId ?? uid("quote"),
    campaignId: input.campaignId,
    supplierId: supplier.id,
    supplierName: supplier.name,
    unitPrice: input.unitPrice,
    moq: input.moq,
    deliveryFee: input.deliveryFee,
    leadTime: input.leadTime.trim() || "Ask the supplier",
    quality: input.quality.trim() || "Not described",
    source: "community",
  };
  return {
    ...state,
    suppliers: known ? state.suppliers : [...state.suppliers, supplier],
    quotes: [...state.quotes.filter((q) => q.id !== saved.id), saved],
  };
}

/* ------------------------------------------------------------------ */
/* Parkability and CivicSignal                                         */
/* ------------------------------------------------------------------ */

export type NewObservation = Omit<Observation, "id" | "createdAt" | "source" | "status" | "author">;
export type NewIssue = Omit<CivicIssue, "id" | "createdAt" | "source" | "status" | "author">;

export interface PublishOptions {
  /** Set when the caller needs to open the new record straight away. */
  id?: string;
  tourBeat?: string;
}

export function publishObservation(state: AppState, draft: NewObservation, options: PublishOptions = {}): AppState {
  if (!draft.placeId) return state;
  const observation: Observation = {
    ...draft,
    id: options.id ?? uid("obs"),
    createdAt: nowIso(),
    source: "community",
    status: "community_submitted",
    author: authorName(state),
  };
  return trackTour({ ...state, observations: [observation, ...state.observations] }, options.tourBeat, observation.id);
}

export function publishIssue(state: AppState, draft: NewIssue, options: PublishOptions = {}): AppState {
  if (!draft.placeId || !draft.title.trim()) return state;
  const issue: CivicIssue = {
    ...draft,
    title: draft.title.trim(),
    id: options.id ?? uid("iss"),
    createdAt: nowIso(),
    source: "community",
    status: "community_submitted",
    author: authorName(state),
  };
  return trackTour({ ...state, issues: [issue, ...state.issues] }, options.tourBeat, issue.id);
}

/** Only reports a person published from this device can be reopened or closed. */
export function setIssueStatus(state: AppState, issueId: string, status: Status): AppState {
  return { ...state, issues: state.issues.map((i) => (i.id === issueId && i.source === "community" ? { ...i, status } : i)) };
}

/** Edits a report in place. Only what was published from this device can be edited. */
export function reviseIssue(state: AppState, issueId: string, draft: NewIssue): AppState {
  const target = state.issues.find((i) => i.id === issueId && i.source === "community");
  if (!target || !draft.placeId || !draft.title.trim()) return state;
  return {
    ...state,
    issues: state.issues.map((i) => (i.id === issueId ? { ...i, ...draft, title: draft.title.trim(), analysis: i.analysis ? { ...i.analysis, reviewedAt: nowIso() } : undefined } : i)),
  };
}

export function addFlag(state: AppState, flag: Omit<Flag, "id" | "createdAt">): AppState {
  const saved: Flag = { ...flag, id: uid("flag"), createdAt: nowIso() };
  return { ...state, flags: [saved, ...state.flags] };
}

/* ------------------------------------------------------------------ */
/* SpaceFinder                                                         */
/* ------------------------------------------------------------------ */

export interface BookingInput {
  /** Set when the caller needs to confirm the request straight away. */
  id?: string;
  reference?: string;
  spaceId: string;
  date: string;
  start: number;
  durationMin: number;
  partySize: number;
  name: string;
  purpose?: string;
}

export function requestBooking(state: AppState, input: BookingInput): AppState {
  const booking: Booking = {
    ...input,
    name: tidiedName(input.name) || "Guest",
    purpose: input.purpose?.trim() || undefined,
    id: input.id ?? uid("booking"),
    reference: input.reference ?? bookingReference(),
    createdAt: nowIso(),
    status: "requested",
  };
  return { ...state, bookings: [booking, ...state.bookings] };
}

export function cancelBooking(state: AppState, bookingId: string): AppState {
  return { ...state, bookings: state.bookings.map((b) => (b.id === bookingId ? { ...b, status: "cancelled" } : b)) };
}

/* ------------------------------------------------------------------ */
/* FindIt                                                              */
/* ------------------------------------------------------------------ */

export type NewListing = Omit<Listing, "id" | "createdAt" | "source" | "status" | "author" | "mine">;

export function publishListing(state: AppState, draft: NewListing, options: PublishOptions = {}): AppState {
  const listing: Listing = {
    ...draft,
    id: options.id ?? uid("lst"),
    createdAt: nowIso(),
    source: "community",
    status: "active",
    author: authorName(state),
    mine: true,
  };
  return { ...state, listings: [listing, ...state.listings] };
}

/**
 * Records a claim. An owner claim is verified on the spot against the detail
 * the finder kept back; when it matches, the item is marked returned, and so
 * is the lost item it was claimed from.
 */
export function addClaim(state: AppState, claim: Omit<Claim, "id" | "createdAt" | "status">): AppState {
  const listing = state.listings.find((l) => l.id === claim.listingId);
  if (!listing) return state;
  const verified = claim.kind === "owner" && verifyClaim(listing, claim.answer ?? "");
  const saved: Claim = { ...claim, name: tidiedName(claim.name) || "Someone", id: uid("claim"), createdAt: nowIso(), status: verified ? "verified" : "pending" };
  const found = new Set([listing.id, ...(claim.lostId ? [claim.lostId] : [])]);
  return {
    ...state,
    claims: [saved, ...state.claims],
    listings: verified ? state.listings.map((l) => (found.has(l.id) ? { ...l, status: "resolved" } : l)) : state.listings,
  };
}

export function markReturned(state: AppState, listingId: string): AppState {
  return { ...state, listings: state.listings.map((l) => (l.id === listingId ? { ...l, status: "resolved" } : l)) };
}

export function withdrawListing(state: AppState, listingId: string): AppState {
  return { ...state, listings: state.listings.filter((l) => l.id !== listingId) };
}

/** A lost-phone report, with the recovery code printed on its card. */
export function reportLostPhone(
  state: AppState,
  input: { look: string; finderNote?: string; placeId: string; date: string },
): { state: AppState; listing: Listing } {
  const listing: Listing = {
    id: uid("lst"),
    kind: "lost",
    source: "community",
    status: "active",
    date: input.date,
    createdAt: nowIso(),
    category: "phone",
    title: `A phone, ${input.look.trim().toLowerCase()}`,
    description: `Lost near ${placeById(input.placeId)?.name ?? "the park"}.`,
    placeId: input.placeId,
    author: authorName(state),
    phone: { look: input.look.trim(), finderNote: input.finderNote?.trim() || undefined },
    recoveryCode: newRecoveryCode(),
    mine: true,
  };
  return { state: { ...state, listings: [listing, ...state.listings] }, listing };
}

/* ------------------------------------------------------------------ */
/* Touch Grass Together                                                */
/* ------------------------------------------------------------------ */

export interface EventInput {
  title: string;
  date: string;
  starts: number;
  ends: number;
}

/** An event added on this device, for when the sample event is switched off. */
export function addEvent(state: AppState, input: EventInput): AppState {
  const title = input.title.trim();
  if (!title || !input.date || !(input.ends > input.starts)) return state;
  const event: ParkEvent = {
    id: uid("evt"),
    title,
    venue: `${NEIGHBORHOOD.name} (added on this device)`,
    date: input.date,
    starts: input.starts,
    ends: input.ends,
    source: "community",
  };
  return { ...state, events: [event, ...state.events] };
}

export interface JoinInput {
  eventId: string;
  firstName: string;
  intent: Intent;
  skills: string[];
  energy: Energy;
  consent: boolean;
}

/** Joins with a first name only. Joining again replaces the earlier intent. */
export function joinCircle(state: AppState, input: JoinInput, tourBeat?: string): AppState {
  if (!input.consent || !tidiedName(input.firstName)) return state;
  const existing = state.intents.find((i) => i.eventId === input.eventId && i.mine);
  const intent: JoinIntent = {
    id: existing?.id ?? uid("ji"),
    eventId: input.eventId,
    firstName: tidiedName(input.firstName),
    intent: input.intent,
    skills: input.skills,
    energy: input.energy,
    consent: true,
    createdAt: nowIso(),
    mine: true,
    source: "community",
  };
  const next = { ...state, intents: [...state.intents.filter((i) => i.id !== intent.id), intent] };
  return trackTour(next, tourBeat, intent.id);
}

/** Leaves the circle: the intent stops matching and the groups close. */
export function leaveCircle(state: AppState): AppState {
  return {
    ...state,
    intents: state.intents.map((i) => (i.mine && !i.left ? { ...i, left: true } : i)),
    groups: state.groups.map((g) => (g.status === "proposed" && g.memberIds.some((id) => state.intents.find((i) => i.id === id)?.mine) ? { ...g, status: "left" } : g)),
  };
}

export function saveCircle(state: AppState, result: MatchResult, tourBeat?: string): AppState {
  const group = {
    id: uid("grp"),
    eventId: result.members[0].eventId,
    memberIds: result.members.map((m) => m.id),
    mission: result.mission,
    reasons: result.reasons,
    createdAt: nowIso(),
    status: "proposed" as const,
  };
  return trackTour({ ...state, groups: [group, ...state.groups.filter((g) => g.status !== "left")].slice(0, 3) }, tourBeat, group.id);
}

export function leaveGroup(state: AppState, groupId: string): AppState {
  return { ...state, groups: state.groups.map((g) => (g.id === groupId ? { ...g, status: "left" } : g)) };
}

/** A report reaches the hosts (kept on this device in demo mode); a block also stops matching. */
export function raiseConcern(state: AppState, kind: Concern["kind"], targetId: string, note?: string): AppState {
  if (!state.intents.some((i) => i.id === targetId)) return state;
  const concern: Concern = { id: uid("concern"), targetId, kind, note: note?.trim() || undefined, createdAt: nowIso() };
  const blockedIds = kind === "block" && !state.profile.blockedIds.includes(targetId) ? [...state.profile.blockedIds, targetId] : state.profile.blockedIds;
  return { ...state, concerns: [concern, ...state.concerns], profile: { ...state.profile, blockedIds } };
}

/** Undoes a block. Matching with that person is allowed again. */
export function unblock(state: AppState, targetId: string): AppState {
  return { ...state, profile: { ...state.profile, blockedIds: state.profile.blockedIds.filter((id) => id !== targetId) } };
}

/* ------------------------------------------------------------------ */
/* PairUp                                                              */
/* ------------------------------------------------------------------ */

function pairFrom(state: AppState, trailId: string, meetupId: string, code: string): Pair {
  return {
    id: uid("pair"),
    code,
    trailId,
    meetupId,
    ownerName: state.profile.firstName,
    createdAt: nowIso(),
    iAmHere: false,
    partnerHere: false,
    partnerIsDemo: false,
    doneStopIndexes: [],
    status: "meeting",
  };
}

/** Starts a pair and returns the code to share. Only one pair is kept at a time. */
export function startPair(state: AppState, trailId: string, meetupId: string): { state: AppState; pair: Pair } {
  const pair = pairFrom(state, trailId, meetupId, makePairCode(trailId, meetupId));
  return { state: { ...state, pairs: [pair] }, pair };
}

/**
 * Joins a pair from a code. The code itself carries the trail and the meeting
 * point, so this works on a second phone with nothing shared but the code.
 */
export function joinPairWithCode(state: AppState, code: string): { state: AppState; pair: Pair } | { error: string } {
  const decoded = decodePairCode(code);
  if (!decoded) return { error: "That code does not match a trail and a meeting point. Check it and try again." };
  const pair = pairFrom(state, decoded.trail.id, decoded.meetup.id, formatPairCode(code));
  return { state: { ...state, pairs: [pair] }, pair };
}

export function setPairHere(state: AppState, pairId: string, here: boolean): AppState {
  return {
    ...state,
    pairs: state.pairs.map((p) => (p.id === pairId ? { ...p, iAmHere: here, status: here && p.partnerHere ? "together" : p.status === "done" ? "done" : "meeting" } : p)),
  };
}

/** Demo only: makes the partner appear at the meeting point. Labelled as simulated. */
export function simulatePartner(state: AppState, pairId: string): AppState {
  return {
    ...state,
    pairs: state.pairs.map((p) =>
      p.id === pairId ? { ...p, partnerHere: true, partnerIsDemo: true, partnerName: p.partnerName ?? "Partner", status: p.iAmHere ? "together" : "meeting" } : p,
    ),
  };
}

export function togglePairStop(state: AppState, pairId: string, index: number, totalStops: number): AppState {
  return {
    ...state,
    pairs: state.pairs.map((p) => {
      if (p.id !== pairId) return p;
      const done = p.doneStopIndexes.includes(index) ? p.doneStopIndexes.filter((i) => i !== index) : [...p.doneStopIndexes, index];
      const status: Pair["status"] = done.length >= totalStops ? "done" : "together";
      return { ...p, doneStopIndexes: done, status };
    }),
  };
}

export function removePair(state: AppState, pairId: string): AppState {
  return { ...state, pairs: state.pairs.filter((p) => p.id !== pairId) };
}

/* ------------------------------------------------------------------ */
/* Demo tour                                                           */
/* ------------------------------------------------------------------ */

export const TOUR_BEATS = ["comfort", "issue", "cobuy", "circle", "impact"] as const;
export type TourBeatId = (typeof TOUR_BEATS)[number];

/** Remembers what a tour beat created, so "undo" removes only that, and marks the beat done. */
function trackTour(state: AppState, beat: string | undefined, id: string): AppState {
  if (!beat) return state;
  const created = state.tour.created[beat] ?? [];
  const done = state.tour.done.includes(beat) ? state.tour.done : [...state.tour.done, beat];
  return { ...state, tour: { done, created: { ...state.tour.created, [beat]: [...created, id] } } };
}

export function markTourBeat(state: AppState, beat: TourBeatId): AppState {
  return { ...state, tour: { ...state.tour, done: state.tour.done.includes(beat) ? state.tour.done : [...state.tour.done, beat] } };
}

/** Removes only what the tour itself added. Nothing a person typed is touched. */
export function undoTourBeat(state: AppState, beat: TourBeatId): AppState {
  const ids = new Set(state.tour.created[beat] ?? []);
  return {
    ...state,
    observations: state.observations.filter((o) => !ids.has(o.id)),
    issues: state.issues.filter((i) => !ids.has(i.id)),
    pledges: state.pledges.filter((p) => !ids.has(p.id)),
    intents: state.intents.filter((i) => !ids.has(i.id)),
    groups: state.groups.filter((g) => !ids.has(g.id)),
    tour: { done: state.tour.done.filter((b) => b !== beat), created: { ...state.tour.created, [beat]: [] } },
  };
}

/* ------------------------------------------------------------------ */
/* Impact                                                              */
/* ------------------------------------------------------------------ */

export interface Impact {
  /** Estimated saving for every open circle that has reached a minimum. */
  saving: number;
  cafes: number;
  observations: number;
  /** Reports published and not yet resolved. */
  issuesReady: number;
  /** People in the circle, plus two per pair. */
  people: number;
}

/** Today's numbers, computed from what is actually in the state. */
export function impact(state: AppState): Impact {
  const demo = state.profile.demoMode;
  const circles = circleTotals(
    demo ? state.campaigns : state.campaigns.filter((c) => c.source === "community"),
    state.quotes,
    demo ? state.pledges : state.pledges.filter((p) => p.mine),
  );
  const intents = visible(state.intents, demo).filter((i) => !i.left);
  return {
    saving: circles.saving,
    cafes: circles.cafes,
    observations: visible(state.observations, demo).length,
    issuesReady: visible(state.issues, demo).filter((i) => i.status !== "resolved" && i.status !== "draft").length,
    people: intents.length + state.pairs.length * 2,
  };
}

