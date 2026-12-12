import assert from "node:assert/strict";
import { test } from "node:test";
import { commitPledge, withdrawPledge } from "../src/lib/actions";
import { addDays, nowIso } from "../src/lib/format";
import { campaignMath, circleTotals, pledgeSavings, savingsExplanation } from "../src/lib/logic/supply";
import { createSeedState } from "../src/lib/seed";
import type { Pledge } from "../src/lib/types";
import { must, NOW, TODAY } from "./helpers";

function seeded() {
  return createSeedState(NOW);
}

function tomatoes(state = seeded()) {
  return must(state.campaigns.find((c) => c.id === "cobuy-tomatoes"), "tomatoes");
}

test("a circle is priced by the tier it has reached", () => {
  const state = seeded();
  const math = campaignMath(tomatoes(state), state.quotes, state.pledges, TODAY);
  assert.equal(math.pooled, 52, "20 + 18 + 14 kg");
  assert.equal(math.unlocked, false);
  assert.equal(math.best, null);
  assert.equal(math.next?.supplierName, "GreenBasket", "the nearer minimum is the next tier");
  assert.equal(math.next?.shortfall, 8);
  assert.equal(math.unitPrice, 34);
  assert.equal(math.moq, 60);
  assert.equal(math.progress, 52 / 60);
  assert.equal(math.circleSaving, (46 - 34) * 52 - 120);
  assert.equal(math.phase, "building");
});

test("twelve more kilos unlock the first minimum", () => {
  const state = seeded();
  const mine: Pledge = { id: "pledge-mine", campaignId: "cobuy-tomatoes", name: "My kitchen", quantity: 12, createdAt: "", mine: true, source: "community" };
  const math = campaignMath(tomatoes(state), state.quotes, [...state.pledges, mine], TODAY);
  assert.equal(math.pooled, 64);
  assert.equal(math.unlocked, true);
  assert.equal(math.best?.supplierName, "GreenBasket");
  assert.equal(math.best?.landedUnit, 34 + 120 / 64, "the delivery fee is shared across the whole pool");
  assert.equal(math.next?.supplierName, "Deccan Farm Collective");
  assert.equal(math.circleSaving, (46 - 34) * 64 - 120);
  assert.equal(math.phase, "reached");
});

test("when both tiers are unlocked the lower landed cost wins", () => {
  const state = seeded();
  const mine: Pledge = { id: "pledge-mine", campaignId: "cobuy-tomatoes", name: "My kitchen", quantity: 98, createdAt: "", mine: true, source: "community" };
  const math = campaignMath(tomatoes(state), state.quotes, [...state.pledges, mine], TODAY);
  assert.equal(math.pooled, 150);
  assert.equal(math.best?.supplierName, "Deccan Farm Collective");
  assert.equal(math.best?.landedUnit, 31 + 180 / 150);
  assert.equal(math.next, null);
});

test("a circle closes after its deadline, and an empty one shows the retail price", () => {
  const state = seeded();
  assert.equal(campaignMath(tomatoes(state), state.quotes, state.pledges, addDays(TODAY, 4)).phase, "closed");
  const empty = campaignMath({ ...tomatoes(state), id: "cobuy-none" }, [], [], TODAY);
  assert.equal(empty.pooled, 0);
  assert.equal(empty.unitPrice, 46);
  assert.equal(empty.progress, 0);
  assert.equal(empty.circleSaving, 0);
});

test("a pledge's saving accounts for its share of the flat delivery fee", () => {
  const state = seeded();
  const mine: Pledge = { id: "pledge-mine", campaignId: "cobuy-tomatoes", name: "My kitchen", quantity: 12, createdAt: "", mine: true, source: "community" };
  const math = campaignMath(tomatoes(state), state.quotes, [...state.pledges, mine], TODAY);
  const saving = pledgeSavings(tomatoes(state), math, 12);
  assert.equal(saving.gross, (46 - 34) * 12);
  assert.equal(saving.deliveryShare, (120 * 12) / 64);
  assert.equal(saving.total, 144 - 22.5);
  assert.ok(Math.abs(saving.percent - 121.5 / 552) < 1e-12);
  assert.equal(saving.effectiveUnit, 34 + 22.5 / 12);
  assert.equal(pledgeSavings(tomatoes(state), math, 0).effectiveUnit, math.unitPrice);
});

test("the working is spelled out in rupees, line by line", () => {
  const state = seeded();
  const mine: Pledge = { id: "pledge-mine", campaignId: "cobuy-tomatoes", name: "My kitchen", quantity: 12, createdAt: "", mine: true, source: "community" };
  const math = campaignMath(tomatoes(state), state.quotes, [...state.pledges, mine], TODAY);
  const lines = savingsExplanation(tomatoes(state), math, 12);
  assert.equal(lines.length, 4);
  for (const line of lines) assert.match(line, /₹/);
  assert.match(lines[3], /₹121\.50/);
});

test("the impact totals only count circles that have reached a minimum", () => {
  // Built from the real clock so the deadlines are in the future whenever this runs.
  const state = createSeedState(nowIso());
  const totals = circleTotals(state.campaigns, state.quotes, state.pledges);
  // Onions (46 kg on the 40 kg tier) and rice (30 kg on the 30 kg tier).
  assert.equal(totals.saving, (38 - 27) * 46 - 120 + (128 - 112) * 30 - 180);
  assert.equal(totals.pledged, 76);
  assert.equal(totals.cafes, 5);
});

test("a pledge is interest only, one per circle, and replaces itself", () => {
  const state = seeded();
  const first = commitPledge(state, { campaignId: "cobuy-tomatoes", name: "  my   kitchen ", quantity: 12 }, "cobuy");
  assert.notEqual(first, state);
  assert.equal(first.pledges.length, state.pledges.length + 1);
  const pledge = must(first.pledges.find((p) => p.mine), "my pledge");
  assert.equal(pledge.name, "My kitchen");
  assert.equal(pledge.source, "community");
  assert.equal(pledge.quantity, 12);
  assert.ok(must(first.tour.created["cobuy"], "tour record").includes(pledge.id));
  assert.ok(first.tour.done.includes("cobuy"));

  const again = commitPledge(first, { campaignId: "cobuy-tomatoes", name: "My kitchen", quantity: 20 });
  assert.equal(again.pledges.length, first.pledges.length, "a second pledge replaces the first");
  assert.equal(again.pledges.find((p) => p.mine)?.quantity, 20);

  assert.equal(commitPledge(state, { campaignId: "cobuy-tomatoes", name: "X", quantity: 0 }), state, "a zero pledge changes nothing");
  assert.equal(commitPledge(state, { campaignId: "no-such-circle", name: "X", quantity: 5 }), state);

  const gone = withdrawPledge(again, "cobuy-tomatoes");
  assert.equal(gone.pledges.length, state.pledges.length);
  assert.ok(gone.pledges.every((p) => !p.mine));
  assert.ok(gone.pledges.some((p) => p.id === "cobuy-tomatoes-pledge-1"), "other people's pledges are untouched");
});
