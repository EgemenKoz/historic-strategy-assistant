import type { Mission, TerrainType, Training } from "@hsa/schema";

/*
 * What the user reads for each schema value. `Record` needs every value of the enum, so a value
 * added to the schema fails the typecheck until it has a label here.
 */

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

export const TRAINING_LABELS: Record<Training, string> = {
  green: "Green, little training",
  regular: "Regular",
  veteran: "Veteran",
};
