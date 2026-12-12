import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CODE_OF_CONDUCT,
  MAX_GROUP,
  MIN_PAIR_SCORE,
  MISSIONS,
  decodePairCode,
  makePairCode,
  matchCircle,
  pairRoute,
  pairSummary,
  pickMission,
  scorePair,
  walkGuide,
} from "../src/lib/logic/connect";
import { createSeedState } from "../src/lib/seed";
import type { Intent, JoinIntent, Pair } from "../src/lib/types";
import { must, NOW } from "./helpers";

function me(overrides: Partial<JoinIntent> = {}): JoinIntent {
  return {
    id: "ji-me",
    eventId: "ev-demo-circle",
    firstName: "Ada",
    intent: "build",
    skills: ["ai"],
    energy: "ready",
    consent: true,
    createdAt: "",
    mine: true,
    source: "community",
    ...overrides,
  };
}

function others(): JoinIntent[] {
  return createSeedState(NOW).intents;
}

function person(id: string): JoinIntent {
  return must(others().find((i) => i.id === id), id);
}

test("two people are scored on what they came for, their pace and their skills", () => {
  const arjun = scorePair(me(), person("ji-arjun"));
  assert.equal(arjun.score, 7);
  assert.ok(arjun.reasons.includes("Arjun is ready to get building, like you."));
  assert.ok(arjun.reasons.includes("You are both looking for a builder."));
  assert.ok(arjun.reasons.includes("Your skills do not overlap, so you would cover more ground together."));

  const farah = scorePair(me(), person("ji-farah"));
  assert.equal(farah.score, 6);
  assert.ok(farah.reasons.includes("You both listed ai."));

  const sana = scorePair(me(), person("ji-sana"));
  assert.equal(sana.score, MIN_PAIR_SCORE - 2);
  assert.ok(sana.reasons.includes("Sana has a different pace. Take it gently and say so early."));
});

test("a circle is two to four people whose choices work together", () => {
  const group = must(matchCircle(me(), others()), "a group is found");
  assert.deepEqual(
    group.members.map((m) => m.id),
    ["ji-me", "ji-arjun", "ji-farah", "ji-dev"],
  );
  assert.equal(group.members.length, MAX_GROUP);
  assert.equal(group.mission, MISSIONS.pitch);
  assert.ok(group.reasons.length > 0, "every group says why it was made");
  for (const member of group.members.slice(1)) {
    for (const other of group.members) assert.ok(scorePair(member, other).score >= MIN_PAIR_SCORE, `${member.firstName} and ${other.firstName}`);
  }
});

test("blocked people are never matched", () => {
  const group = must(matchCircle(me(), others(), ["ji-arjun"]), "a group without Arjun");
  assert.ok(!group.members.some((m) => m.id === "ji-arjun"));
  assert.deepEqual(
    group.members.map((m) => m.id),
    ["ji-me", "ji-farah", "ji-dev", "ji-kabir"],
  );
});

test("people who did not consent, have left, or are at another event are left out", () => {
  const extra: JoinIntent[] = [
    me({ id: "ji-no-consent", mine: false, firstName: "No", consent: false }),
    me({ id: "ji-left", mine: false, firstName: "Gone", left: true }),
    me({ id: "ji-elsewhere", mine: false, firstName: "Far", eventId: "another-event" }),
  ];
  const group = must(matchCircle(me(), [...others(), ...extra]), "a group");
  for (const id of ["ji-no-consent", "ji-left", "ji-elsewhere"]) assert.ok(!group.members.some((m) => m.id === id), id);
});

test("when nobody clears the bar there is no group", () => {
  const walkers: JoinIntent[] = ["a", "b"].map((id) =>
    me({ id, mine: false, firstName: id.toUpperCase(), intent: "walk", energy: "quiet", skills: [] }),
  );
  assert.equal(matchCircle(me(), walkers), null);
  assert.equal(matchCircle(me(), []), null);
  assert.equal(matchCircle(me(), others().map((o) => ({ ...o, eventId: "elsewhere" }))), null);
});

test("the mission follows what the group came for", () => {
  const withIntent = (ids: Intent[]) => ids.map((intent, i) => me({ id: `m${i}`, intent }));
  assert.equal(pickMission(withIntent(["care", "walk"])), MISSIONS.care);
  assert.equal(pickMission(withIntent(["build", "learn"])), MISSIONS.pitch);
  assert.equal(pickMission(withIntent(["build"])), MISSIONS.comfort);
  assert.equal(pickMission(withIntent(["walk"])), MISSIONS.walk);
  for (const mission of Object.values(MISSIONS)) assert.equal(mission.minutes, 10);
});

test("a pair code carries the trail and the meeting point, so it works on a second phone", () => {
  assert.match(makePairCode("garden-loop", "at-cafe"), /^GL-CA-[A-HJ-NP-Z2-9]{2}$/);
  const decoded = must(decodePairCode("GL-CA-7K"), "a valid code");
  assert.equal(decoded.trail.id, "garden-loop");
  assert.equal(decoded.meetup.id, "at-cafe");
  assert.equal(decodePairCode("glca7k")?.trail.id, "garden-loop", "typed without the dashes");
  for (const bad of ["XX-CA-7K", "GL-ZZ-7K", "GLCA7K1", "", "GL-CA"]) assert.equal(decodePairCode(bad), null, bad);
  assert.throws(() => makePairCode("no-trail", "at-cafe"));
});

test("walking directions come from the map and stay inside a few minutes", () => {
  assert.deepEqual(walkGuide("main-gate", "main-gate"), { minutes: 0, heading: "", text: "You are already at Main Gate." });
  const toCafe = must(walkGuide("main-gate", "cafe-entrance"), "a guide");
  assert.equal(toCafe.minutes, 4);
  assert.equal(toCafe.heading, "north-east");
  assert.equal(toCafe.text, "From Main Gate, head north-east towards Cafe Entrance. Roughly 4 minutes on the map.");
  assert.equal(walkGuide("park-pavilion", "community-hall")?.heading, "south");
  assert.ok(must(walkGuide("lake-path", "park-pavilion"), "a guide").minutes <= 3, "a park is crossed in minutes, not hours");
  assert.equal(walkGuide("main-gate", "nowhere"), null);
});

test("a pair is described in one honest line", () => {
  const pair: Pair = {
    id: "pair-1",
    code: "GL-CA-7K",
    trailId: "garden-loop",
    meetupId: "at-cafe",
    ownerName: "Ada",
    createdAt: "",
    iAmHere: false,
    partnerHere: false,
    partnerIsDemo: false,
    doneStopIndexes: [],
    status: "meeting",
  };
  assert.equal(pairSummary(pair), "Meeting at Cafe Entrance");
  assert.equal(pairSummary({ ...pair, iAmHere: true }), "You are at the meeting point, waiting");
  assert.equal(pairSummary({ ...pair, partnerHere: true }), "Your partner is at the meeting point");
  assert.equal(pairSummary({ ...pair, iAmHere: true, partnerHere: true, status: "together" }), "0 of 4 stops done");
  assert.equal(pairSummary({ ...pair, status: "done" }), "Trail complete");
  assert.deepEqual(pairRoute(pair), ["cafe-entrance", "main-gate", "garden-loop", "reading-corner", "cafe-entrance"]);
});

test("the code of conduct is explicit that this is not a dating feature", () => {
  assert.ok(CODE_OF_CONDUCT.some((line) => /dating/i.test(line)));
  assert.ok(CODE_OF_CONDUCT.some((line) => /leave at any time/i.test(line)));
  assert.ok(CODE_OF_CONDUCT.some((line) => /first names/i.test(line)));
  assert.ok(CODE_OF_CONDUCT.some((line) => /inside the venue/i.test(line)));
});
