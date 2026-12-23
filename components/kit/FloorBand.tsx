/**
 * A Twin-Peaks-style floor band: a thin repeating chevron above the footer.
 * Home only. Dropping this file and its one import removes the mark.
 */
export function FloorBand() {
  return (
    <div aria-hidden="true" className="mt-14 h-7 overflow-hidden text-fg-primary opacity-80">
      <svg className="h-3.5 w-full" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <pattern id="dd-floor" width="56" height="14" patternUnits="userSpaceOnUse">
            <polygon
              points="0,0 14,7 28,0 42,7 56,0 56,7 42,14 28,7 14,14 0,7"
              fill="currentColor"
            />
          </pattern>
        </defs>
        <rect width="100%" height="14" fill="url(#dd-floor)" />
      </svg>
    </div>
  );
}
