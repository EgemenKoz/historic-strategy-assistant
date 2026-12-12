import { z } from "zod";

export const TrainingSchema = z.enum(["green", "regular", "veteran"]);

/** One side's strength. Used for both the user's forces and the enemy. */
export const ForceSchema = z.object({
  personnel: z.int().positive().describe("Number of soldiers"),
  tanks: z.int().nonnegative().default(0),
  artillery: z.int().nonnegative().default(0).describe("Artillery pieces"),
  aircraft: z.int().nonnegative().default(0).describe("Aircraft supporting this side"),
  training: TrainingSchema.default("regular"),
});

export type Training = z.infer<typeof TrainingSchema>;
export type Force = z.infer<typeof ForceSchema>;
