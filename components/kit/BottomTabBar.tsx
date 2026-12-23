"use client";

import type { ReactNode } from "react";

export type TabItem = {
  href: string;
  label: string;
  current?: boolean;
  icon: ReactNode;
};

/**
 * Phone tab bar, four places. Hidden above 640px. Dropping this file and its
 * layout import removes the bar.
 */
export function BottomTabBar({
  items,
  label,
  Link,
}: {
  items: TabItem[];
  label: string;
  Link: (props: {
    href: string;
    className?: string;
    "aria-current"?: "page";
    children: ReactNode;
  }) => ReactNode;
}) {
  return (
    <nav
      aria-label={label}
      className="fixed inset-x-0 bottom-0 z-20 hidden justify-around border-t border-border bg-surface-base px-2 pb-[max(0.6rem,env(safe-area-inset-bottom))] pt-1.5 max-[640px]:flex"
    >
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.current ? "page" : undefined}
          className={`flex min-w-16 flex-col items-center gap-0.5 px-2.5 py-1 text-[11.5px] no-underline ${
            item.current ? "font-semibold text-accent" : "text-fg-secondary"
          }`}
        >
          <span className="[&>svg]:h-[22px] [&>svg]:w-[22px]">{item.icon}</span>
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
