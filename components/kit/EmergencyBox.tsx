export type EmergencyNumber = {
  number: string;
  label: string;
  href?: string;
};

/**
 * Emergency numbers, always visible. `box` is the desktop rail, `pill` sits
 * in a masthead, `bar` is the phone strip. 144 stays first; 145 and 143 never
 * replace it.
 */
export function EmergencyBox({
  numbers,
  title,
  lead,
  sub,
  variant = "box",
}: {
  numbers: EmergencyNumber[];
  title: string;
  lead: string;
  sub?: string;
  variant?: "box" | "pill" | "bar";
}) {
  const primary = numbers[0];
  if (!primary) return null;
  const tel = (n: EmergencyNumber) => n.href ?? `tel:${n.number}`;

  if (variant === "pill") {
    return (
      <a
        href={tel(primary)}
        className="inline-flex min-h-9 items-center gap-2 rounded-pill border border-status-negative/45 bg-status-negative-subtle px-3 text-sm font-bold text-status-negative no-underline"
      >
        {primary.number}
        <small className="font-medium text-fg-secondary">{primary.label}</small>
      </a>
    );
  }

  if (variant === "bar") {
    return (
      <div
        role="complementary"
        aria-label={title}
        className="flex items-center gap-3 border-t border-status-negative/40 bg-surface-base px-4 py-2.5 shadow-[0_-6px_18px_hsl(24_28%_11%/0.06)]"
      >
        <span className="headline text-3xl leading-none text-status-negative">
          {primary.number}
        </span>
        <div className="min-w-0 flex-1 leading-tight">
          <b className="text-[15px]">{lead}</b>
          {sub && <div className="text-xs text-fg-tertiary">{sub}</div>}
        </div>
        <a
          href={tel(primary)}
          className="inline-flex min-h-11 items-center rounded-control bg-status-negative px-4 text-sm font-semibold text-white"
        >
          {primary.label}
        </a>
      </div>
    );
  }

  return (
    <aside
      aria-label={title}
      className="rounded-surface border border-status-negative/35 border-l-4 border-l-status-negative bg-surface-base px-4 py-4"
    >
      <div className="kicker text-status-negative">{title}</div>
      <a href={tel(primary)} className="mt-2 inline-flex items-center gap-2.5 no-underline">
        <span className="headline text-5xl leading-none text-status-negative">
          {primary.number}
        </span>
        <span className="text-[17px] font-semibold">{lead}</span>
      </a>
      {sub && <p className="mt-1.5 text-sm text-fg-secondary">{sub}</p>}
      {numbers.length > 1 && (
        <div className="mt-2.5 flex flex-wrap gap-4 text-sm text-fg-tertiary">
          {numbers.slice(1).map((n) => (
            <a key={n.number} href={tel(n)} className="underline-offset-4 hover:underline">
              {n.number} · {n.label}
            </a>
          ))}
        </div>
      )}
    </aside>
  );
}
