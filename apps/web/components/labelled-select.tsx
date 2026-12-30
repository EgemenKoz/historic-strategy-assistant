import type { ComponentProps } from "react";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";

type LabelledSelectProps<Value extends string> = Omit<
  ComponentProps<typeof NativeSelect>,
  "children"
> & {
  /** The enum's values, in the order the schema lists them. */
  options: readonly Value[];
  labels: Record<Value, string>;
};

/** A select for a schema enum. */
export function LabelledSelect<Value extends string>({
  options,
  labels,
  ...props
}: LabelledSelectProps<Value>) {
  return (
    <NativeSelect {...props}>
      {options.map((option) => (
        <NativeSelectOption key={option} value={option}>
          {labels[option]}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
}
