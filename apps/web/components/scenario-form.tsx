"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { Scenario } from "@hsa/schema";
import { FormProvider, useForm } from "react-hook-form";
import { AssessmentPanel } from "@/components/assessment-panel";
import { ForceFields } from "@/components/force-fields";
import { OperationFields } from "@/components/operation-fields";
import { Button } from "@/components/ui/button";
import {
  DEFAULT_VALUES,
  describeIssue,
  ScenarioFormSchema,
  type ScenarioFormValues,
} from "@/lib/scenario-form";
import type { UnitSymbols } from "@/lib/unit-symbols";
import { useAssessment } from "@/lib/use-assessment";

export function ScenarioForm({ symbols }: { symbols: UnitSymbols }) {
  const { assessment, start, stop } = useAssessment();
  const form = useForm<ScenarioFormValues, unknown, Scenario>({
    resolver: zodResolver(ScenarioFormSchema, { error: describeIssue }),
    defaultValues: DEFAULT_VALUES,
  });

  return (
    <FormProvider {...form}>
      {/* noValidate: the messages come from the schema, not from the browser. */}
      <form noValidate className="mt-8" onSubmit={form.handleSubmit(start)}>
        <div className="grid border lg:grid-cols-[1fr_1.4fr_1fr]">
          <ForceFields side="forces" symbols={symbols.forces} />
          <OperationFields />
          <ForceFields side="enemy" symbols={symbols.enemy} />
        </div>
        <Button
          type="submit"
          size="lg"
          className="mt-6 px-5"
          disabled={assessment?.status === "running"}
        >
          Assess scenario
        </Button>
      </form>
      {assessment && <AssessmentPanel assessment={assessment} onStop={stop} />}
    </FormProvider>
  );
}
