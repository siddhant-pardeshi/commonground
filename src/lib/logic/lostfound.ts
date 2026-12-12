/**
 * FindIt matching and owner checks.
 *
 * Suggestions come from plain, explainable rules (category, colour, place,
 * date, words). They are not AI and the interface calls them suggestions.
 */
import { dayDiff, mapDistance } from "../format";
import { placeById } from "../seed";
import type { Claim, Listing } from "../types";

/** Colours people would describe the same object with. */
const NEAR_COLOURS: [string, string][] = [
  ["brown", "tan"],
  ["black", "grey"],
  ["grey", "silver"],
  ["silver", "white"],
  ["gold", "yellow"],
  ["pink", "purple"],
  ["blue", "purple"],
];

export interface MatchReason {
  points: number;
  text: string;
}

export interface Match {
  found: Listing;
  score: number;
  reasons: MatchReason[];
}

const STOP_WORDS = new Set(["the", "a", "an", "and", "of", "in", "on", "it", "is", "my", "with", "at", "to", "for", "by"]);

function words(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 2 && !STOP_WORDS.has(w)),
  );
}

/** Every still-active found listing that could be a lost item, best first. */
export function suggestMatches(listings: Listing[], lostId: string): Match[] {
  const lost = listings.find((l) => l.id === lostId);
  if (!lost || lost.kind !== "lost") return [];
  const lostPlace = placeById(lost.placeId);
  const lostWords = words(`${lost.title} ${lost.description}`);

  return listings
    .filter((l) => l.kind === "found" && l.status === "active")
    .map((found) => {
      const reasons: MatchReason[] = [];
      if (found.category === lost.category) reasons.push({ points: 40, text: "Same kind of item" });

      if (lost.color && found.color) {
        if (lost.color === found.color) reasons.push({ points: 15, text: "Same colour" });
        else if (NEAR_COLOURS.some(([a, b]) => (a === lost.color && b === found.color) || (b === lost.color && a === found.color))) {
          reasons.push({ points: 8, text: "Close in colour" });
        }
      }

      const foundPlace = placeById(found.placeId);
      if (lostPlace && foundPlace) {
        const distance = mapDistance(lostPlace, foundPlace);
        if (distance === 0) reasons.push({ points: 15, text: `Found at ${foundPlace.name}, where it went missing` });
        else if (distance <= 30) reasons.push({ points: 8, text: `Found nearby, at ${foundPlace.name}` });
      }

      const gap = dayDiff(lost.date, found.date);
      if (gap >= 0 && gap <= 14) reasons.push({ points: 10, text: `Found ${gap === 0 ? "the same day" : `${gap} day${gap === 1 ? "" : "s"} later`}` });

      const shared = [...words(`${found.title} ${found.description}`)].filter((w) => lostWords.has(w));
      if (shared.length) reasons.push({ points: Math.min(10, shared.length * 3), text: `Both mention: ${shared.slice(0, 3).join(", ")}` });

      if (lost.brand && found.brand && lost.brand.toLowerCase() === found.brand.toLowerCase()) {
        reasons.push({ points: 10, text: `Same brand (${lost.brand})` });
      }
      return { found, score: reasons.reduce((sum, r) => sum + r.points, 0), reasons };
    })
    .filter((m) => m.score >= 25)
    .sort((a, b) => b.score - a.score || a.found.id.localeCompare(b.found.id));
}

/** Lower-cased, punctuation-free text so small typing differences do not fail a claim. */
export function normaliseDetail(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s\u0900-\u097F]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Whether a claimant's answer matches the detail the finder kept back.
 * A claim counts only when the whole hidden detail is present in the answer.
 */
export function verifyClaim(listing: Listing, answer: string): boolean {
  if (!listing.hiddenDetail) return false;
  return normaliseDetail(answer).includes(normaliseDetail(listing.hiddenDetail));
}

/** A six-character recovery code for a lost-phone card. No letters that look alike. */
export function newRecoveryCode(): string {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 6 }, () => letters[Math.floor(Math.random() * letters.length)]).join("");
}

/** Claims on a listing that were verified by the hidden-detail check. */
export function verifiedClaims(claims: Claim[], listingId: string): Claim[] {
  return claims.filter((c) => c.listingId === listingId && c.status === "verified");
}

/** First names of active listings by kind, for the FindIt summary. */
export function listingCounts(listings: Listing[]): { lost: number; found: number; returned: number } {
  let lost = 0;
  let found = 0;
  let returned = 0;
  for (const listing of listings) {
    if (listing.status === "resolved") returned += 1;
    else if (listing.kind === "lost") lost += 1;
    else found += 1;
  }
  return { lost, found, returned };
}
