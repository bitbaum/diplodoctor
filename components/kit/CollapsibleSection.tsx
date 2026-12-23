import type { ReactNode } from "react";

/**
 * A native disclosure: title, optional count, stable anchor. Search engines
 * and in-page links still see the content; the reader chooses what to open.
 */
export function CollapsibleSection({
  id,
  title,
  count,
  defaultOpen = false,
  children,
}: {
  id: string;
  title: string;
  count?: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <details id={id} className="group border-t border-border last:border-b" open={defaultOpen}>
      <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 py-3 [&::-webkit-details-marker]:hidden">
        <h2 className="headline flex-1 text-2xl sm:text-[1.65rem]">{title}</h2>
        {count && <span className="whitespace-nowrap text-sm text-fg-tertiary">{count}</span>}
        <svg
          className="h-5 w-5 shrink-0 text-fg-secondary transition-transform group-open:rotate-180"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </summary>
      <div className="pb-4">{children}</div>
    </details>
  );
}
