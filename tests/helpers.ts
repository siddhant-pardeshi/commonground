/** Fixtures shared by the tests. */

/** A fixed moment: 16:00 in India on Saturday 12 December 2026. */
export const NOW = "2026-12-12T10:30:00.000Z";
export const TODAY = "2026-12-12";

/** A fixture lookup that fails loudly instead of hiding a missing record. */
export function must<T>(value: T | null | undefined, label = "value"): T {
  if (value === null || value === undefined) throw new Error(`Missing fixture: ${label}`);
  return value;
}

/** A clock time on the fixture day, in India time. */
export function ist(clock: string): Date {
  return new Date(`2026-12-12T${clock}+05:30`);
}
