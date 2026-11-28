/* Conservative shared limits for app-generated verification emails.

   These are deliberately below the Resend free-plan ceiling so a bad actor
   cannot exhaust the daily allowance with signup/resend spam. Raise them only
   when the sending plan and abuse monitoring support it. */
export const EMAIL_WINDOW_MS = 60 * 60 * 1000;
export const EMAIL_DAY_MS = 24 * EMAIL_WINDOW_MS;

export const MAX_EMAILS_PER_HOUR = 30;
export const MAX_EMAILS_PER_DAY = 80;
export const MAX_RESENDS_PER_IP = 5;

/** Epoch-aligned one-hour bucket, so all serverless instances share a key. */
export function emailWindowIdentifier(now: number = Date.now()): string {
  return `email:send:hour:${Math.floor(now / EMAIL_WINDOW_MS)}`;
}

/** Epoch-aligned 24-hour bucket used as a hard daily send budget. */
export function emailDayIdentifier(now: number = Date.now()): string {
  return `email:send:day:${Math.floor(now / EMAIL_DAY_MS)}`;
}
