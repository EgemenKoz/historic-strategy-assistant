import { TrainingSchema } from "@hsa/schema";
import { LabelledSelect } from "@/components/labelled-select";
import { Field, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { TRAINING_LABELS } from "@/lib/labels";

/** The two sides, named as in `ScenarioSchema`. */
export type Side = "forces" | "enemy";

const SIDES = {
  forces: { title: "Your forces", panel: "bg-friendly/20 border-t-friendly" },
  enemy: { title: "Enemy", panel: "bg-hostile/15 border-t-hostile" },
} as const satisfies Record<Side, { title: string; panel: string }>;

const EQUIPMENT = [
  { name: "tanks", label: "Tanks" },
  { name: "artillery", label: "Artillery pieces" },
  { name: "aircraft", label: "Aircraft" },
] as const;

/** Frame of a unit symbol in NATO APP-6: a rectangle for friendly units, a diamond for hostile. */
function SideFrame({ side }: { side: Side }) {
  return (
    <svg viewBox="0 0 32 24" className="h-5 w-7 stroke-2 stroke-foreground" aria-hidden="true">
      {side === "forces" ? (
        <rect x="2" y="3" width="28" height="18" className="fill-friendly" />
      ) : (
        <path d="M16 1 L30 12 L16 23 L2 12 Z" className="fill-hostile" />
      )}
    </svg>
  );
}

export function ForceFields({ side }: { side: Side }) {
  const { title, panel } = SIDES[side];

  return (
    <FieldSet className={`border-t-8 p-6 ${panel}`}>
      <FieldLegend className="float-left mb-0 flex items-center gap-2.5 font-semibold data-[variant=legend]:text-lg">
        <SideFrame side={side} />
        {title}
      </FieldLegend>
      <FieldGroup className="clear-both">
        <Field>
          <FieldLabel htmlFor={`${side}-personnel`}>Soldiers</FieldLabel>
          <Input
            id={`${side}-personnel`}
            name={`${side}.personnel`}
            type="number"
            inputMode="numeric"
            className="bg-card tabular-nums"
          />
        </Field>
        {EQUIPMENT.map(({ name, label }) => (
          <Field key={name}>
            <FieldLabel htmlFor={`${side}-${name}`}>{label}</FieldLabel>
            <Input
              id={`${side}-${name}`}
              name={`${side}.${name}`}
              type="number"
              inputMode="numeric"
              defaultValue={0}
              className="bg-card tabular-nums"
            />
          </Field>
        ))}
        <Field>
          <FieldLabel htmlFor={`${side}-training`}>Training</FieldLabel>
          <LabelledSelect
            id={`${side}-training`}
            name={`${side}.training`}
            options={TrainingSchema.options}
            labels={TRAINING_LABELS}
            defaultValue="regular"
            className="w-full bg-card"
          />
        </Field>
      </FieldGroup>
    </FieldSet>
  );
}
