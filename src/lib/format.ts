/** Formatting helpers. Every date is shown in India time so the app reads the same everywhere. */

const INDIA_TZ = "Asia/Kolkata";

const DAY_MS = 24 * 60 * 60 * 1000;

export function nowIso(): string {
  return new Date().toISOString();
}

function indiaParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: INDIA_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return { year: get("year"), month: get("month"), day: get("day"), hour: Number(get("hour")) };
}

/** Today's date in India, as YYYY-MM-DD. */
export function todayInIndia(date = new Date()): string {
  const p = indiaParts(date);
  return `${p.year}-${p.month}-${p.day}`;
}

/** The current whole hour in India time, 0–23. */
export function hourInIndia(date = new Date()): number {
  return indiaParts(date).hour;
}

/** Whole hours in India time from a timestamp, as a decimal (15.5 = 3:30 pm). */
export function hourFractionInIndia(date = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: INDIA_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return get("hour") + get("minute") / 60;
}

/** Day of week in India time, 0 = Sunday. */
export function weekdayInIndia(date = new Date()): number {
  const value = new Intl.DateTimeFormat("en-US", { timeZone: INDIA_TZ, weekday: "short" })
    .format(date)
    .toLowerCase();
  return ["sun", "mon", "tue", "wed", "thu", "fri", "sat"].indexOf(value.slice(0, 3));
}

/** N days away from an ISO date, as YYYY-MM-DD. */
export function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.slice(0, 10).split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d) + days * DAY_MS);
  return date.toISOString().slice(0, 10);
}

/** Calendar days from `from` up to `to` (positive when `to` is later). */
export function dayDiff(from: string, to: string): number {
  const utc = (s: string) => Date.parse(`${s.slice(0, 10)}T00:00:00Z`);
  return Math.round((utc(to) - utc(from)) / DAY_MS);
}

/** "today", "tomorrow", "yesterday", "in 3 days" or "3 days ago". */
export function relativeDay(isoDate: string, today = todayInIndia()): string {
  const n = dayDiff(today, isoDate);
  if (n === 0) return "today";
  if (n === 1) return "tomorrow";
  if (n === -1) return "yesterday";
  return n > 0 ? `in ${n} days` : `${Math.abs(n)} days ago`;
}

/** "Sat 12 Dec" */
export function fmtDate(isoDate: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: INDIA_TZ,
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(new Date(`${isoDate.slice(0, 10)}T12:00:00Z`));
}

/** "12 Dec 2026, 4:00 pm" */
export function fmtDateTime(iso: string): string {
  const date = new Date(iso);
  const day = new Intl.DateTimeFormat("en-IN", {
    timeZone: INDIA_TZ,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
  return `${day}, ${fmtClock(date)}`;
}

/** "4:00 pm" */
export function fmtClock(date: Date | number): string {
  const d = typeof date === "number" ? new Date(date) : date;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: INDIA_TZ,
    hour: "numeric",
    minute: "2-digit",
    hourCycle: "h12",
  }).format(d);
}

/** "16:00" from a whole hour. */
export function fmtHour(hour: number): string {
  return `${String(hour).padStart(2, "0")}:00`;
}

const timeOfDay = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", hour: "numeric", minute: "2-digit", hourCycle: "h12" });

/** "4:00 pm" for a time of day given in hours. Read on a UTC clock, so no date or zone offset is involved. */
function clockOf(hours: number): string {
  return timeOfDay.format(new Date(Date.UTC(2000, 0, 1) + hours * 3_600_000));
}

/** "4:00 pm – 5:30 pm" from a start hour and a duration, as times of day in India. */
export function fmtWindow(start: number, durationMin: number): string {
  return `${clockOf(start)} – ${clockOf(start + durationMin / 60)}`;
}

const inrWhole = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const inrExact = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Rupees with Indian digit grouping: ₹1,23,450, or ₹121.50 for amounts with paise. */
export function fmtINR(value: number, opts: { alwaysPaise?: boolean } = {}): string {
  if (!Number.isFinite(value)) return "—";
  const needsPaise = opts.alwaysPaise || Math.abs(value % 1) > 0.004;
  return `₹${(needsPaise ? inrExact : inrWhole).format(value)}`;
}

/** ₹46 / kg */
export function fmtRate(value: number, unit: string): string {
  return `${fmtINR(value, { alwaysPaise: true })} / ${unit}`;
}

/** "12.5 kg" */
export function fmtQty(value: number, unit: string): string {
  const number = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(value);
  return `${number} ${unit}`;
}

/** "64%" from a 0–1 ratio, clamped. */
export function fmtPercent(ratio: number): string {
  return `${Math.round(Math.min(1, Math.max(0, ratio)) * 100)}%`;
}

let counter = 0;

/** Ids only need to be unique on one device. */
export function uid(prefix: string): string {
  counter = (counter + 1) % 1_000_000;
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/** Capitalised first letter, used for first names people type in. */
export function tidiedName(value: string): string {
  const cleaned = value.trim().replace(/\s+/g, " ").slice(0, 24);
  return cleaned ? cleaned[0].toUpperCase() + cleaned.slice(1) : "";
}

/** Initials for an avatar disc. Never an emoji. */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

/** Straight-line distance between two points on the 0–100 map. */
export function mapDistance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Plural-aware count label: "1 bench" / "3 benches". */
export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}
