import assert from "node:assert/strict";
import { test } from "node:test";
import { addClaim, publishListing, reportLostPhone, updateProfile } from "../src/lib/actions";
import { listingCounts, normaliseDetail, suggestMatches, verifyClaim } from "../src/lib/logic/lostfound";
import { createSeedState } from "../src/lib/seed";
import type { Listing } from "../src/lib/types";
import { must, NOW } from "./helpers";

function seeded() {
  return createSeedState(NOW);
}

function listing(state: ReturnType<typeof seeded>, id: string): Listing {
  return must(state.listings.find((l) => l.id === id), id);
}

test("a lost wallet is matched with the wallet that was handed in, with every reason shown", () => {
  const state = seeded();
  const matches = suggestMatches(state.listings, "lst-wallet-lost");
  assert.equal(matches.length, 1, "nothing else clears the bar");
  const [top] = matches;
  assert.equal(top.found.id, "lst-wallet-found");
  // Same kind of item 40, same colour 15, found nearby 8, found the next day 10, shared words 10.
  assert.equal(top.score, 83);
  assert.deepEqual(
    top.reasons.map((r) => r.text),
    ["Same kind of item", "Same colour", "Found nearby, at Cafe Entrance", "Found 1 day later", "Both mention: wallet, lake, bench"],
  );
});

test("suggestions need a real reason, and ignore what is already returned", () => {
  const state = seeded();
  assert.deepEqual(suggestMatches(state.listings, "lst-keys-lost"), [], "three keys on a blue ring match nothing");
  assert.deepEqual(suggestMatches(state.listings, "lst-wallet-found"), [], "a found item is not searched");
  const resolved: Listing[] = state.listings.map((l) => (l.id === "lst-wallet-found" ? { ...l, status: "resolved" } : l));
  assert.deepEqual(suggestMatches(resolved, "lst-wallet-lost"), []);
});

test("a claim passes only when the whole kept-back detail is described", () => {
  const state = seeded();
  const found = listing(state, "lst-wallet-found");
  assert.equal(verifyClaim(found, "A blue library card and two ten-rupee coins"), true);
  assert.equal(verifyClaim(found, "  a BLUE library CARD, and TWO ten-rupee coins! "), true, "case and punctuation do not matter");
  assert.equal(verifyClaim(found, "a blue library card"), false, "a part of the detail is not enough");
  assert.equal(verifyClaim(found, ""), false);
  assert.equal(verifyClaim(listing(state, "lst-wallet-lost"), "anything"), false, "a lost item has no detail to check");
  assert.equal(normaliseDetail("  Hello,   World! "), "hello world");
});

test("a verified claim closes the listing; anything else waits for review", () => {
  const state = seeded();
  const right = addClaim(state, { listingId: "lst-wallet-found", kind: "owner", name: "kabir", answer: "a blue library card and two ten-rupee coins" });
  assert.equal(must(right.listings.find((l) => l.id === "lst-wallet-found")).status, "resolved");
  const claim = must(right.claims[0], "claim");
  assert.equal(claim.status, "verified");
  assert.equal(claim.name, "Kabir");

  const wrong = addClaim(state, { listingId: "lst-wallet-found", kind: "owner", name: "someone", answer: "it is brown" });
  assert.equal(must(wrong.listings.find((l) => l.id === "lst-wallet-found")).status, "active");
  assert.equal(wrong.claims[0]?.status, "pending");

  const finder = addClaim(state, { listingId: "lst-wallet-lost", kind: "finder", name: "dev" });
  assert.equal(finder.claims[0]?.status, "pending", "a finder is never auto-verified");
  assert.equal(addClaim(state, { listingId: "no-such-listing", kind: "owner", name: "x" }), state);
});

test("a verified claim also closes the lost item it was made from; a pending one closes nothing", () => {
  const state = seeded();
  const right = addClaim(state, {
    listingId: "lst-wallet-found",
    lostId: "lst-wallet-lost",
    kind: "owner",
    name: "kabir",
    answer: "a blue library card and two ten-rupee coins",
  });
  assert.equal(listing(right, "lst-wallet-found").status, "resolved");
  assert.equal(listing(right, "lst-wallet-lost").status, "resolved", "the owner's own listing is found too");
  assert.deepEqual(listingCounts(right.listings), { lost: 2, found: 2, returned: 2 });

  const wrong = addClaim(state, { listingId: "lst-wallet-found", lostId: "lst-wallet-lost", kind: "owner", name: "someone", answer: "it is brown" });
  assert.equal(listing(wrong, "lst-wallet-found").status, "active");
  assert.equal(listing(wrong, "lst-wallet-lost").status, "active");
  assert.equal(must(wrong.claims[0], "claim").lostId, "lst-wallet-lost", "the pending claim remembers where it was made");
});

test("a lost phone gets a recovery code and never a contact detail", () => {
  const state = updateProfile(seeded(), { consents: { publicFirstName: true } });
  const { state: next, listing: phone } = reportLostPhone(state, {
    look: " Black case with a cracked corner ",
    finderNote: "Hand it in at the cafe counter.",
    placeId: "lake-path",
    date: "2026-12-12",
  });
  assert.equal(phone.category, "phone");
  assert.equal(phone.kind, "lost");
  assert.equal(phone.mine, true);
  assert.equal(phone.phone?.look, "Black case with a cracked corner");
  assert.match(phone.recoveryCode ?? "", /^[A-HJ-NP-Z2-9]{6}$/);
  assert.equal(phone.title, "A phone, black case with a cracked corner");
  assert.match(phone.description, /Lake Path/);
  // The code is a secret between the owner and whoever holds the card: it is not in any public text.
  assert.ok(!`${phone.title} ${phone.description}`.includes(phone.recoveryCode ?? "¢"));
  assert.equal(next.listings.length, state.listings.length + 1);
});

test("a listing published here is marked as mine and carries the author's choice", () => {
  const state = seeded();
  const next = publishListing(
    state,
    { kind: "found", date: "2026-12-12", category: "keys", title: "A bunch of keys", description: "By the gate.", placeId: "main-gate", hiddenDetail: "a red fob" },
    { id: "lst_test" },
  );
  const posted = must(next.listings.find((l) => l.id === "lst_test"), "posted listing");
  assert.equal(posted.mine, true);
  assert.equal(posted.source, "community");
  assert.equal(posted.status, "active");
  assert.equal(posted.author, "Guest", "the first name is shown while that is allowed");
  const hidden = publishListing(updateProfile(next, { consents: { publicFirstName: false } }), {
    kind: "lost", date: "2026-12-12", category: "bag", title: "A bag", description: "Blue.", placeId: "main-gate",
  });
  assert.equal(hidden.listings[0]?.author, "Someone");
});

test("the summary counts each listing once", () => {
  assert.deepEqual(listingCounts(seeded().listings), { lost: 3, found: 3, returned: 0 });
  const resolved = seeded().listings.map((l, i) => (i < 2 ? { ...l, status: "resolved" as const } : l));
  assert.equal(listingCounts(resolved).returned, 2);
});
