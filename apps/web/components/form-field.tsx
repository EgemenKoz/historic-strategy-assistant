import type { ReactNode } from "react";
import { type FieldPath, useController, useFormContext } from "react-hook-form";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { ScenarioFormValues } from "@/lib/scenario-form";

type FieldName = FieldPath<ScenarioFormValues>;

/** Attributes that tie a control to its label and its error message. */
type ControlAttributes = {
  id: string;
  "aria-invalid": boolean;
  "aria-describedby": string | undefined;
};

type FormFieldProps = {
  name: FieldName;
  label: string;
  children: (attributes: ControlAttributes) => ReactNode;
};

/** A label, a control and the control's error message. */
export function FormField({ name, label, children }: FormFieldProps) {
  const { getFieldState, formState } = useFormContext<ScenarioFormValues>();
  const { error, invalid } = getFieldState(name, formState);
  const errorId = `${name}-error`;

  return (
    <Field data-invalid={invalid}>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      {children({
        id: name,
        "aria-invalid": invalid,
        "aria-describedby": invalid ? errorId : undefined,
      })}
      <FieldError id={errorId}>{error?.message}</FieldError>
    </Field>
  );
}

export function NumberField({ name, label }: { name: FieldName; label: string }) {
  const { register } = useFormContext<ScenarioFormValues>();

  return (
    <FormField name={name} label={label}>
      {(attributes) => (
        <Input
          type="number"
          inputMode="numeric"
          className="bg-card tabular-nums"
          {...attributes}
          {...register(name, { valueAsNumber: true })}
        />
      )}
    </FormField>
  );
}

type CheckboxFieldProps = { name: "terrain.riverCrossing" | "specifyWeather"; label: string };

export function CheckboxField({ name, label }: CheckboxFieldProps) {
  const { field } = useController<ScenarioFormValues, typeof name>({ name });

  return (
    <Field orientation="horizontal">
      <Checkbox
        id={name}
        name={name}
        ref={field.ref}
        checked={field.value ?? false}
        onCheckedChange={field.onChange}
        onBlur={field.onBlur}
      />
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
    </Field>
  );
}
