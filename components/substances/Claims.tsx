import type { Citation, Claim, ContentLang, Source } from "@/content/substances/types";
import { link } from "@/components/ui";

export type ClaimLabels = {
  sources: string;
  statementLink: string;
  showQuote: string;
  quoteHidden: string;
};

/** Every source shows its year, or that it has none. */
function publicationYear({ year }: Source): string {
  return year && year !== "n/a" ? year : "n.d.";
}

/** One entry per source, with the quotes a reader may see. */
function bySource(citations: Citation[]): { id: string; quotes: string[] }[] {
  const out = new Map<string, string[]>();
  for (const c of citations) {
    const quotes = out.get(c.id) ?? [];
    if (!c.hideQuote) quotes.push(c.quote);
    out.set(c.id, quotes);
  }
  return [...out].map(([id, quotes]) => ({ id, quotes }));
}

/**
 * Statements with their sources in plain sight. Each has its claim id as the
 * element id, so another site can link one statement and it stays linkable.
 */
export function Claims({
  claims,
  sources,
  lang,
  labels,
}: {
  claims: Claim[];
  sources: Map<string, Source>;
  lang: ContentLang;
  labels: ClaimLabels;
}) {
  return (
    <ul className="space-y-8">
      {claims.map((claim) => (
        <li key={claim.id} id={claim.id} className="scroll-mt-24">
          <p lang={lang} className="max-w-prose text-lg leading-relaxed text-fg-primary">
            {claim.text[lang]}
          </p>
          <p className="mt-3 text-sm font-semibold text-fg-secondary">{labels.sources}</p>
          <ul className="mt-1 space-y-2 text-sm text-fg-secondary">
            {bySource(claim.sources).map(({ id, quotes }) => {
              const source = sources.get(id)!;
              return (
                <li key={id} className="max-w-prose break-words">
                  <a href={source.url} target="_blank" rel="noopener noreferrer" className={link}>
                    {source.label}
                  </a>
                  <span> ({publicationYear(source)})</span>
                  {quotes.length > 0 ? (
                    <details>
                      <summary className="inline-flex min-h-11 cursor-pointer items-center">
                        {labels.showQuote}
                      </summary>
                      {quotes.map((quote) => (
                        <blockquote key={quote} className="border-l-2 border-border pl-3">
                          {quote}
                        </blockquote>
                      ))}
                    </details>
                  ) : (
                    <span className="block">{labels.quoteHidden}</span>
                  )}
                </li>
              );
            })}
          </ul>
          <a
            href={`#${claim.id}`}
            className={`${link} inline-flex min-h-11 items-center text-sm text-fg-secondary`}
          >
            {labels.statementLink}
          </a>
        </li>
      ))}
    </ul>
  );
}
