import { describe, expect, it } from "vitest";
import {
  DEFAULT_VALUES,
  describeIssue,
  ScenarioFormSchema,
  type ScenarioFormValues,
} from "./scenario-form.ts";

const VALID: ScenarioFormValues = {
  ...DEFAULT_VALUES,
  timeframe: { start: "1943-07-05", durationDays: 3 },
  forces: { ...DEFAULT_VALUES.forces, personnel: 20_000 },
  enemy: { ...DEFAULT_VALUES.enemy, personnel: 12_000 },
  objective: { mission: "attack", description: "Take the ridge" },
};

/** Parses like the form does and returns the messages by field. */
function errorsOf(values: ScenarioFormValues): Record<string, string> {
  const result = ScenarioFormSchema.safeParse(values, { error: describeIssue });
  const issues = result.error?.issues ?? [];
  return Object.fromEntries(issues.map((issue) => [issue.path.join("."), issue.message]));
}

describe("ScenarioFormSchema", () => {
  it("leaves the weather empty when the user does not specify it", () => {
    expect(ScenarioFormSchema.parse(VALID).weather).toEqual([]);
  });

  it("repeats the weather for every day of the scenario", () => {
    const weather = { condition: "snow", temperature: "cold", ground: "frozen" } as const;
    const scenario = ScenarioFormSchema.parse({ ...VALID, specifyWeather: true, weather });

    expect(scenario.weather).toHaveLength(3);
    for (const day of scenario.weather) {
      expect(day).toEqual({ source: "manual", ...weather });
    }
  });

  it.each([Number.NaN, -1, 1.5, 1e9])("reports a length of %s days on its own field", (days) => {
    const errors = errorsOf({
      ...VALID,
      specifyWeather: true,
      timeframe: { start: "1943-07-05", durationDays: days },
    });
    expect(Object.keys(errors)).toEqual(["timeframe.durationDays"]);
  });
});

describe("describeIssue", () => {
  it("tells the user what to enter in an untouched form", () => {
    // An empty number input reads as NaN.
    const empty = { ...DEFAULT_VALUES.forces, personnel: Number.NaN };
    expect(errorsOf({ ...DEFAULT_VALUES, forces: empty, enemy: empty })).toEqual({
      "timeframe.start": "Enter a date",
      "forces.personnel": "Enter a number",
      "enemy.personnel": "Enter a number",
      "objective.description": "Fill in this field",
    });
  });

  it("names the limit that was crossed", () => {
    const errors = errorsOf({
      ...VALID,
      timeframe: { start: "1943-07-05", durationDays: 400 },
      forces: { ...VALID.forces, personnel: 0, tanks: -1, aircraft: 1.5 },
      objective: { mission: "attack", description: "x".repeat(501) },
    });
    expect(errors).toEqual({
      "timeframe.durationDays": "Enter 365 or less",
      "forces.personnel": "Enter 1 or more",
      "forces.tanks": "Enter 0 or more",
      "forces.aircraft": "Enter a whole number",
      "objective.description": "Use 500 characters or fewer",
    });
  });

  it("keeps the messages written in the schema", () => {
    expect(errorsOf({ ...VALID, timeframe: { start: "1950-01-01", durationDays: 1 } })).toEqual({
      "timeframe.start": "The first day must be between 1939-09-01 and 1945-09-02",
    });
    expect(errorsOf({ ...VALID, timeframe: { start: "1945-09-01", durationDays: 5 } })).toEqual({
      "timeframe.durationDays": "The scenario must end by 1945-09-02",
    });
  });
});
