import type { ReactNode } from "react";

/**
 * One title, one sentence, one primary action. Pages that need a next step
 * use this so there is never a second competing button.
 */
export function NextStepCard({
  kicker,
  title,
  body,
  action,
  quiet,
}: {
  kicker: string;
  title: string;
  body: string;
  action: ReactNode;
  quiet?: ReactNode;
}) {
  return (
    <section className="rounded-surface border-l-4 border-accent bg-accent-muted px-5 py-6 sm:px-7">
      <div className="kicker text-accent-text">{kicker}</div>
      <h2 className="headline mt-2 text-2xl sm:text-3xl">{title}</h2>
      <p className="mt-2 max-w-prose text-fg-secondary">{body}</p>
      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
        {action}
        {quiet}
      </div>
    </section>
  );
}
