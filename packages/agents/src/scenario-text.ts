import type { DailyWeather, Force, Scenario } from "@hsa/schema";

/**
 * Describes a scenario to a model in words. Shorter than JSON, and says what a field name leaves
 * open, such as whose side "forces" are. `area` is left out: a model cannot read coordinates.
 */
export function describeScenario(scenario: Scenario): string {
  const { timeframe, terrain, forces, enemy, weather, objective } = scenario;
  return [
    `Time: ${days(timeframe.durationDays)} from ${timeframe.start}`,
    `Terrain: ${terrain.type}${terrain.riverCrossing ? "; the attacker has to cross a river" : ""}`,
    `User's forces: ${describeForce(forces)}`,
    `Enemy forces: ${describeForce(enemy)}`,
    `Weather: ${describeWeather(weather)}`,
    `Mission of the user's forces: ${objective.mission}`,
    `Objective in the user's words: ${objective.description}`,
  ].join("\n");
}

function describeForce({ personnel, tanks, artillery, aircraft, training }: Force): string {
  const numbers = [
    `${count(personnel)} soldiers`,
    `${count(tanks)} tanks`,
    `${count(artillery)} artillery pieces`,
    `${count(aircraft)} aircraft`,
  ];
  return `${numbers.join(", ")}; training: ${training}`;
}

/** Days in a row with the same weather share a line: a scenario can last a year. */
function describeWeather(weather: DailyWeather[]): string {
  if (weather.length === 0) {
    return "not specified";
  }
  const spells: { text: string; first: number; last: number }[] = [];
  for (const [i, { condition, temperature, ground }] of weather.entries()) {
    const text = `${condition}, ${temperature}, ground: ${ground}`;
    const spell = spells.at(-1);
    if (spell?.text === text) {
      spell.last = i + 1;
    } else {
      spells.push({ text, first: i + 1, last: i + 1 });
    }
  }
  if (spells.length === 1) {
    return `${spells[0]?.text}`;
  }
  return spells
    .map(({ text, first, last }) =>
      first === last ? `day ${first}: ${text}` : `days ${first} to ${last}: ${text}`,
    )
    .join("; ");
}

const count = (n: number) => n.toLocaleString("en-US");
const days = (n: number) => (n === 1 ? "1 day" : `${n} days`);
