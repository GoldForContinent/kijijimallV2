/* ==========================================================================
   Shared identity rules.

   Kept free of node/server-only imports so the signup wizard and the profile
   editor can validate before a round-trip while the API enforces exactly the
   same rules. A person signs in with either their email or their phone number.
   ========================================================================== */

export const MIN_AGE = 18;

export const SEX_VALUES = ["female", "male", "other", "prefer_not_to_say"] as const;
export type Sex = (typeof SEX_VALUES)[number];

export const SEX_OPTIONS: { value: Sex; label: string }[] = [
  { value: "female", label: "Female" },
  { value: "male", label: "Male" },
  { value: "other", label: "Other" },
  { value: "prefer_not_to_say", label: "Prefer not to say" },
];

export function isSex(value: unknown): value is Sex {
  return typeof value === "string" && (SEX_VALUES as readonly string[]).includes(value);
}

export function sexLabel(value: string | null | undefined): string {
  return SEX_OPTIONS.find((option) => option.value === value)?.label ?? "Not set";
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normaliseEmail(input: string): string {
  return input.trim().toLowerCase();
}

export function isValidEmail(input: string): boolean {
  return EMAIL_RE.test(normaliseEmail(input));
}

/** Parse a YYYY-MM-DD date and return age in whole years, or null if invalid. */
export function ageFromDob(input: string, today = new Date()): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input)) return null;
  const [year, month, day] = input.split("-").map(Number);

  const dob = new Date(Date.UTC(year, month - 1, day));
  if (
    dob.getUTCFullYear() !== year ||
    dob.getUTCMonth() !== month - 1 ||
    dob.getUTCDate() !== day
  ) {
    return null;
  }

  let age = today.getFullYear() - year;
  const currentMonth = today.getMonth() + 1;
  if (currentMonth < month || (currentMonth === month && today.getDate() < day)) age -= 1;
  return age;
}

export function isAdultDob(input: string): boolean {
  const age = ageFromDob(input);
  return age !== null && age >= MIN_AGE && age <= 120;
}

/** Latest date of birth that still makes someone 18 today. */
export function maxDobForAdult(today = new Date()): string {
  /* Built from local date parts: toISOString() shifts the day for anyone east
     of UTC (Kenya is UTC+3), which would hand out a date one day too early. */
  const d = new Date(today.getFullYear() - MIN_AGE, today.getMonth(), today.getDate());
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** YYYY-MM-DD -> DD/MM/YYYY for display. */
export function formatDob(input: string | null | undefined): string {
  if (!input) return "Not set";
  const [year, month, day] = input.split("-");
  if (!year || !month || !day) return input;
  return `${day}/${month}/${year}`;
}
