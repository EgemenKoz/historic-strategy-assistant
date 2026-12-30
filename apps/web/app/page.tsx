import { ScenarioForm } from "@/components/scenario-form";
import { UNIT_SYMBOLS } from "@/lib/unit-symbols";

export default function HomePage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-8">
      <h1 className="font-stretch-semi-condensed text-4xl font-semibold">
        Historic Strategy Assistant
      </h1>
      <p className="mt-2 max-w-prose text-lg text-muted-foreground">
        Describe two forces, the ground between them and what you want to achieve. The scenario must
        take place during the Second World War.
      </p>
      <ScenarioForm symbols={UNIT_SYMBOLS} />
    </main>
  );
}
