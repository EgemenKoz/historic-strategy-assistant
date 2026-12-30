import { describe, expect, it } from "vitest";
import { submitScenario } from "./actions.ts";

const INPUT = {
  timeframe: { start: "1943-07-05" },
  terrain: { type: "open" },
  forces: { personnel: 20_000 },
  enemy: { personnel: 12_000 },
  objective: { mission: "attack", description: "Take the ridge" },
};

describe("submitScenario", () => {
  it("returns the parsed scenario with the defaults filled in", async () => {
    const result = await submitScenario({ ...INPUT, unknownField: "dropped" });

    expect(result).toMatchObject({
      ok: true,
      scenario: { version: 1, timeframe: { durationDays: 1 }, forces: { tanks: 0 }, weather: [] },
    });
    expect(result).not.toHaveProperty("scenario.unknownField");
  });

  it.each([
    ["nothing", undefined],
    ["text", "attack"],
    ["a value outside the enum", { ...INPUT, terrain: { type: "moon" } }],
    ["a date outside the war", { ...INPUT, timeframe: { start: "1950-01-01" } }],
  ])("rejects %s sent past the form", async (_name, input) => {
    expect(await submitScenario(input)).toEqual({ ok: false });
  });
});
