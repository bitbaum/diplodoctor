/**
 * A short source name and its year. Living pages without a publication year
 * show "n.d."; the opened date stays in the disclosure, never invented.
 */
export function SourceYearBadge({
  label,
  year,
  href,
  title,
}: {
  label: string;
  year?: string | null;
  href?: string;
  title?: string;
}) {
  const shown = year && year !== "n/a" && year !== "n.d." ? year : "n.d.";
  const inner = (
    <>
      <span className="max-w-[16rem] truncate">{label}</span>
      <em className="rounded-pill bg-surface-raised px-2 py-0.5 font-mono text-[11.5px] not-italic text-fg-primary">
        {shown}
      </em>
    </>
  );
  const cls =
    "inline-flex min-h-7 items-center gap-1.5 rounded-pill border border-border bg-surface-base py-0 pl-2.5 pr-1 text-[12.5px] text-fg-secondary no-underline";
  if (href) {
    return (
      <a
        className={cls}
        href={href}
        title={title ?? label}
        rel="noopener noreferrer"
        target="_blank"
      >
        {inner}
      </a>
    );
  }
  return (
    <span className={cls} title={title ?? label}>
      {inner}
    </span>
  );
}
