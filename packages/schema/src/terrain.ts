import { z } from "zod";

export const TerrainTypeSchema = z.enum([
  "open",
  "rolling",
  "rugged",
  "mountain",
  "forest",
  "urban",
  "marsh",
  "desert",
]);

export const TerrainSchema = z.object({
  type: TerrainTypeSchema.describe("Dominant terrain in the area of operations"),
  riverCrossing: z.boolean().default(false).describe("Whether the attacker has to cross a river"),
});

export type TerrainType = z.infer<typeof TerrainTypeSchema>;
export type Terrain = z.infer<typeof TerrainSchema>;
