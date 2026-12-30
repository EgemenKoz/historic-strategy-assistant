import { ForceFields } from "@/components/force-fields";
import { OperationFields } from "@/components/operation-fields";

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

      <form className="mt-8 grid border lg:grid-cols-[1fr_1.4fr_1fr]">
        <ForceFields side="forces" />
        <OperationFields />
        <ForceFields side="enemy" />
      </form>
    </main>
  );
}
