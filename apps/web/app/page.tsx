import { WWII_END, WWII_START } from "@hsa/schema";

export default function HomePage() {
  return (
    <main>
      <h1>Historic Strategy Assistant</h1>
      <p>
        Describe a scenario set between {WWII_START} and {WWII_END}.
      </p>
    </main>
  );
}
