import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays } from "../src/lib/format";
import { bookingReference, checkBooking, nextSevenDays, seatsReserved, spaceStatus } from "../src/lib/logic/spaces";
import { createSeedState } from "../src/lib/seed";
import type { Booking, Space } from "../src/lib/types";
import { ist, must, NOW } from "./helpers";

function space(id: string): Space {
  return must(createSeedState(NOW).spaces.find((s) => s.id === id), id);
}

function booking(overrides: Partial<Booking> = {}): Booking {
  return {
    id: "booking-1",
    spaceId: "sp-reading-room",
    date: "2026-12-12",
    start: 17,
    durationMin: 90,
    partySize: 6,
    name: "Ada",
    reference: "SP-TEST",
    createdAt: "",
    status: "requested",
    ...overrides,
  };
}

test("a space is closed outside its opening hours, and says when it opens", () => {
  const early = spaceStatus(space("sp-reading-room"), [], ist("05:00:00"));
  assert.equal(early.state, "closed");
  assert.equal(early.isOpen, false);
  assert.equal(early.free, 0);
  assert.equal(early.outlook, "Opens at 09:00.");
  const late = spaceStatus(space("sp-reading-room"), [], ist("21:00:00"));
  assert.equal(late.state, "closed");
  assert.equal(late.outlook, "Opens 09:00 tomorrow.");
});

test("seats free come from the sample schedule", () => {
  const reading = space("sp-reading-room");
  const opening = spaceStatus(reading, [], ist("09:00:00"));
  assert.equal(opening.isOpen, true);
  assert.equal(opening.busy, 6);
  assert.equal(opening.free, 18);
  assert.equal(opening.state, "free");
  const evening = spaceStatus(reading, [], ist("17:00:00"));
  assert.equal(evening.busy, 19);
  assert.equal(evening.free, 5);
  assert.equal(evening.state, "filling");
  assert.match(evening.outlook, /./, "the outlook always says something");
});

test("bookings on this device take seats, and seats never go below zero", () => {
  const reading = space("sp-reading-room");
  const taken = spaceStatus(reading, [booking({ durationMin: 60 })], ist("17:00:00"));
  assert.equal(taken.busy, 24);
  assert.equal(taken.free, 0);
  assert.equal(taken.state, "full");
  const elsewhere = spaceStatus(reading, [booking({ spaceId: "sp-study-nook" })], ist("17:00:00"));
  assert.equal(elsewhere.free, 5, "a booking for another space changes nothing here");
  const cancelled = spaceStatus(reading, [booking({ status: "cancelled" })], ist("17:00:00"));
  assert.equal(cancelled.free, 5);
});

test("open park spaces are busier at the weekend", () => {
  const pavilion = space("sp-pavilion");
  assert.equal(spaceStatus(pavilion, [], ist("12:00:00")).busy, 20, "Saturday");
  const monday = new Date("2026-12-14T12:00:00+05:30");
  assert.equal(spaceStatus(pavilion, [], monday).busy, 17, "Monday");
});

test("reserved seats only count for the hours a booking covers", () => {
  const list = [booking()];
  assert.equal(seatsReserved("sp-reading-room", list, "2026-12-12", 17), 6);
  assert.equal(seatsReserved("sp-reading-room", list, "2026-12-12", 18), 6, "17:00 to 18:30 covers the 18:00 hour");
  assert.equal(seatsReserved("sp-reading-room", list, "2026-12-12", 19), 0);
  assert.equal(seatsReserved("sp-reading-room", list, "2026-12-13", 17), 0, "another day");
  assert.equal(seatsReserved("sp-study-nook", list, "2026-12-12", 17), 0);
});

test("a booking request is checked before it is recorded", () => {
  const now = ist("10:00:00");
  const classroom = space("sp-classroom");
  const meeting = space("sp-meeting-room");
  const ok = checkBooking(classroom, [], "2026-12-12", 11, 60, 5, now);
  assert.deepEqual(ok, { ok: true, freeAtTime: 6 });
  assert.match(checkBooking(classroom, [], "2026-12-12", 11, 60, 7, now).reason ?? "", /Only 6 of 40 seats/);
  assert.match(checkBooking(meeting, [], "2026-12-12", 10, 60, 2, now).reason ?? "", /already passed/);
  assert.match(checkBooking(meeting, [], "2026-12-14", 9, 60, 2, now).reason ?? "", /open 10:00–19:00/, "before opening on another day");
  assert.match(checkBooking(meeting, [], "2026-12-12", 18, 120, 2, now).reason ?? "", /open 10:00–19:00/, "running past closing");
  assert.match(checkBooking(space("sp-reading-room"), [], "2026-12-12", 11, 60, 2, now).reason ?? "", /cannot be booked/);
  assert.match(checkBooking(classroom, [], "2026-12-12", 11, 60, 0, now).reason ?? "", /how many people/);
  assert.match(checkBooking(classroom, [], "2026-12-20", 11, 60, 2, now).reason ?? "", /next 7 days/);
  assert.match(checkBooking(classroom, [], "2026-12-11", 11, 60, 2, now).reason ?? "", /next 7 days/);
  assert.equal(checkBooking(classroom, [], "2026-12-19", 11, 60, 2, now).ok, true, "the seventh day is still allowed");
});

test("an earlier booking leaves fewer seats for the next one", () => {
  const classroom = space("sp-classroom");
  const tomorrow = "2026-12-13";
  const existing = [booking({ id: "b2", spaceId: classroom.id, date: tomorrow, start: 14, durationMin: 60, partySize: 20 })];
  assert.equal(checkBooking(classroom, existing, tomorrow, 14, 60, 8, ist("10:00:00")).ok, true);
  assert.match(checkBooking(classroom, existing, tomorrow, 14, 60, 9, ist("10:00:00")).reason ?? "", /Only 8 of 40 seats/);
});

test("references and the seven-day list have the expected shape", () => {
  for (let i = 0; i < 20; i += 1) assert.match(bookingReference(), /^SP-[A-HJ-NP-Z2-9]{4}$/, "no letters that look alike");
  const days = nextSevenDays("2026-12-12");
  assert.equal(days.length, 7);
  assert.equal(days[0], "2026-12-12");
  assert.equal(days[6], addDays("2026-12-12", 6));
});
