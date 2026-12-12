import assert from "node:assert/strict";
import { test } from "node:test";
import { publishIssue, publishObservation, updateProfile } from "../src/lib/actions";
import {
  DISCLAIMER_ISSUES,
  DISCLAIMER_OBSERVATIONS,
  SUGGESTED_ACTIONS,
  blankIssue,
  blankObservation,
  comfortTags,
  observationMatches,
  shareTextEN,
  shareTextMR,
  strollerSignal,
} from "../src/lib/logic/signal";
import { createSeedState } from "../src/lib/seed";
import type { Observation } from "../src/lib/types";
import { must, NOW } from "./helpers";

function note(id: string): Observation {
  return must(createSeedState(NOW).observations.find((o) => o.id === id), id);
}

test("stroller guidance needs a smooth, step-free, roomy path to say yes", () => {
  assert.equal(strollerSignal(note("obs-gate")), "yes");
  assert.equal(strollerSignal(note("obs-reading")), "yes");
  assert.equal(strollerSignal(note("obs-lake")), "partly", "roomy and step-free, but uneven");
  assert.equal(strollerSignal(note("obs-cafe")), "partly", "smooth and roomy, with a low step");
  assert.equal(strollerSignal(note("obs-loop")), "no", "gravel and narrow");
  assert.equal(strollerSignal(note("obs-gate-loop")), "no", "several steps and narrow");
  assert.equal(strollerSignal({ ...note("obs-gate"), obstruction: "significant" }), "no", "however smooth the path");
});

test("the comfort filters return exactly the notes that qualify", () => {
  const notes = createSeedState(NOW).observations;
  const ids = (filter: Parameters<typeof observationMatches>[1]) => notes.filter((o) => observationMatches(o, filter)).map((o) => o.id);
  assert.deepEqual(ids("shaded"), ["obs-lake", "obs-cafe", "obs-reading"]);
  assert.deepEqual(ids("water"), ["obs-lawn", "obs-cafe"]);
  assert.deepEqual(ids("clear"), ["obs-gate", "obs-lake", "obs-lawn", "obs-cafe", "obs-reading"]);
  assert.deepEqual(ids("smooth"), ["obs-gate", "obs-lawn", "obs-cafe", "obs-reading"]);
  assert.deepEqual(ids("stroller"), ["obs-gate", "obs-lake", "obs-lawn", "obs-cafe", "obs-reading"]);
});

test("tags are short highlights, never a verdict", () => {
  assert.deepEqual(comfortTags(note("obs-gate")), ["Smooth path", "Step-free", "Stroller-friendly signal"]);
  assert.deepEqual(comfortTags(note("obs-lawn")), ["Drinking water", "Smooth path", "Step-free", "Stroller-friendly signal"]);
  assert.deepEqual(comfortTags(note("obs-loop")), ["Step-free"], "gravel and narrow, but honestly without steps");
  assert.ok(!comfortTags(note("obs-gate")).some((t) => /safe|accessible|certified/i.test(t)));
  assert.match(DISCLAIMER_OBSERVATIONS, /not an accessibility or safety certification/);
  assert.match(DISCLAIMER_ISSUES, /does not file an official municipal complaint/);
});

test("a note started by hand has nothing guessed in it", () => {
  const blank = blankObservation();
  assert.equal(blank.placeId, "");
  assert.equal(blank.notes, "");
  for (const key of ["surface", "steps", "width", "seating", "shade", "water", "toilets", "obstruction"] as const) {
    assert.equal(blank[key], "unknown", key);
  }
  const issue = blankIssue();
  assert.equal(issue.title, "");
  assert.equal(issue.evidence, "");
  assert.equal(issue.priority, "low", "the lowest priority until a person raises it");
  assert.ok(SUGGESTED_ACTIONS.some((a) => a.en === issue.action));
});

test("the share text carries the report, the place and the disclaimer", () => {
  const issue = must(createSeedState(NOW).issues.find((i) => i.id === "iss-bench"), "bench report");
  const english = shareTextEN(issue, "Sample");
  for (const part of ["A loose slat on the north-bend bench", "Garden Loop", "Damaged seating or infrastructure", "Medium", "Ask the garden team to inspect and repair", "Community report, not an official municipal complaint."]) {
    assert.ok(english.includes(part), part);
  }
  assert.ok(!english.includes("Meera"), "the reporter's name is not put in the share text");
});

test("the Marathi share text is a template, with the reporter's words left in English", () => {
  const state = createSeedState(NOW);
  const published = publishIssue(
    state,
    { ...blankIssue(), placeId: "main-gate", date: "2026-12-12", category: "litter", priority: "high", title: "Bags by the gate", evidence: "Three black bags since morning.", action: "Add a bin and a pickup round here" },
    { id: "iss_test" },
  );
  const issue = must(published.issues.find((i) => i.id === "iss_test"), "the published report");
  const marathi = shareTextMR(issue, "Community submitted");
  assert.ok(marathi.includes("कचरा किंवा घाणमळ"), "category");
  assert.ok(marathi.includes("जास्त"), "priority");
  assert.ok(marathi.includes("Main Gate"), "place");
  assert.ok(marathi.includes("येथे कचरापेटी आणि एक उचलणी फेरा जोडा"), "the action has a pre-written Marathi line");
  assert.ok(marathi.includes("Three black bags since morning."), "the reporter's own words are not machine-translated");
  assert.ok(marathi.includes("हा सामुदायिक अहवाल आहे"), "the notice is in Marathi too");
});

test("every suggested action has a Marathi line, and they are all distinct", () => {
  assert.equal(SUGGESTED_ACTIONS.length, 8);
  assert.equal(new Set(SUGGESTED_ACTIONS.map((a) => a.en)).size, SUGGESTED_ACTIONS.length);
  for (const action of SUGGESTED_ACTIONS) {
    assert.ok(action.en.length > 8 && action.mr.length > 4);
    assert.ok(/[\u0900-\u097F]/.test(action.mr), `${action.en} has Devanagari`);
  }
});

test("a note published without a name shows as Someone", () => {
  const state = updateProfile(createSeedState(NOW), { consents: { publicFirstName: false } });
  const next = publishObservation(state, { ...blankObservation(), placeId: "east-lawn", date: "2026-12-12" }, { id: "obs_test" });
  assert.equal(must(next.observations.find((o) => o.id === "obs_test")).author, "Someone");
});
