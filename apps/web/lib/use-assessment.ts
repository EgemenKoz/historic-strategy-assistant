import type { Scenario } from "@hsa/schema";
import { useEffect, useRef, useState } from "react";
import { type AssessmentMessage, readAssessment } from "@/lib/assessment";

export interface Assessment {
  status: "running" | "done" | "stopped" | "failed";
  /** Missing until the server sends something. Kept when the assessment stops or fails. */
  message?: AssessmentMessage;
}

/** Holds the assessment of the last submitted scenario. Leaving the page stops it. */
export function useAssessment() {
  const [assessment, setAssessment] = useState<Assessment>();
  const running = useRef<AbortController>(undefined);
  useEffect(() => () => running.current?.abort(), []);

  async function start(scenario: Scenario) {
    running.current?.abort();
    const controller = new AbortController();
    running.current = controller;
    // An assessment that a newer one replaced must not write over it.
    const update = (change: Partial<Assessment>) => {
      if (running.current === controller) {
        setAssessment((current) => ({ status: "running", ...current, ...change }));
      }
    };

    setAssessment({ status: "running" });
    try {
      for await (const message of readAssessment(scenario, controller.signal)) {
        update({ message });
      }
      update({ status: "done" });
    } catch (error) {
      if (controller.signal.aborted) {
        update({ status: "stopped" });
      } else {
        console.error(error);
        update({ status: "failed" });
      }
    }
  }

  return { assessment, start, stop: () => running.current?.abort() };
}
