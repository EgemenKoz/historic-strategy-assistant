"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { Scenario } from "@hsa/schema";
import { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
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

export function ScenarioForm({ symbols }: { symbols: UnitSymbols }) {
  const [scenario, setScenario] = useState<Scenario>();
  const form = useForm<ScenarioFormValues, unknown, Scenario>({
    resolver: zodResolver(ScenarioFormSchema, { error: describeIssue }),
    defaultValues: DEFAULT_VALUES,
  });

  return (
    <FormProvider {...form}>
      {/* noValidate: the messages come from the schema, not from the browser. */}
      <form noValidate className="mt-8" onSubmit={form.handleSubmit(setScenario)}>
        <div className="grid border lg:grid-cols-[1fr_1.4fr_1fr]">
          <ForceFields side="forces" symbols={symbols.forces} />
          <OperationFields />
          <ForceFields side="enemy" symbols={symbols.enemy} />
        </div>
        <Button type="submit" size="lg" className="mt-6 px-5">
          Check scenario
        </Button>
      </form>

      <output className="mt-8 block">
        {scenario && (
          <>
            <h2 className="text-lg font-semibold">The scenario is complete</h2>
            <pre className="mt-2 max-h-96 overflow-auto border bg-card p-4 text-sm">
              {JSON.stringify(scenario, null, 2)}
            </pre>
          </>
        )}
      </output>
    </FormProvider>
  );
}
