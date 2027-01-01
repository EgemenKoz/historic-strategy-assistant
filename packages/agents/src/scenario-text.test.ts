import { ScenarioSchema } from "@hsa/schema";
import { describe, expect, it } from "vitest";
import { describeScenario } from "./scenario-text.ts";

const INPUT = {
  timeframe: { start: "1941-01-10", durationDays: 3 },
  terrain: { type: "forest" },
  forces: { personnel: 11_000, artillery: 30, training: "veteran" },
  enemy: { personnel: 40_000, tanks: 90 },
  objective: { mission: "defend", description: "Stop the column on the road" },
};

const describeInput = (changes: object = {}) =>
  describeScenario(ScenarioSchema.parse({ ...INPUT, ...changes }));

describe("describeScenario", () => {
  it("describes every field the user filled in", () => {
    expect(describeInput()).toBe(
      [
        "Time: 3 days from 1941-01-10",
        "Terrain: forest",
        "User's forces: 11,000 soldiers, 0 tanks, 30 artillery pieces, 0 aircraft; training: veteran",
        "Enemy forces: 40,000 soldiers, 90 tanks, 0 artillery pieces, 0 aircraft; training: regular",
        "Weather: not specified",
        "Mission of the user's forces: defend",
        "Objective in the user's words: Stop the column on the road",
      ].join("\n"),
    );
  });

  it("says who has to cross the river", () => {
    expect(describeInput({ terrain: { type: "open", riverCrossing: true } })).toContain(
      "Terrain: open; the attacker has to cross a river",
    );
  });

  it("names the weather once if it stays the same", () => {
    const snow = { condition: "snow", temperature: "cold", ground: "frozen" };
    expect(describeInput({ weather: [snow, snow, snow] })).toContain(
      "Weather: snow, cold, ground: frozen\n",
    );
  });

  it("joins the days on which the weather is the same", () => {
    const rain = { condition: "rain", ground: "mud" };
    expect(describeInput({ weather: [{}, {}, rain] })).toContain(
      "Weather: days 1 to 2: clear, temperate, ground: dry; day 3: rain, temperate, ground: mud\n",
    );
  });
});
