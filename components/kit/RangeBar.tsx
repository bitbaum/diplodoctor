import { parsePrintedRange } from "@/lib/printed-range";

export { parsePrintedRange };

/**
 * A value against a printed range. The in-range band and the dot are both
 * labelled in words beside the drawing, so colour is never the only sign.
 */
export function RangeBar({
  value,
  low,
  high,
  flag,
}: {
  value: number;
  low?: number;
  high?: number;
  flag: "low" | "high" | "normal" | "critical" | "unknown";
}) {
  const bounds = scale(value, low, high);
  const pct = (n: number) =>
    `${Math.min(100, Math.max(0, ((n - bounds.min) / bounds.span) * 100))}%`;
  const bandLeft = low !== undefined ? pct(low) : high !== undefined ? "0%" : "0%";
  const bandRight = high !== undefined ? pct(high) : "100%";
  const bandWidth = `calc(${bandRight} - ${bandLeft})`;
  const tone =
    flag === "normal"
      ? "bg-status-positive"
      : flag === "critical"
        ? "bg-status-negative"
        : "bg-status-warning";

  return (
    <div className="relative my-2.5 h-2 rounded-pill bg-surface-overlay" aria-hidden="true">
      {(low !== undefined || high !== undefined) && (
        <div
          className="absolute inset-y-0 rounded-pill bg-status-positive/30"
          style={{ left: bandLeft, width: bandWidth }}
        />
      )}
      <div
        className={`absolute top-[-4px] h-4 w-4 rounded-full border-[3px] border-surface-base shadow-[0_0_0_1px_hsl(var(--text-primary))] ${tone}`}
        style={{ left: `calc(${pct(value)} - 8px)` }}
      />
    </div>
  );
}

function scale(value: number, low?: number, high?: number) {
  const points = [value, low, high].filter((n): n is number => n !== undefined);
  const lo = Math.min(...points);
  const hi = Math.max(...points);
  const pad = Math.max((hi - lo) * 0.35, Math.abs(hi) * 0.08, 0.5);
  const min = lo - pad;
  const max = hi + pad;
  return { min, span: max - min || 1 };
}
