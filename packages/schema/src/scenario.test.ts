import { describe, expect, it } from "vitest";
import { type ScenarioInput, ScenarioSchema } from "./scenario.ts";
import { addDays } from "./timeframe.ts";

/**
 * Smallest valid input: only fields without a default.
 * Figures are rounded and illustrative (Kursk, 1943).
 */
function minimalInput(): ScenarioInput {
  return {
    timeframe: { start: "1943-07-05" },
    terrain: { type: "rolling" },
    forces: { personnel: 1_900_000 },
    enemy: { personnel: 780_000 },
    objective: {
      mission: "defend",
      description: "Hold the salient against a pincer attack",
    },
  };
}

/** Paths of the issues a failed parse reports, e.g. ["timeframe.start"]. */
function issuePaths(input: unknown): string[] {
  const result = ScenarioSchema.safeParse(input);
  if (result.success) {
    throw new Error("expected the scenario to be rejected");
  }
  return result.error.issues.map((issue) => issue.path.join("."));
}

const square = {
  type: "Polygon" as const,
  coordinates: [
    [
      [36.0, 51.5],
      [37.0, 51.5],
      [37.0, 52.5],
      [36.0, 52.5],
      [36.0, 51.5],
    ] as [number, number][],
  ],
};

describe("ScenarioSchema: valid scenarios", () => {
  it("fills every default for a minimal scenario", () => {
    const scenario = ScenarioSchema.parse(minimalInput());

    expect(scenario.version).toBe(1);
    expect(scenario.timeframe.durationDays).toBe(1);
    expect(scenario.area).toBeUndefined();
    expect(scenario.terrain.riverCrossing).toBe(false);
    expect(scenario.forces).toEqual({
      personnel: 1_900_000,
      tanks: 0,
      artillery: 0,
      aircraft: 0,
      training: "regular",
    });
    expect(scenario.weather).toEqual([]);
  });

  it("accepts a full scenario with an area and one weather entry per day", () => {
    const scenario = ScenarioSchema.parse({
      ...minimalInput(),
      timeframe: { start: "1943-07-05", durationDays: 3 },
      area: square,
      weather: [
        {
          source: "historical",
          condition: "clear",
          temperature: "hot",
          ground: "dry",
        },
        {
          source: "historical",
          condition: "rain",
          temperature: "temperate",
          ground: "wet",
        },
        { condition: "overcast" },
      ],
    });

    expect(scenario.weather).toHaveLength(3);
    expect(scenario.weather[2]).toEqual({
      source: "manual",
      condition: "overcast",
      temperature: "temperate",
      ground: "dry",
    });
  });

  it("keeps the version a scenario was saved under", () => {
    expect(ScenarioSchema.parse({ ...minimalInput(), version: 1 }).version).toBe(1);
  });

  it("accepts a window that ends exactly on the last day of the war", () => {
    const input = {
      ...minimalInput(),
      timeframe: { start: "1945-08-30", durationDays: 4 },
    };
    expect(ScenarioSchema.safeParse(input).success).toBe(true);
  });
});

describe("ScenarioSchema: invalid scenarios", () => {
  it.each([
    ["before the war", "1939-08-31"],
    ["after the war", "1945-09-03"],
    ["not a calendar day", "1943-02-30"],
    ["not ISO format", "05/07/1943"],
  ])("rejects a start date %s", (_label, start) => {
    expect(issuePaths({ ...minimalInput(), timeframe: { start } })).toContain("timeframe.start");
  });

  it("reports only the invalid start, without running the window check on it", () => {
    const input = {
      ...minimalInput(),
      timeframe: { start: "05/07/1943", durationDays: 3 },
    };
    expect(issuePaths(input)).toEqual(["timeframe.start"]);
  });

  it("rejects a window that runs past the end of the war", () => {
    const input = {
      ...minimalInput(),
      timeframe: { start: "1945-08-30", durationDays: 5 },
    };
    expect(issuePaths(input)).toContain("timeframe.durationDays");
  });

  it("rejects weather that does not match the number of days", () => {
    const input = {
      ...minimalInput(),
      timeframe: { start: "1943-07-05", durationDays: 2 },
      weather: [{}],
    };
    expect(issuePaths(input)).toContain("weather");
  });

  it("rejects an area whose ring is not closed", () => {
    const open = {
      type: "Polygon",
      coordinates: [square.coordinates[0]?.slice(0, 4)],
    };
    expect(issuePaths({ ...minimalInput(), area: open })).toContain("area.coordinates.0");
  });

  it("rejects a position with latitude and longitude swapped out of range", () => {
    const swapped = {
      type: "Polygon",
      coordinates: [
        [
          [51.5, 200],
          [51.5, 37],
          [52.5, 37],
          [51.5, 200],
        ],
      ],
    };
    expect(issuePaths({ ...minimalInput(), area: swapped })).toContain("area.coordinates.0.0.1");
  });

  it.each([
    ["zero", 0],
    ["a fraction", 1.5],
    ["negative", -10],
  ])("rejects personnel that is %s", (_label, personnel) => {
    expect(issuePaths({ ...minimalInput(), forces: { personnel } })).toContain("forces.personnel");
  });

  it("rejects an unknown terrain type", () => {
    expect(issuePaths({ ...minimalInput(), terrain: { type: "jungle" } })).toContain(
      "terrain.type",
    );
  });

  it("rejects an objective description that is only whitespace", () => {
    const input = {
      ...minimalInput(),
      objective: { mission: "attack", description: "   " },
    };
    expect(issuePaths(input)).toContain("objective.description");
  });

  it.each([
    ["newer than the current one", 2],
    ["zero", 0],
  ])("rejects a schema version that is %s", (_label, version) => {
    expect(issuePaths({ ...minimalInput(), version })).toContain("version");
  });

  it("rejects a scenario without the required fields", () => {
    expect(issuePaths({})).toEqual(
      expect.arrayContaining(["timeframe", "terrain", "forces", "enemy", "objective"]),
    );
  });
});

describe("addDays", () => {
  it.each([
    ["1943-07-05", 0, "1943-07-05"],
    ["1944-02-28", 1, "1944-02-29"],
    ["1944-12-31", 1, "1945-01-01"],
    ["1941-10-02", 30, "1941-11-01"],
  ])("%s + %i days = %s", (start, days, expected) => {
    expect(addDays(start, days)).toBe(expected);
  });
});
