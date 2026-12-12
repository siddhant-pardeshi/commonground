import assert from "node:assert/strict";
import { test } from "node:test";
import { createSeedState, PLACES, TRAILS, MEETUPS } from "../src/lib/seed";
import type { AppState, Source } from "../src/lib/types";

const NOW = "2026-12-12T10:30:00.000Z";

function seeded(): AppState {
  return createSeedState(NOW);
}

test("every seeded record is marked as sample data", () => {
  const state = seeded();
  const collections: { name: string; items: { source: Source }[] }[] = [
    { name: "campaigns", items: state.campaigns },
    { name: "quotes", items: state.quotes },
    { name: "pledges", items: state.pledges },
    { name: "suppliers", items: state.suppliers },
    { name: "observations", items: state.observations },
    { name: "issues", items: state.issues },
    { name: "spaces", items: state.spaces },
    { name: "listings", items: state.listings },
    { name: "events", items: state.events },
    { name: "intents", items: state.intents },
  ];
  for (const { name, items } of collections) {
    assert.ok(items.length > 0, `${name} has records`);
    for (const item of items) {
      assert.equal(item.source, "sample", `${name}: ${JSON.stringify(item).slice(0, 60)}`);
    }
  }
});

test("ids are unique inside each collection", () => {
  const state = seeded();
  const groups = [
    state.campaigns, state.quotes, state.pledges, state.suppliers, state.observations, state.issues,
    state.spaces, state.listings, state.events, state.intents,
  ];
  for (const group of groups) {
    const ids = group.map((item) => item.id);
    assert.equal(new Set(ids).size, ids.length);
  }
});

test("the sample content is the content the screens describe", () => {
  const state = seeded();
  assert.equal(state.campaigns.length, 4);
  assert.equal(state.observations.length, 7);
  assert.equal(state.issues.length, 6);
  assert.equal(state.spaces.length, 8);
  assert.equal(state.listings.filter((l) => l.kind === "found").length, 3);
  assert.equal(state.listings.filter((l) => l.kind === "lost").length, 3);
  assert.equal(state.intents.length, 8);
  assert.ok(state.intents.every((i) => i.consent && !i.mine), "sample participants consented and are never me");
  // Every found item keeps a detail back, and that detail is never in its public text.
  for (const found of state.listings.filter((l) => l.kind === "found")) {
    assert.ok(found.hiddenDetail, `${found.id} has a hidden detail`);
    assert.ok(!`${found.title} ${found.description}`.toLowerCase().includes(found.hiddenDetail.toLowerCase()));
  }
});

test("every reference points at something that exists", () => {
  const state = seeded();
  const placeIds = new Set(PLACES.map((p) => p.id));
  for (const item of [...state.observations, ...state.issues, ...state.spaces, ...state.listings]) {
    assert.ok(placeIds.has(item.placeId), `${item.id} refers to the place ${item.placeId}`);
  }
  for (const quote of state.quotes) {
    assert.ok(state.campaigns.some((c) => c.id === quote.campaignId));
    assert.ok(state.suppliers.some((s) => s.id === quote.supplierId));
  }
  for (const pledge of state.pledges) assert.ok(state.campaigns.some((c) => c.id === pledge.campaignId));
  for (const intent of state.intents) assert.ok(state.events.some((e) => e.id === intent.eventId));
});

test("spaces carry a full 24-hour schedule inside sensible opening hours", () => {
  for (const space of seeded().spaces) {
    assert.equal(space.occupancy.length, 24);
    assert.ok(space.opens < space.closes);
    assert.ok(space.capacity > 0);
    for (const level of space.occupancy) assert.ok(level >= 0 && level <= 1);
  }
});

test("trails and meeting points are complete", () => {
  const placeIds = new Set(PLACES.map((p) => p.id));
  assert.equal(TRAILS.length, 3);
  for (const trail of TRAILS) {
    assert.ok(trail.stops.length >= 3);
    assert.equal(trail.code.length, 2);
    for (const stop of trail.stops) assert.ok(placeIds.has(stop.placeId));
  }
  const codes = MEETUPS.map((m) => m.code);
  assert.equal(new Set(codes).size, codes.length, "meeting point codes do not clash");
});

test("a fresh state starts with a guest profile and an untouched tour", () => {
  const state = seeded();
  assert.equal(state.version, 1);
  assert.equal(state.profile.firstName, "Guest");
  assert.equal(state.profile.demoMode, true);
  assert.equal(state.profile.consents.publicFirstName, true);
  assert.equal(state.profile.blockedIds.length, 0);
  assert.deepEqual(state.tour, { done: [], created: {} });
  assert.equal(state.pairs.length, 0);
  assert.equal(state.bookings.length, 0);
});
