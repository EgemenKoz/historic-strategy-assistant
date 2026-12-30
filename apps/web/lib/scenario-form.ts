import {
  type DailyWeather,
  DailyWeatherSchema,
  ForceSchema,
  type ScenarioInput,
  ScenarioSchema,
  TimeframeSchema,
} from "@hsa/schema";
import { z } from "zod";

/** The two sides, named as in `ScenarioSchema`. */
export type Side = "forces" | "enemy";

/** The numbers that make up a side's strength. */
export type StrengthField = "personnel" | "tanks" | "artillery" | "aircraft";

/**
 * What the form holds. It follows `ScenarioInput`, except that the user describes one weather for
 * the whole scenario instead of one per day.
 */
export type ScenarioFormValues = Pick<
  ScenarioInput,
  "timeframe" | "terrain" | "forces" | "enemy" | "objective"
> & {
  specifyWeather: boolean;
  weather: Omit<DailyWeather, "source">;
};

/** Repeats the form's weather for every day, which is how the schema stores it. */
export function toScenarioInput({
  specifyWeather,
  weather,
  ...scenario
}: ScenarioFormValues): ScenarioInput {
  // An invalid length is reported by ScenarioSchema; it must not be used to build the list.
  const duration = TimeframeSchema.shape.durationDays.safeParse(scenario.timeframe.durationDays);
  const days = specifyWeather && duration.success ? duration.data : 0;
  return { ...scenario, weather: Array.from({ length: days }, () => ({ ...weather })) };
}

/** Validates the form with `ScenarioSchema`: the rules themselves live only there. */
export const ScenarioFormSchema = z
  .custom<ScenarioFormValues>()
  .transform(toScenarioInput)
  .pipe(ScenarioSchema);

/**
 * Words Zod's built-in checks for someone filling in the form. Checks with their own message in
 * the schema keep it.
 */
export const describeIssue: z.core.$ZodErrorMap = (issue) => {
  switch (issue.code) {
    case "invalid_type":
      return issue.expected === "int" ? "Enter a whole number" : "Enter a number";
    case "invalid_format":
      return issue.format === "date" ? "Enter a date" : undefined;
    case "too_small":
      if (issue.origin === "string") return "Fill in this field";
      return `Enter ${issue.inclusive ? issue.minimum : Number(issue.minimum) + 1} or more`;
    case "too_big":
      if (issue.origin === "string") return `Use ${issue.maximum} characters or fewer`;
      return `Enter ${issue.maximum} or less`;
    default:
      return undefined;
  }
};

const { source: _source, ...defaultWeather } = DailyWeatherSchema.parse({});
const defaultForce = ForceSchema.omit({ personnel: true }).parse({});

/** The form's first state. `personnel` is missing on purpose: the user has to enter it. */
export const DEFAULT_VALUES = {
  timeframe: { start: "", durationDays: 1 },
  terrain: { type: "open", riverCrossing: false },
  forces: defaultForce,
  enemy: defaultForce,
  objective: { mission: "attack", description: "" },
  specifyWeather: false,
  weather: defaultWeather,
} as const;
