import {
  GroundSchema,
  MissionSchema,
  TemperatureSchema,
  TerrainTypeSchema,
  WeatherConditionSchema,
  WWII_END,
  WWII_START,
} from "@hsa/schema";
import { useFormContext, useWatch } from "react-hook-form";
import { CheckboxField, FormField, NumberField } from "@/components/form-field";
import { LabelledSelect } from "@/components/labelled-select";
import { FieldGroup, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  CONDITION_LABELS,
  GROUND_LABELS,
  MISSION_LABELS,
  TEMPERATURE_LABELS,
  TERRAIN_LABELS,
} from "@/lib/labels";
import type { ScenarioFormValues } from "@/lib/scenario-form";

/** One weather for the whole scenario; left out unless the user asks for it. */
function WeatherFields() {
  const { register } = useFormContext<ScenarioFormValues>();
  const specifyWeather = useWatch<ScenarioFormValues, "specifyWeather">({ name: "specifyWeather" });

  return (
    <>
      <CheckboxField name="specifyWeather" label="Set the weather, the same for every day" />
      {specifyWeather && (
        <div className="grid gap-5 sm:grid-cols-3">
          <FormField name="weather.condition" label="Sky">
            {(attributes) => (
              <LabelledSelect
                options={WeatherConditionSchema.options}
                labels={CONDITION_LABELS}
                className="w-full"
                {...attributes}
                {...register("weather.condition")}
              />
            )}
          </FormField>
          <FormField name="weather.temperature" label="Temperature">
            {(attributes) => (
              <LabelledSelect
                options={TemperatureSchema.options}
                labels={TEMPERATURE_LABELS}
                className="w-full"
                {...attributes}
                {...register("weather.temperature")}
              />
            )}
          </FormField>
          <FormField name="weather.ground" label="Ground">
            {(attributes) => (
              <LabelledSelect
                options={GroundSchema.options}
                labels={GROUND_LABELS}
                className="w-full"
                {...attributes}
                {...register("weather.ground")}
              />
            )}
          </FormField>
        </div>
      )}
    </>
  );
}

/** What both sides share: the mission, the time, the ground and the weather. */
export function OperationFields() {
  const { register } = useFormContext<ScenarioFormValues>();

  return (
    <FieldSet className="border-t-8 border-t-primary bg-card p-6">
      <FieldLegend className="float-left mb-0 font-semibold data-[variant=legend]:text-lg">
        Operation
      </FieldLegend>
      <FieldGroup className="clear-both">
        <FormField name="objective.mission" label="Your mission">
          {(attributes) => (
            <LabelledSelect
              options={MissionSchema.options}
              labels={MISSION_LABELS}
              className="w-full"
              {...attributes}
              {...register("objective.mission")}
            />
          )}
        </FormField>
        <FormField name="objective.description" label="Objective">
          {(attributes) => (
            <Textarea
              placeholder="Take the bridge before enemy reserves arrive"
              {...attributes}
              {...register("objective.description")}
            />
          )}
        </FormField>
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField name="timeframe.start" label="First day">
            {(attributes) => (
              <Input
                type="date"
                min={WWII_START}
                max={WWII_END}
                {...attributes}
                {...register("timeframe.start")}
              />
            )}
          </FormField>
          <NumberField name="timeframe.durationDays" label="Length in days" />
        </div>
        <FormField name="terrain.type" label="Terrain">
          {(attributes) => (
            <LabelledSelect
              options={TerrainTypeSchema.options}
              labels={TERRAIN_LABELS}
              className="w-full"
              {...attributes}
              {...register("terrain.type")}
            />
          )}
        </FormField>
        <CheckboxField name="terrain.riverCrossing" label="The attacker has to cross a river" />
        <WeatherFields />
      </FieldGroup>
    </FieldSet>
  );
}
