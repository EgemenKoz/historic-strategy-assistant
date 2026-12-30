import type {
  Ground,
  Mission,
  Temperature,
  TerrainType,
  Training,
  WeatherCondition,
} from "@hsa/schema";
import type { Side, StrengthField } from "@/lib/scenario-form";

/*
 * What the user reads for each schema value. `Record` needs every value of the enum, so a value
 * added to the schema fails the typecheck until it has a label here.
 */

export const SIDE_LABELS: Record<Side, string> = {
  forces: "Your forces",
  enemy: "Enemy",
};

export const STRENGTH_LABELS: Record<StrengthField, string> = {
  personnel: "Soldiers",
  tanks: "Tanks",
  artillery: "Artillery pieces",
  aircraft: "Aircraft",
};

export const TRAINING_LABELS: Record<Training, string> = {
  green: "Green, little training",
  regular: "Regular",
  veteran: "Veteran",
};

export const MISSION_LABELS: Record<Mission, string> = {
  attack: "Attack",
  defend: "Defend",
  delay: "Delay the enemy",
  withdraw: "Withdraw",
};

export const TERRAIN_LABELS: Record<TerrainType, string> = {
  open: "Open ground",
  rolling: "Rolling hills",
  rugged: "Rugged hills",
  mountain: "Mountains",
  forest: "Forest",
  urban: "Town or city",
  marsh: "Marsh",
  desert: "Desert",
};

export const CONDITION_LABELS: Record<WeatherCondition, string> = {
  clear: "Clear",
  overcast: "Overcast",
  rain: "Rain",
  snow: "Snowfall",
  fog: "Fog",
};

export const TEMPERATURE_LABELS: Record<Temperature, string> = {
  hot: "Hot",
  temperate: "Mild",
  cold: "Cold",
};

export const GROUND_LABELS: Record<Ground, string> = {
  dry: "Dry",
  wet: "Wet",
  mud: "Mud",
  frozen: "Frozen",
  snow: "Snow-covered",
};
