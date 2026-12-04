import { numberLocale } from "@/lib/format";
import type { Point } from "@/lib/measurement";

/**
 * A trend as one inline SVG: no chart library, no script. The line is the
 * accent; blood pressure draws the diastolic value as a dashed second line.
 * The picture has a text summary for screen readers (`label`), and the first
 * and last day and the lowest and highest value are written on it, so it can
 * be read without the line.
 */
export function TrendChart({
  points,
  locale,
  label,
  unit = "",
  legend,
}: {
  points: Point[];
  locale: string;
  label: string;
  unit?: string;
  /** Names of the solid and the dashed line, for a two-line chart (blood pressure). */
  legend?: { first: string; second: string };
}) {
  if (points.length === 0) return null;
  const W = 600;
  const H = 180;
  const pad = { l: 8, r: 8, t: 14, b: 26 };
  const values = points.flatMap((p) => (p.value2 !== undefined ? [p.value, p.value2] : [p.value]));
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  if (lo === hi) {
    lo -= 1;
    hi += 1;
  }
  const t0 = points[0]!.t;
  const t1 = points[points.length - 1]!.t;
  const x = (t: number) =>
    points.length === 1 || t1 === t0 ? W / 2 : pad.l + ((t - t0) / (t1 - t0)) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - lo) / (hi - lo)) * (H - pad.t - pad.b);
  const line = (pick: (p: Point) => number | undefined) =>
    points
      .flatMap((p) => {
        const v = pick(p);
        return v === undefined ? [] : [`${x(p.t).toFixed(1)},${y(v).toFixed(1)}`];
      })
      .join(" ");

  const num = new Intl.NumberFormat(numberLocale(locale), { maximumFractionDigits: 1 });
  const day = (t: number) =>
    new Date(t).toLocaleDateString(numberLocale(locale), {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
  const hasSecond = points.some((p) => p.value2 !== undefined);

  return (
    <figure className="text-accent">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={label}
        className="h-auto w-full"
        preserveAspectRatio="xMidYMid meet"
      >
        <line
          x1={pad.l}
          x2={W - pad.r}
          y1={H - pad.b}
          y2={H - pad.b}
          stroke="currentColor"
          strokeOpacity="0.25"
        />
        <polyline
          points={line((p) => p.value)}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {hasSecond && (
          <polyline
            points={line((p) => p.value2)}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeDasharray="6 5"
            strokeLinejoin="round"
          />
        )}
        {points.map((p) => (
          <circle key={`a${p.t}`} cx={x(p.t)} cy={y(p.value)} r="4" fill="currentColor" />
        ))}
        {hasSecond &&
          points.map((p) =>
            p.value2 === undefined ? null : (
              <circle key={`b${p.t}`} cx={x(p.t)} cy={y(p.value2)} r="3" fill="currentColor" />
            ),
          )}
        <g className="fill-fg-secondary" fontSize="13">
          <text x={pad.l} y={H - 7}>
            {day(t0)}
          </text>
          {t1 !== t0 && (
            <text x={W - pad.r} y={H - 7} textAnchor="end">
              {day(t1)}
            </text>
          )}
        </g>
      </svg>
      {hasSecond && legend && (
        <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-fg-secondary">
          <li className="flex items-center gap-2">
            <svg width="28" height="8" aria-hidden="true">
              <line x1="0" x2="28" y1="4" y2="4" stroke="currentColor" strokeWidth="2.5" />
            </svg>
            {legend.first}
          </li>
          <li className="flex items-center gap-2">
            <svg width="28" height="8" aria-hidden="true">
              <line
                x1="0"
                x2="28"
                y1="4"
                y2="4"
                stroke="currentColor"
                strokeWidth="2"
                strokeDasharray="6 5"
              />
            </svg>
            {legend.second}
          </li>
        </ul>
      )}
      <figcaption className="mt-1 flex justify-between font-mono text-xs text-fg-secondary">
        <span>
          {num.format(Math.min(...values))}
          {unit && ` ${unit}`}
        </span>
        {Math.min(...values) !== Math.max(...values) && (
          <span>
            {num.format(Math.max(...values))}
            {unit && ` ${unit}`}
          </span>
        )}
      </figcaption>
    </figure>
  );
}
