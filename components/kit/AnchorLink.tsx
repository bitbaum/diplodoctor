"use client";

import { useState } from "react";

/** A stable per-claim hash. Copying never renames the id. */
export function AnchorLink({ id, label }: { id: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <a
      href={`#${id}`}
      aria-label={label}
      title={label}
      className="absolute right-0 top-4 inline-flex h-8 w-8 items-center justify-center rounded-control font-mono text-sm text-fg-muted no-underline hover:border hover:border-border hover:bg-surface-base hover:text-fg-primary"
      onClick={async (event) => {
        event.preventDefault();
        const url = `${window.location.origin}${window.location.pathname}#${id}`;
        try {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1600);
        } catch {
          window.location.hash = id;
        }
        history.replaceState(null, "", `#${id}`);
      }}
    >
      {copied ? "✓" : "#"}
    </a>
  );
}
