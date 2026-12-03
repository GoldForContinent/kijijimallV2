/* Retention rules for pharmacy consultations. These are deliberately small,
   dependency-free constants so both the app sweep and the ops script agree. */

/** Prescription photos and free-text symptoms are health data; drop them fast. */
export const PRESCRIPTION_IMAGE_RETENTION_DAYS = 30;

/** Keep the remaining consultation record for a year for order/audit history. */
export const CONSULTATION_RETENTION_DAYS = 365;

/** Run the sweep on a small share of pharmacy requests, like auth_events. */
export const CONSULTATION_SWEEP_CHANCE = 0.02;
