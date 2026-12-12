import { z } from "zod";

export const WeatherSourceSchema = z.enum(["historical", "manual"]);
export const WeatherConditionSchema = z.enum(["clear", "overcast", "rain", "snow", "fog"]);
export const TemperatureSchema = z.enum(["hot", "temperate", "cold"]);
export const GroundSchema = z.enum(["dry", "wet", "mud", "frozen", "snow"]);

/** Weather for one day of the scenario window. */
export const DailyWeatherSchema = z.object({
  source: WeatherSourceSchema.default("manual").describe(
    "historical: derived from recorded data (ERA5, available from 1940); manual: entered or assumed by the user",
  ),
  condition: WeatherConditionSchema.default("clear"),
  temperature: TemperatureSchema.default("temperate"),
  ground: GroundSchema.default("dry").describe(
    "State of the ground, which drives mobility (e.g. mud)",
  ),
});

export type WeatherSource = z.infer<typeof WeatherSourceSchema>;
export type WeatherCondition = z.infer<typeof WeatherConditionSchema>;
export type Temperature = z.infer<typeof TemperatureSchema>;
export type Ground = z.infer<typeof GroundSchema>;
export type DailyWeather = z.infer<typeof DailyWeatherSchema>;
