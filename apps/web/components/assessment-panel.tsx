import { AssessmentSteps } from "@/components/assessment-steps";
import { CitedAnswer } from "@/components/cited-answer";
import { Button } from "@/components/ui/button";
import { type AssessmentPart, getAnswer, getPassages } from "@/lib/assessment";
import type { Assessment } from "@/lib/use-assessment";

/** Says what the model is doing. An answer takes minutes, most of them without any text. */
function describeProgress(parts: AssessmentPart[]): string {
  if (getAnswer(parts)) {
    return "Writing the assessment.";
  }
  const lastSearch = parts.findLast((part) => part.type === "tool-search_battles");
  if (!lastSearch) {
    return "Deciding what to search for. The assessment can take a few minutes.";
  }
  const searching = lastSearch.state !== "output-available" && lastSearch.state !== "output-error";
  return searching ? "Searching for similar battles." : "Reading the passages.";
}

function describeStatus(status: Assessment["status"], parts: AssessmentPart[]): string {
  switch (status) {
    case "running":
      return describeProgress(parts);
    case "stopped":
      return "You stopped the assessment before it was complete.";
    case "failed":
      return "The assessment failed before it was complete. Check that the database and the model are running, then assess the scenario again.";
    case "done":
      return getAnswer(parts)
        ? "The assessment is complete. Check important claims against the passages."
        : "The model ended without writing an assessment. Assess the scenario again.";
  }
}

type AssessmentPanelProps = { assessment: Assessment; onStop: () => void };

export function AssessmentPanel({ assessment, onStop }: AssessmentPanelProps) {
  const { status, message } = assessment;
  const parts = message?.parts ?? [];
  const answer = getAnswer(parts);

  return (
    <section aria-labelledby="assessment" className="mt-10 border-t-8 border-t-primary pt-6">
      <div className="flex items-center justify-between gap-4">
        <h2 id="assessment" className="font-stretch-semi-condensed text-3xl font-semibold">
          Assessment
        </h2>
        {status === "running" && (
          <Button variant="outline" size="lg" className="px-4" onClick={onStop}>
            Stop
          </Button>
        )}
      </div>
      {/* Only the status is read out: the text itself changes with every word. */}
      <p
        role="status"
        className={`mt-2 max-w-prose ${status === "failed" ? "text-destructive" : "text-muted-foreground"}`}
      >
        {describeStatus(status, parts)}
      </p>
      <AssessmentSteps parts={parts} />
      {answer && <CitedAnswer answer={answer} passages={getPassages(parts)} />}
    </section>
  );
}
