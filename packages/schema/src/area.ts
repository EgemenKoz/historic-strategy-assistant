import { z } from "zod";

const LongitudeSchema = z.number().min(-180).max(180);
const LatitudeSchema = z.number().min(-90).max(90);

/** A GeoJSON position. GeoJSON puts longitude first: [longitude, latitude]. */
const PositionSchema = z.tuple([LongitudeSchema, LatitudeSchema]);

/** A closed ring: at least 4 positions, and the last one repeats the first. */
const LinearRingSchema = z
  .array(PositionSchema)
  .min(4)
  .refine(
    (ring) => {
      const first = ring[0];
      const last = ring[ring.length - 1];
      return (
        first !== undefined && last !== undefined && first[0] === last[0] && first[1] === last[1]
      );
    },
    { message: "a ring must end with the same position it starts with" },
  );

/**
 * Where the scenario happens, as a GeoJSON Polygon: the first ring is the outline, any further
 * rings are holes. Weather lookups use the polygon's centroid.
 */
export const AreaSchema = z
  .object({
    type: z.literal("Polygon"),
    coordinates: z.array(LinearRingSchema).min(1),
  })
  .describe("Area of operations as a GeoJSON Polygon");

export type Area = z.infer<typeof AreaSchema>;
