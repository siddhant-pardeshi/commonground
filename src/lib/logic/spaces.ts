/**
 * SpaceFinder.
 *
 * Nothing here talks to a booking system. "Live" availability is simulated
 * from each space's sample occupancy schedule plus bookings on this device,
 * and the interface has to say so wherever it is shown.
 */
import { addDays, dayDiff, fmtHour, hourFractionInIndia, hourInIndia, todayInIndia, weekdayInIndia } from "../format";
import type { Booking, Space } from "../types";

export type SpaceState = "free" | "filling" | "full" | "closed";

export const SPACE_STATE_LABELS: Record<SpaceState, string> = {
  free: "Free now",
  filling: "Filling up",
  full: "Nearly full",
  closed: "Closed",
};

export interface SpaceStatus {
  state: SpaceState;
  /** Seats taken right now. */
  busy: number;
  /** Seats free right now. */
  free: number;
  isOpen: boolean;
  /** Plain note about what is likely to change next, from the sample schedule. */
  outlook: string;
}

/** How much busier open park spaces get on a Saturday or Sunday. */
const WEEKEND_FACTOR: Partial<Record<Space["kind"], number>> = { pavilion: 1.2, cafe: 1.15 };

/** Seats a space's sample schedule says are taken at a given time. */
function scheduledBusy(space: Space, hour: number, date: Date): number {
  const level = space.occupancy[Math.floor(hour)] ?? 0;
  const factor = WEEKEND_FACTOR[space.kind] && [0, 6].includes(weekdayInIndia(date)) ? WEEKEND_FACTOR[space.kind] : 1;
  return Math.min(space.capacity, Math.round(space.capacity * level * (factor ?? 1)));
}

/** Seats reserved by bookings that overlap `hour` on `date`. */
export function seatsReserved(spaceId: string, bookings: Booking[], date: string, hour: number): number {
  return bookings
    .filter((b) => b.spaceId === spaceId && b.status !== "cancelled" && b.date === date)
    .filter((b) => hour >= b.start && hour < b.start + b.durationMin / 60)
    .reduce((sum, b) => sum + b.partySize, 0);
}

function outlookFor(space: Space, hour: number): string {
  if (hour + 0.5 >= space.closes) return `Closes at ${fmtHour(space.closes)}.`;
  const now = scheduledBusy(space, hour, new Date());
  const later = scheduledBusy(space, hour + 1, new Date());
  if (later - now <= -Math.max(2, space.capacity * 0.15)) return `Should ease off after ${fmtHour(hour + 1)}.`;
  if (later - now >= Math.max(2, space.capacity * 0.15)) return `Usually busier from ${fmtHour(hour + 1)}.`;
  return "Steady for the next hour.";
}

export function spaceStatus(space: Space, bookings: Booking[], now: Date = new Date()): SpaceStatus {
  const hour = hourFractionInIndia(now);
  const today = todayInIndia(now);
  const isOpen = space.opens <= hour && hour < space.closes;
  if (!isOpen) {
    return {
      state: "closed",
      busy: 0,
      free: 0,
      isOpen,
      outlook: hour < space.opens ? `Opens at ${fmtHour(space.opens)}.` : `Opens ${fmtHour(space.opens)} tomorrow.`,
    };
  }
  const busy = Math.min(space.capacity, scheduledBusy(space, hour, now) + seatsReserved(space.id, bookings, today, Math.floor(hour)));
  const free = space.capacity - busy;
  const state: SpaceState = free === 0 ? "full" : free / space.capacity >= 0.5 || free >= 6 ? "free" : "filling";
  return { state, busy, free, isOpen, outlook: outlookFor(space, hour) };
}

export interface BookingCheck {
  ok: boolean;
  /** Why the request cannot go ahead, in one sentence. */
  reason?: string;
  /** Seats that would be free across every hour the request covers. */
  freeAtTime: number;
}

/** Whether a booking request fits: open hours, a future start and enough free seats. */
export function checkBooking(
  space: Space,
  bookings: Booking[],
  date: string,
  start: number,
  durationMin: number,
  partySize: number,
  now: Date = new Date(),
): BookingCheck {
  const today = todayInIndia(now);
  const daysAway = dayDiff(today, date);
  if (daysAway < 0 || daysAway > 7) return { ok: false, reason: "Pick a date within the next 7 days.", freeAtTime: 0 };
  if (daysAway === 0 && start <= hourInIndia(now)) return { ok: false, reason: "That time has already passed. Pick a later start.", freeAtTime: 0 };
  const hours = Array.from({ length: Math.ceil(durationMin / 60) }, (_, i) => start + i);
  if (start < space.opens || start + durationMin / 60 > space.closes) {
    return { ok: false, reason: `This space is open ${fmtHour(space.opens)}–${fmtHour(space.closes)}.`, freeAtTime: 0 };
  }
  if (!Number.isInteger(partySize) || partySize < 1) return { ok: false, reason: "Say how many people need a seat.", freeAtTime: 0 };
  if (!space.bookable) return { ok: false, reason: "This space cannot be booked. It is first come, first served.", freeAtTime: 0 };

  let freeAtTime = Infinity;
  for (const hour of hours) {
    const scheduled = daysAway === 0 ? scheduledBusy(space, hour, now) : scheduledBusy(space, hour, new Date(`${date}T12:00:00Z`));
    const taken = scheduled + seatsReserved(space.id, bookings, date, hour);
    freeAtTime = Math.min(freeAtTime, space.capacity - taken);
  }
  if (freeAtTime < partySize) {
    return {
      ok: false,
      reason: freeAtTime <= 0 ? "No seats are free at that time." : `Only ${freeAtTime} of ${space.capacity} seats look free then.`,
      freeAtTime,
    };
  }
  return { ok: true, freeAtTime };
}

/** Booking reference printed on the confirmation, e.g. "SP-K3M2". */
export function bookingReference(): string {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const tail = Array.from({ length: 4 }, () => letters[Math.floor(Math.random() * letters.length)]).join("");
  return `SP-${tail}`;
}

/** The next seven days as ISO dates, starting today. */
export function nextSevenDays(today = todayInIndia()): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(today, i));
}
