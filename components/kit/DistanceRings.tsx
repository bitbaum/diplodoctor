/**
 * Concentric, slightly eccentric rings used as a distance scale on Find care.
 * The rings are data (the chosen radius), not a brand mark.
 */
export function DistanceRings({
  radiusKm,
  dots,
  caption,
}: {
  radiusKm: number;
  dots: { km: number; label: string }[];
  caption: string;
}) {
  const cx = 150;
  const cy = 150;
  const maxR = 118;
  return (
    <figure className="text-center">
      <svg
        viewBox="0 0 300 300"
        width="280"
        height="280"
        fill="none"
        stroke="var(--public-accent)"
        strokeWidth="1"
        opacity="0.55"
        aria-hidden="true"
      >
        {[0.25, 0.5, 0.75, 1].map((t, i) => (
          <circle key={t} cx={cx + i * 4} cy={cy - i * 3} r={28 + t * (maxR - 28)} />
        ))}
        {dots.map((d, i) => {
          const angle = (i / Math.max(dots.length, 1)) * Math.PI * 2 - Math.PI / 2;
          const r = Math.min(d.km / Math.max(radiusKm, 0.1), 1) * maxR;
          return (
            <circle
              key={`${d.label}-${i}`}
              cx={cx + Math.cos(angle) * r}
              cy={cy + Math.sin(angle) * r}
              r={i === 0 ? 5 : 4}
              fill="var(--public-accent)"
              stroke="none"
            />
          );
        })}
        <circle cx={cx + 4} cy={cy - 3} r="5" fill="hsl(var(--text-primary))" stroke="none" />
      </svg>
      <figcaption className="mt-1.5 text-xs text-fg-tertiary">{caption}</figcaption>
    </figure>
  );
}
