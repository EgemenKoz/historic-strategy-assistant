import { z } from "zod";

/** First and last day of the Second World War: every scenario must fall inside this range. */
export const WWII_START = "1939-09-01";
export const WWII_END = "1945-09-02";

const MAX_DURATION_DAYS = 365;

/**
 * Adds whole days to an ISO date (YYYY-MM-DD). Works in UTC so the local time zone cannot shift
 * the result.
 */
export function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/**
 * When the scenario happens: a start day plus a length in days.
 * Shifting the scenario (e.g. one month later) changes only `start`; the window length is kept.
 */
export const TimeframeSchema = z
  .object({
    start: z.iso
      .date()
      .refine((day) => day >= WWII_START && day <= WWII_END, {
        message: `The first day must be between ${WWII_START} and ${WWII_END}`,
        // Skip the range check when the format check already failed: comparing a malformed
        // string is meaningless.
        when: (payload) => payload.issues.length === 0,
      })
      .describe("First day of the scenario window, YYYY-MM-DD"),
    durationDays: z
      .int()
      .min(1)
      .max(MAX_DURATION_DAYS)
      .default(1)
      .describe("Length of the window in days; 1 means a single day"),
  })
  .refine((timeframe) => addDays(timeframe.start, timeframe.durationDays - 1) <= WWII_END, {
    message: `The scenario must end by ${WWII_END}`,
    path: ["durationDays"],
    // Zod still runs object-level checks after a field fails a format or refine check.
    // Only compare the fields once each one is valid on its own.
    when: (payload) => payload.issues.length === 0,
  });

export type Timeframe = z.infer<typeof TimeframeSchema>;
