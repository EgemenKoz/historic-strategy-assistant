"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { Scenario } from "@hsa/schema";
import { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { submitScenario } from "@/app/actions";
import { ForceFields } from "@/components/force-fields";
import { OperationFields } from "@/components/operation-fields";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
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
  const { errors, isSubmitting } = form.formState;

  async function submit(values: Scenario) {
    setScenario(undefined);
    try {
      const result = await submitScenario(values);
      if (result.ok) {
        setScenario(result.scenario);
      } else {
        // The browser accepted it, so the page and the server disagree about the schema.
        form.setError("root", {
          message: "The server did not accept the scenario. Reload the page and try again.",
        });
      }
    } catch {
      form.setError("root", {
        message: "The scenario could not be sent. Check your connection and try again.",
      });
    }
  }

  return (
    <FormProvider {...form}>
      {/* noValidate: the messages come from the schema, not from the browser. */}
      <form noValidate className="mt-8" onSubmit={form.handleSubmit(submit)}>
        <div className="grid border lg:grid-cols-[1fr_1.4fr_1fr]">
          <ForceFields side="forces" symbols={symbols.forces} />
          <OperationFields />
          <ForceFields side="enemy" symbols={symbols.enemy} />
        </div>
        <Button type="submit" size="lg" className="mt-6 px-5" disabled={isSubmitting}>
          Check scenario
        </Button>
        <FieldError className="mt-3">{errors.root?.message}</FieldError>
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
