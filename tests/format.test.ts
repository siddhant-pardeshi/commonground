import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addDays,
  dayDiff,
  fmtDate,
  fmtHour,
  fmtINR,
  fmtPercent,
  fmtQty,
  fmtWindow,
  hourFractionInIndia,
  hourInIndia,
  initials,
  mapDistance,
  plural,
  relativeDay,
  tidiedName,
  todayInIndia,
  weekdayInIndia,
} from "../src/lib/format";

const at = (iso: string) => new Date(iso);

test("dates are India dates, whatever the server's clock says", () => {
  assert.equal(todayInIndia(at("2026-12-12T18:29:59Z")), "2026-12-12");
  assert.equal(todayInIndia(at("2026-12-12T18:30:00Z")), "2026-12-13");
  assert.equal(hourInIndia(at("2026-12-12T10:30:00Z")), 16);
  assert.equal(hourFractionInIndia(at("2026-12-12T11:00:00Z")), 16.5);
  assert.equal(weekdayInIndia(at("2026-12-12T10:30:00Z")), 6, "12 December 2026 is a Saturday");
});

test("date arithmetic crosses months and years", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2026-12-12", -3), "2026-12-09");
  assert.equal(dayDiff("2026-12-12", "2026-12-15"), 3);
  assert.equal(dayDiff("2026-12-15", "2026-12-12"), -3);
  assert.equal(relativeDay("2026-12-13", "2026-12-12"), "tomorrow");
  assert.equal(relativeDay("2026-12-11", "2026-12-12"), "yesterday");
  assert.equal(relativeDay("2026-12-10", "2026-12-12"), "2 days ago");
  assert.equal(relativeDay("2026-12-12", "2026-12-12"), "today");
});

test("money and quantities are formatted the Indian way", () => {
  assert.equal(fmtINR(123450), "₹1,23,450");
  assert.equal(fmtINR(121.5), "₹121.50");
  assert.equal(fmtINR(46, { alwaysPaise: true }), "₹46.00");
  assert.equal(fmtINR(Number.NaN), "—");
  assert.equal(fmtQty(12.5, "kg"), "12.5 kg");
  assert.equal(fmtPercent(0.456), "46%");
  assert.equal(fmtPercent(1.4), "100%");
  assert.equal(fmtHour(9), "09:00");
  // Times of day are read as written, with no zone offset creeping in.
  const plain = (text: string) => text.replace(/[\u202f\u00a0]/g, " ");
  assert.equal(plain(fmtWindow(16, 90)), "4:00 pm – 5:30 pm");
  assert.equal(plain(fmtWindow(9, 60)), "9:00 am – 10:00 am");
  assert.equal(plain(fmtWindow(11, 30)), "11:00 am – 11:30 am");
});

test("dates read as they would on a poster", () => {
  assert.equal(fmtDate("2026-12-12"), "Sat 12 Dec");
});

test("names are tidied, never invented", () => {
  assert.equal(tidiedName("  ada   lovelace "), "Ada lovelace");
  assert.equal(tidiedName("   "), "");
  assert.equal(tidiedName("x".repeat(40)).length, 24);
});

test("initials and plurals", () => {
  assert.equal(initials("Riya"), "RI");
  assert.equal(initials("Cafe Aaranya"), "CA");
  assert.equal(initials(""), "?");
  assert.equal(plural(1, "seat"), "1 seat");
  assert.equal(plural(3, "seat"), "3 seats");
  assert.equal(plural(2, "person", "people"), "2 people");
  assert.equal(mapDistance({ x: 0, y: 0 }, { x: 3, y: 4 }), 5);
});
