import { TrainingSchema } from "@hsa/schema";
import { useFormContext, useWatch } from "react-hook-form";
import { FormField, NumberField } from "@/components/form-field";
import { LabelledSelect } from "@/components/labelled-select";
import { FieldGroup, FieldLegend, FieldSet } from "@/components/ui/field";
import { SIDE_LABELS, STRENGTH_LABELS, TRAINING_LABELS } from "@/lib/labels";
import type { ScenarioFormValues, Side, StrengthField } from "@/lib/scenario-form";
import type { UnitSymbols } from "@/lib/unit-symbols";

const PANEL_COLORS: Record<Side, string> = {
  forces: "bg-friendly/20 border-t-friendly",
  enemy: "bg-hostile/15 border-t-hostile",
};

const STRENGTH_FIELDS: readonly StrengthField[] = ["personnel", "tanks", "artillery", "aircraft"];

const count = new Intl.NumberFormat("en", { notation: "compact" });

type ForceProps = { side: Side; symbols: UnitSymbols[Side] };

/** The NATO symbols of the units this side has so far. Repeats the fields, so it is hidden from screen readers. */
function UnitSymbolRow({ side, symbols }: ForceProps) {
  const force = useWatch<ScenarioFormValues, Side>({ name: side });
  const present = STRENGTH_FIELDS.filter((field) => (force[field] ?? 0) > 0);

  return (
    <div className="clear-both flex h-16 items-center gap-3" aria-hidden="true">
      {present.length === 0 && (
        <p className="text-sm text-muted-foreground">Enter numbers to see the unit symbols.</p>
      )}
      {present.map((field) => (
        <figure key={field} className="flex w-12 flex-col items-center gap-1">
          {/* biome-ignore lint/performance/noImgElement: a data URL has nothing to optimise */}
          <img src={symbols[field]} alt="" className="h-10 w-12 object-contain" />
          <figcaption className="text-xs font-medium tabular-nums">
            {count.format(force[field] ?? 0)}
          </figcaption>
        </figure>
      ))}
    </div>
  );
}

export function ForceFields({ side, symbols }: ForceProps) {
  const { register } = useFormContext<ScenarioFormValues>();

  return (
    <FieldSet className={`border-t-8 p-6 ${PANEL_COLORS[side]}`}>
      <FieldLegend className="float-left mb-0 font-semibold data-[variant=legend]:text-lg">
        {SIDE_LABELS[side]}
      </FieldLegend>
      <UnitSymbolRow side={side} symbols={symbols} />
      <FieldGroup>
        {STRENGTH_FIELDS.map((field) => (
          <NumberField key={field} name={`${side}.${field}`} label={STRENGTH_LABELS[field]} />
        ))}
        <FormField name={`${side}.training`} label="Training">
          {(attributes) => (
            <LabelledSelect
              options={TrainingSchema.options}
              labels={TRAINING_LABELS}
              className="w-full bg-card"
              {...attributes}
              {...register(`${side}.training`)}
            />
          )}
        </FormField>
      </FieldGroup>
    </FieldSet>
  );
}
