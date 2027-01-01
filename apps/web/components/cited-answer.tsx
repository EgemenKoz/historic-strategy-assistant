import { checkCitations, linkCitations, type Passage } from "@hsa/agents/citations";
import { memo } from "react";
import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

const PASSAGE_ID = "passage-";

const toHref = (number: number) => `#${PASSAGE_ID}${number}`;

/** The passage's number, looking the same in the text and in the list. */
const NUMBER_TAG =
  "inline-flex h-5 min-w-5 items-center justify-center rounded-sm border border-primary px-1 text-xs font-semibold tabular-nums";

/** Shows the passage a citation stands for. The browser scrolls to it by itself. */
function openPassage(href: string) {
  document.getElementById(href.slice(1))?.querySelector("details")?.setAttribute("open", "");
}

const ANSWER_COMPONENTS: Components = {
  // One level down: the page already has an h1, and "Assessment" is an h2.
  h2: ({ children }) => <h3 className="mt-8 text-xl font-semibold first:mt-0">{children}</h3>,
  p: ({ children }) => <p className="mt-3 leading-relaxed">{children}</p>,
  ul: ({ children }) => <ul className="mt-3 list-disc space-y-2 pl-5">{children}</ul>,
  ol: ({ children }) => <ol className="mt-3 list-decimal space-y-2 pl-5">{children}</ol>,
  // Only citations become links. The model could make up any other address.
  a: ({ href, children }) =>
    href?.startsWith(`#${PASSAGE_ID}`) ? (
      <a
        href={href}
        onClick={() => openPassage(href)}
        aria-label={`Passage ${children}`}
        className={`${NUMBER_TAG} mx-px bg-card text-primary hover:bg-primary hover:text-primary-foreground`}
      >
        {children}
      </a>
    ) : (
      children
    ),
  // An image would load from an address the model wrote.
  img: () => null,
};

const PASSAGE_COMPONENTS: Components = {
  h2: ({ children }) => <p className="mt-4 font-semibold first:mt-0">{children}</p>,
  p: ({ children }) => <p className="mt-2">{children}</p>,
  ul: ({ children }) => <ul className="mt-2 list-disc pl-5">{children}</ul>,
  table: ({ children }) => (
    <div className="mt-2 overflow-x-auto">
      <table className="text-left [&_td]:border [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:px-2 [&_th]:py-1">
        {children}
      </table>
    </div>
  ),
};

/** Memoised, because the answer next to it changes with every word that arrives. */
const PassageItem = memo(function PassageItem({ passage }: { passage: Passage }) {
  const { number, headingPath, text, documentTitle, url, license } = passage;
  return (
    <li
      id={`${PASSAGE_ID}${number}`}
      className="scroll-mt-4 border bg-card p-4 text-sm target:border-primary target:ring-1 target:ring-primary"
    >
      <p className="flex items-start gap-2 font-semibold">
        <span className={`${NUMBER_TAG} shrink-0 text-primary`}>{number}</span>
        {headingPath}
      </p>
      <details className="mt-2">
        <summary className="cursor-pointer">Read the passage</summary>
        <div className="mt-2 max-h-80 overflow-y-auto border-l-2 pl-3">
          <Markdown remarkPlugins={[remarkGfm]} components={PASSAGE_COMPONENTS}>
            {text}
          </Markdown>
        </div>
      </details>
      <p className="mt-2 text-muted-foreground">
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="text-primary underline underline-offset-4"
        >
          {documentTitle} on {new URL(url).hostname}
        </a>{" "}
        ({license})
      </p>
    </li>
  );
});

type CitedAnswerProps = { answer: string; passages: Passage[] };

/** The assessment next to the passages it cites. Each citation leads to its passage. */
export function CitedAnswer({ answer, passages }: CitedAnswerProps) {
  const { cited, unknown } = checkCitations(answer, passages);
  const byNumber = cited.toSorted((a, b) => a.number - b.number);
  const notCited = passages.filter((passage) => !cited.includes(passage));

  return (
    <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="max-w-prose">
        <Markdown remarkPlugins={[remarkGfm]} components={ANSWER_COMPONENTS}>
          {linkCitations(answer, passages, toHref)}
        </Markdown>
        {unknown.length > 0 && (
          <p className="mt-6 border-l-4 border-l-destructive pl-3 text-destructive">
            No search found a passage with the number {unknown.join(", ")}. Do not rely on the
            sentences that cite it.
          </p>
        )}
      </div>

      {/* On a wide screen the list scrolls by itself, so the sentence stays in view. */}
      <section
        aria-labelledby="passages"
        className="lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:self-start lg:overflow-y-auto lg:p-px"
      >
        <h3 id="passages" className="text-xl font-semibold">
          Cited passages
        </h3>
        {cited.length === 0 && (
          <p className="mt-3 text-muted-foreground">The assessment cites no passage so far.</p>
        )}
        <ol className="mt-3 space-y-3">
          {byNumber.map((passage) => (
            <PassageItem key={passage.number} passage={passage} />
          ))}
        </ol>
        {notCited.length > 0 && (
          <details className="mt-4">
            <summary className="cursor-pointer text-sm">
              Found but not cited ({notCited.length})
            </summary>
            <ol className="mt-3 space-y-3">
              {notCited.map((passage) => (
                <PassageItem key={passage.number} passage={passage} />
              ))}
            </ol>
          </details>
        )}
      </section>
    </div>
  );
}
