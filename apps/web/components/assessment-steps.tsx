import { Brain, Search } from "lucide-react";
import type { AssessmentPart } from "@/lib/assessment";

type SearchPart = Extract<AssessmentPart, { type: "tool-search_battles" }>;

function SearchStep({ part }: { part: SearchPart }) {
  // Missing if the model called the tool with a wrong input.
  const query = part.input?.query;
  const words = query ? <q>{query}</q> : "battles";

  if (part.state === "output-error") {
    return <p>The search for {words} failed.</p>;
  }
  if (part.state !== "output-available") {
    return <p>Searching for {words}</p>;
  }
  const { passages } = part.output;
  return (
    <details>
      <summary className="cursor-pointer">
        Searched for {words}, found {passages.length}{" "}
        {passages.length === 1 ? "passage" : "passages"}
      </summary>
      <ul className="mt-1 text-muted-foreground">
        {passages.map(({ number, headingPath, seenBefore }) => (
          <li key={number}>
            [{number}] {headingPath}
            {seenBefore && " (found before)"}
          </li>
        ))}
      </ul>
    </details>
  );
}

/** What the model did before it wrote the assessment, in order: its thoughts and its searches. */
export function AssessmentSteps({ parts }: { parts: AssessmentPart[] }) {
  return (
    <ol className="mt-4 space-y-2 text-sm">
      {parts.map((part, i) => {
        // The parts only ever grow at the end, so the index names a part for good.
        const key = `${part.type}-${i}`;
        if (part.type === "reasoning" && part.text.trim()) {
          return (
            <li key={key} className="flex gap-2">
              <Brain aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
              <details className="min-w-0">
                <summary className="cursor-pointer">
                  {part.state === "streaming" ? "Thinking" : "Thought"}
                </summary>
                <p className="mt-1 max-h-60 max-w-prose overflow-y-auto whitespace-pre-wrap text-muted-foreground">
                  {part.text}
                </p>
              </details>
            </li>
          );
        }
        if (part.type === "tool-search_battles") {
          return (
            <li key={key} className="flex gap-2">
              <Search aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
              <div className="min-w-0">
                <SearchStep part={part} />
              </div>
            </li>
          );
        }
        return null;
      })}
    </ol>
  );
}
