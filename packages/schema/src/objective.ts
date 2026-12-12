import { z } from "zod";

export const MissionSchema = z.enum(["attack", "defend", "delay", "withdraw"]);

export const ObjectiveSchema = z.object({
  mission: MissionSchema.describe("What the user's forces are trying to do"),
  description: z.string().trim().min(1).max(500).describe("The objective in the user's own words"),
});

export type Mission = z.infer<typeof MissionSchema>;
export type Objective = z.infer<typeof ObjectiveSchema>;
