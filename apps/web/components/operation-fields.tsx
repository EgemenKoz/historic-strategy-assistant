import { MissionSchema, TerrainTypeSchema, WWII_END, WWII_START } from "@hsa/schema";
import { LabelledSelect } from "@/components/labelled-select";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { MISSION_LABELS, TERRAIN_LABELS } from "@/lib/labels";

/** What both sides share: the mission, the time and the ground. */
export function OperationFields() {
  return (
    <FieldSet className="border-t-8 border-t-primary bg-card p-6">
      <FieldLegend className="float-left mb-0 font-semibold data-[variant=legend]:text-lg">
        Operation
      </FieldLegend>
      <FieldGroup className="clear-both">
        <Field>
          <FieldLabel htmlFor="mission">Your mission</FieldLabel>
          <LabelledSelect
            id="mission"
            name="objective.mission"
            options={MissionSchema.options}
            labels={MISSION_LABELS}
            className="w-full"
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="description">Objective</FieldLabel>
          <Textarea
            id="description"
            name="objective.description"
            placeholder="Take the bridge before enemy reserves arrive"
          />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="start">First day</FieldLabel>
            <Input id="start" name="timeframe.start" type="date" min={WWII_START} max={WWII_END} />
          </Field>
          <Field>
            <FieldLabel htmlFor="duration">Length in days</FieldLabel>
            <Input
              id="duration"
              name="timeframe.durationDays"
              type="number"
              inputMode="numeric"
              defaultValue={1}
              className="tabular-nums"
            />
          </Field>
        </div>
        <Field>
          <FieldLabel htmlFor="terrain">Terrain</FieldLabel>
          <LabelledSelect
            id="terrain"
            name="terrain.type"
            options={TerrainTypeSchema.options}
            labels={TERRAIN_LABELS}
            className="w-full"
          />
        </Field>
        <Field orientation="horizontal">
          <Checkbox id="river" name="terrain.riverCrossing" />
          <FieldLabel htmlFor="river">The attacker has to cross a river</FieldLabel>
        </Field>
      </FieldGroup>
    </FieldSet>
  );
}
