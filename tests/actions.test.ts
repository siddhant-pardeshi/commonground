import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addEvent,
  addFlag,
  cancelBooking,
  impact,
  joinCircle,
  joinPairWithCode,
  leaveCircle,
  leaveGroup,
  markTourBeat,
  publishIssue,
  publishObservation,
  raiseConcern,
  removePair,
  requestBooking,
  resetToDemoData,
  reviseIssue,
  saveCircle,
  setIssueStatus,
  setPairHere,
  simulatePartner,
  startPair,
  togglePairStop,
  unblock,
  undoTourBeat,
  updateProfile,
  visible,
} from "../src/lib/actions";
import { nowIso } from "../src/lib/format";
import { matchCircle } from "../src/lib/logic/connect";
import { blankIssue, blankObservation } from "../src/lib/logic/signal";
import { createSeedState } from "../src/lib/seed";
import type { AppState } from "../src/lib/types";
import { must, NOW, TODAY } from "./helpers";

function seeded(): AppState {
  return createSeedState(NOW);
}

const NOTE = { ...blankObservation(), placeId: "east-lawn", date: TODAY, surface: "smooth" as const, notes: "A bench in full sun." };
const REPORT = { ...blankIssue(), placeId: "main-gate", date: TODAY, title: "  Bags by the gate  ", evidence: "Three bags.", action: "Clear the blocked path" };

test("sample content is hidden when demo data is off", () => {
  const state = seeded();
  assert.equal(visible(state.observations, true).length, 7);
  assert.equal(visible(state.observations, false).length, 0);
  const mine = publishObservation(state, NOTE);
  assert.equal(visible(mine.observations, false).length, 1);
});

test("profile changes merge without wiping the other consents", () => {
  const state = updateProfile(seeded(), { firstName: "Ada", consents: { publicFirstName: false } });
  assert.equal(state.profile.firstName, "Ada");
  assert.equal(state.profile.consents.publicFirstName, false);
  assert.equal(state.profile.consents.contactRelay, false);
});

/* ------------------------------------------------------------------ */
/* Places                                                              */
/* ------------------------------------------------------------------ */

test("a note needs a place, and is published as confirmed by a person", () => {
  const state = seeded();
  assert.equal(publishObservation(state, { ...NOTE, placeId: "" }), state, "nothing is published without a place");
  const next = publishObservation(state, NOTE, { id: "obs_test" });
  const note = must(next.observations.find((o) => o.id === "obs_test"), "the note");
  assert.equal(note.source, "community");
  assert.equal(note.status, "community_submitted");
  assert.equal(note.author, "Guest");
  assert.equal(note.analysis, undefined, "a note filled in by hand has no analysis attached");
  assert.equal(next.observations[0]?.id, "obs_test", "the newest note comes first");
});

test("reports can be edited, resolved and reopened only by the device that published them", () => {
  const state = publishIssue(seeded(), REPORT, { id: "iss_test" });
  const report = must(state.issues.find((i) => i.id === "iss_test"), "the report");
  assert.equal(report.title, "Bags by the gate", "the title is trimmed");
  assert.equal(report.status, "community_submitted");

  const edited = reviseIssue(state, "iss_test", { ...REPORT, title: "Bags still by the gate", priority: "high", evidence: "Four bags now." });
  assert.equal(must(edited.issues.find((i) => i.id === "iss_test")).title, "Bags still by the gate");
  assert.equal(must(edited.issues.find((i) => i.id === "iss_test")).priority, "high");
  assert.equal(must(edited.issues.find((i) => i.id === "iss_test")).evidence, "Four bags now.");

  assert.equal(must(setIssueStatus(edited, "iss_test", "resolved").issues.find((i) => i.id === "iss_test")).status, "resolved");
  const sampleUntouched = setIssueStatus(edited, "iss-bench", "resolved");
  assert.equal(must(sampleUntouched.issues.find((i) => i.id === "iss-bench")).status, "sample", "sample reports cannot be closed from here");
  assert.equal(reviseIssue(edited, "iss-bench", REPORT), edited);

  const flagged = addFlag(edited, { kind: "incorrect", targetId: "iss_test" });
  assert.equal(flagged.flags.length, 1);
  assert.equal(flagged.flags[0]?.kind, "incorrect");
});

/* ------------------------------------------------------------------ */
/* Spaces and FindIt                                                   */
/* ------------------------------------------------------------------ */

test("a booking request is recorded with a reference and can be cancelled", () => {
  const state = seeded();
  const next = requestBooking(state, { id: "booking_test", spaceId: "sp-classroom", date: TODAY, start: 14, durationMin: 60, partySize: 4, name: "ada" });
  const booking = must(next.bookings.find((b) => b.id === "booking_test"), "the booking");
  assert.equal(booking.name, "Ada");
  assert.equal(booking.status, "requested");
  assert.match(booking.reference, /^SP-/);
  const cancelled = cancelBooking(next, "booking_test");
  assert.equal(cancelled.bookings[0]?.status, "cancelled");
  assert.equal(cancelled.bookings.length, 1, "cancelling keeps the record");
});

test("an event added on this device is checked before it is saved", () => {
  const state = seeded();
  assert.equal(addEvent(state, { title: "   ", date: TODAY, starts: 16, ends: 19 }), state);
  assert.equal(addEvent(state, { title: "Builders", date: TODAY, starts: 19, ends: 16 }), state);
  const next = addEvent(state, { title: " Builders ", date: TODAY, starts: 16, ends: 19 });
  assert.equal(next.events[0]?.title, "Builders");
  assert.equal(next.events[0]?.source, "community");
  assert.equal(next.events.length, state.events.length + 1);
});

/* ------------------------------------------------------------------ */
/* The circle                                                          */
/* ------------------------------------------------------------------ */

const JOIN = { eventId: "ev-demo-circle", firstName: " ada ", intent: "build" as const, skills: ["ai"], energy: "ready" as const, consent: true };

test("joining needs consent and a first name, and leaves everything else alone", () => {
  const state = seeded();
  assert.equal(joinCircle(state, { ...JOIN, consent: false }), state, "no consent, no joining");
  assert.equal(joinCircle(state, { ...JOIN, firstName: "   " }), state);
  const joined = joinCircle(state, JOIN);
  const mine = must(joined.intents.find((i) => i.mine), "my intent");
  assert.equal(mine.firstName, "Ada");
  assert.equal(mine.source, "community");
  assert.equal(joined.intents.length, state.intents.length + 1);

  const again = joinCircle(joined, { ...JOIN, intent: "walk" });
  assert.equal(again.intents.length, joined.intents.length, "joining again replaces the earlier intent");
  assert.equal(again.intents.find((i) => i.mine)?.intent, "walk");
});

test("a circle is saved with its reasons, and leaving closes it", () => {
  const joined = joinCircle(seeded(), JOIN);
  const me = must(joined.intents.find((i) => i.mine), "my intent");
  const group = must(matchCircle(me, joined.intents), "a group");
  const withGroup = saveCircle(joined, group);
  const saved = must(withGroup.groups[0], "the saved group");
  assert.equal(saved.status, "proposed");
  assert.ok(saved.memberIds.includes(me.id));
  assert.ok(saved.reasons.length > 0);

  assert.equal(leaveGroup(withGroup, saved.id).groups[0]?.status, "left");

  const left = leaveCircle(withGroup);
  assert.equal(must(left.intents.find((i) => i.id === me.id)).left, true);
  assert.equal(left.groups[0]?.status, "left");
});

test("a report is kept, a block also stops matching, and a block can be undone", () => {
  const state = seeded();
  assert.equal(raiseConcern(state, "block", "not-a-participant"), state);
  const reported = raiseConcern(state, "report", "ji-arjun", "Was pushy");
  assert.equal(reported.concerns.length, 1);
  assert.equal(reported.profile.blockedIds.length, 0, "a report does not block");
  const blocked = raiseConcern(reported, "block", "ji-arjun");
  assert.deepEqual(blocked.profile.blockedIds, ["ji-arjun"]);
  assert.equal(blocked.concerns.length, 2);
  const me = { ...JOIN, id: "ji-me", createdAt: "", mine: true, source: "community" as const };
  assert.ok(!must(matchCircle(me, blocked.intents, blocked.profile.blockedIds), "a group").members.some((m) => m.id === "ji-arjun"));
  assert.deepEqual(unblock(blocked, "ji-arjun").profile.blockedIds, []);
});

/* ------------------------------------------------------------------ */
/* PairUp                                                              */
/* ------------------------------------------------------------------ */

test("a pair is started with a code, joined with a code, and walked together", () => {
  const started = startPair(seeded(), "lake-path", "at-cafe");
  assert.equal(started.state.pairs.length, 1);
  assert.match(started.pair.code, /^LK-CA-/);
  assert.equal(started.pair.status, "meeting");

  // Only one pair is kept at a time.
  const replaced = startPair(started.state, "garden-loop", "at-gate");
  assert.equal(replaced.state.pairs.length, 1);
  assert.match(replaced.pair.code, /^GL-MG-/);

  assert.ok("error" in joinPairWithCode(replaced.state, "NOPE-1"), "a code that is not a trail and a meeting point is refused");
  const joined = joinPairWithCode(replaced.state, "lkca7k");
  assert.ok(!("error" in joined));
  if ("error" in joined) return;
  assert.equal(joined.pair.trailId, "lake-path");
  assert.equal(joined.pair.meetupId, "at-cafe");
  assert.equal(joined.pair.code, "LK-CA-7K");

  const here = setPairHere(joined.state, joined.pair.id, true);
  assert.equal(here.pairs[0]?.iAmHere, true);
  assert.equal(here.pairs[0]?.status, "meeting", "one person at the landmark is not a meeting");
  const together = simulatePartner(here, joined.pair.id);
  assert.equal(together.pairs[0]?.partnerHere, true);
  assert.equal(together.pairs[0]?.partnerIsDemo, true, "a simulated partner is always marked as one");
  assert.equal(together.pairs[0]?.status, "together");

  const one = togglePairStop(together, joined.pair.id, 0, 4);
  assert.deepEqual(one.pairs[0]?.doneStopIndexes, [0]);
  const back = togglePairStop(one, joined.pair.id, 0, 4);
  assert.deepEqual(back.pairs[0]?.doneStopIndexes, []);
  let walked = together;
  for (const index of [0, 1, 2, 3]) walked = togglePairStop(walked, joined.pair.id, index, 4);
  assert.equal(walked.pairs[0]?.status, "done");
  const reopened = togglePairStop(walked, joined.pair.id, 3, 4);
  assert.equal(reopened.pairs[0]?.status, "together");
  assert.equal(removePair(reopened, joined.pair.id).pairs.length, 0);
});

/* ------------------------------------------------------------------ */
/* Demo tour                                                           */
/* ------------------------------------------------------------------ */

test("undoing a tour step removes only what the tour itself created", () => {
  const fromTour = publishIssue(seeded(), REPORT, { id: "iss_tour", tourBeat: "issue" });
  const fromTourAgain = publishIssue(fromTour, { ...REPORT, title: "Another" }, { id: "iss_tour_2", tourBeat: "issue" });
  const own = publishIssue(fromTourAgain, { ...REPORT, title: "My own" }, { id: "iss_own" });
  assert.deepEqual(own.tour.done, ["issue"]);
  assert.deepEqual(own.tour.created["issue"], ["iss_tour", "iss_tour_2"]);

  const undone = undoTourBeat(own, "issue");
  assert.deepEqual(undone.issues.filter((i) => i.source === "community").map((i) => i.id), ["iss_own"], "my own report stays");
  assert.deepEqual(undone.tour.done, []);
  assert.deepEqual(undone.tour.created["issue"], []);
});

test("a tour step can be marked done without creating anything", () => {
  const state = markTourBeat(seeded(), "impact");
  assert.deepEqual(state.tour.done, ["impact"]);
  assert.equal(markTourBeat(state, "impact").tour.done.length, 1, "marking twice changes nothing");
});

/* ------------------------------------------------------------------ */
/* Impact and reset                                                    */
/* ------------------------------------------------------------------ */

test("today's numbers are computed from what is on the device", () => {
  // Built from the real clock so the deadlines are in the future whenever this runs.
  const state = createSeedState(nowIso());
  const totals = impact(state);
  assert.equal(totals.saving, 686);
  assert.equal(totals.cafes, 5);
  assert.equal(totals.observations, 7);
  assert.equal(totals.issuesReady, 5, "six reports, one already resolved");
  assert.equal(totals.people, 8);

  const bare = impact({ ...state, profile: { ...state.profile, demoMode: false } });
  assert.deepEqual(bare, { saving: 0, cafes: 0, observations: 0, issuesReady: 0, people: 0 });

  const joined = joinCircle(state, JOIN);
  const withMine = publishObservation(joined, NOTE);
  const paired = startPair(withMine, "lake-path", "at-cafe").state;
  assert.equal(impact(paired).observations, 8);
  assert.equal(impact(paired).people, 11, "nine in the circle (eight sample participants and me), and two in a pair");
});

test("resetting brings back the sample content and keeps the profile", () => {
  const state = seeded();
  const changed = updateProfile(startPair(publishObservation(joinCircle(state, JOIN), NOTE), "lake-path", "at-cafe").state, {
    firstName: "Ada",
    consents: { publicFirstName: false },
  });
  const reset = resetToDemoData(changed);
  assert.equal(reset.profile.firstName, "Ada");
  assert.equal(reset.profile.consents.publicFirstName, false);
  assert.equal(reset.observations.length, 7);
  assert.equal(reset.pairs.length, 0);
  assert.ok(reset.intents.every((i) => !i.mine));
  assert.deepEqual(reset.tour, { done: [], created: {} });
});
