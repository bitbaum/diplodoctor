/**
 * Shared class strings for the app screens. Each one names a shape defined in
 * app/globals.css on the fleet tokens, so a button is one decision rather than
 * nine copies, and it is the same decision Solon made.
 */
export const btnPrimary = "btn-primary";

export const btnQuiet = "btn-secondary";

export const link = "text-link";

export const eyebrow = "kicker";

export const field = "field";

/** A box, used sparingly: space separates first, a frame is the last resort. */
export const card = "rounded-surface border border-border p-5 sm:p-6";

export const shell = "section-shell";

/** The one screen title: a size that fits a 390px phone, and one per screen. */
export const pageTitle = "headline text-3xl sm:text-4xl";

/** A short line under the title: at most two of them, never a paragraph. */
export const lead = "mt-3 max-w-prose text-lg leading-relaxed text-fg-secondary";

/** A calm block: soft surface, no frame. */
export const soft = "card-soft";

/** A choice pill, 44px tall (aria-pressed marks the chosen one). */
export const chip = "chip";

/** Shapes the account screens use, named as the fleet starter names them. */
export const button = btnPrimary;
export const buttonQuiet = btnQuiet;
export const input = field;
/** The same label as chatkit's fields (14px, semibold, secondary), so a form reads as one. */
export const label = "block text-sm font-semibold text-fg-secondary";
export const notice =
  "rounded-control border border-subtle bg-surface-base px-4 py-3 text-sm text-fg-secondary";
export const errorText = "text-sm text-status-negative";
