/**
 * A Duchamp-style Rotorelief: eccentric circles in the accent, faint, still.
 * Home only. Dropping this file and its one import removes the mark.
 */
export function Rotorelief({ className }: { className?: string }) {
  const circles = Array.from({ length: 20 }, (_, i) => {
    const t = i / 19;
    const angle = t * Math.PI * 2.15;
    const drift = 8 + t * 18;
    return {
      cx: 350 + Math.cos(angle) * drift,
      cy: 350 + Math.sin(angle) * drift,
      r: 322 - i * 16.7,
    };
  });
  return (
    <svg
      className={className}
      viewBox="0 0 700 700"
      width="700"
      height="700"
      fill="none"
      stroke="var(--public-accent)"
      strokeWidth="1"
      opacity="0.32"
      aria-hidden="true"
    >
      {circles.map((c, i) => (
        <circle key={i} cx={c.cx} cy={c.cy} r={Math.max(c.r, 5)} />
      ))}
    </svg>
  );
}
