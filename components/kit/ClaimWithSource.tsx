import type { ReactNode } from "react";
import { AnchorLink } from "./AnchorLink";
import { SourceYearBadge } from "./SourceYearBadge";

export type ClaimSource = {
  id: string;
  label: string;
  year?: string | null;
  url?: string;
  quote?: string;
  hideQuote?: boolean;
  kind?: string;
  opened?: string;
  host?: string;
};

/**
 * One sourced sentence: the claim, year badges, a stable anchor, and quotes
 * behind a disclosure. A quote marked hideQuote is never rendered.
 */
export function ClaimWithSource({
  id,
  text,
  sources,
  sourcesLabel,
  showLabel,
  hideLabel,
  copyLabel,
  extra,
}: {
  id: string;
  text: string;
  sources: ClaimSource[];
  sourcesLabel: string;
  showLabel: string;
  hideLabel: string;
  copyLabel: string;
  extra?: ReactNode;
}) {
  const badges = sources.filter((s, i) => sources.findIndex((x) => x.id === s.id) === i);
  return (
    <article
      id={id}
      className="relative scroll-mt-24 border-t border-border-subtle py-4 first:border-t-0"
    >
      <p className="max-w-copy pr-9 text-[1.0625rem] leading-relaxed">{text}</p>
      {extra}
      <AnchorLink id={id} label={copyLabel} />
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <span className="mr-0.5 text-xs text-fg-tertiary">{sourcesLabel}</span>
        {badges.map((s) => (
          <SourceYearBadge key={s.id} label={s.label} year={s.year} href={s.url} title={s.label} />
        ))}
      </div>
      <details className="mt-2">
        <summary className="inline-flex min-h-11 cursor-pointer list-none items-center text-sm text-fg-secondary underline decoration-border-strong underline-offset-4 [&::-webkit-details-marker]:hidden">
          {showLabel}
        </summary>
        <div className="mt-1">
          {sources.map((s, i) => (
            <blockquote
              key={`${s.id}-${i}`}
              className="mt-2.5 max-w-copy border-l-2 border-border pl-3.5"
            >
              {s.quote && !s.hideQuote ? (
                <q className="font-display text-[1.1rem] italic leading-snug">{s.quote}</q>
              ) : (
                <span className="text-sm text-fg-secondary">{hideLabel}</span>
              )}
              <div className="mt-1 text-[12.5px] text-fg-tertiary">
                {[s.label, s.year && s.year !== "n/a" ? s.year : "n.d.", s.kind, s.host, s.opened]
                  .filter(Boolean)
                  .join(" · ")}
              </div>
            </blockquote>
          ))}
        </div>
      </details>
    </article>
  );
}
