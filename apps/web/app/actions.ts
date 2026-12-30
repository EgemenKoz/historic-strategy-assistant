"use server";

import { type Scenario, ScenarioSchema } from "@hsa/schema";

export type SubmitResult = { ok: true; scenario: Scenario } | { ok: false };

/**
 * Receives a scenario from the form. A server action is a public HTTP endpoint that anyone can
 * call with any data, so the input is `unknown` and is parsed again here: the check in the browser
 * only helps the user.
 */
export async function submitScenario(input: unknown): Promise<SubmitResult> {
  const result = ScenarioSchema.safeParse(input);
  return result.success ? { ok: true, scenario: result.data } : { ok: false };
}
