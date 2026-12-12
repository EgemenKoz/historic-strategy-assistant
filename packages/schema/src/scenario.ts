import { z } from "zod";
import { AreaSchema } from "./area.ts";
import { ForceSchema } from "./force.ts";
import { ObjectiveSchema } from "./objective.ts";
import { TerrainSchema } from "./terrain.ts";
import { TimeframeSchema } from "./timeframe.ts";
import { DailyWeatherSchema } from "./weather.ts";

/**
 * Bump when the scenario shape changes. New fields are added with `.default()` (or as optional
 * when no default makes sense) so that scenarios saved under an older version still parse.
 * `version` records which schema version a scenario was saved under; newer versions are rejected.
 */
export const SCENARIO_SCHEMA_VERSION = 1;

/**
 * The single source of truth for scenario parameters: the form, LLM output and tool inputs
 * derive from it.
 */
export const ScenarioSchema = z
  .object({
    version: z.int().min(1).max(SCENARIO_SCHEMA_VERSION).default(SCENARIO_SCHEMA_VERSION),
    timeframe: TimeframeSchema,
    area: AreaSchema.optional(),
    terrain: TerrainSchema,
    forces: ForceSchema.describe("The user's own forces"),
    enemy: ForceSchema.describe("The opposing forces"),
    objective: ObjectiveSchema,
    weather: z
      .array(DailyWeatherSchema)
      .default([])
      .describe(
        "One entry per day of the window: weather[i] is timeframe.start + i days. Empty means not specified",
      ),
  })
  .refine(
    (scenario) =>
      scenario.weather.length === 0 || scenario.weather.length === scenario.timeframe.durationDays,
    {
      message: "weather must be empty or have exactly one entry per day of the timeframe",
      path: ["weather"],
      // Cross-field check: only run it once every field is valid on its own (see TimeframeSchema).
      when: (payload) => payload.issues.length === 0,
    },
  );

/** What a user or the LLM may send: fields with defaults can be left out. */
export type ScenarioInput = z.input<typeof ScenarioSchema>;

/** A validated scenario: every default has been filled in. */
export type Scenario = z.infer<typeof ScenarioSchema>;
