"use client";

import { useTranslations } from "next-intl";
import { BottomTabBar } from "@/components/kit/BottomTabBar";
import { Link, usePathname } from "@/i18n/navigation";
import { ROUTES } from "@/lib/routes";

const TABS = [
  {
    key: "today",
    href: ROUTES.today,
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 3v2M12 19v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M3 12h2M19 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4" />
        <circle cx="12" cy="12" r="4" />
      </svg>
    ),
  },
  {
    key: "ask",
    href: ROUTES.ask,
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M4 5h16v11H9l-5 4z" />
      </svg>
    ),
  },
  {
    key: "care",
    href: ROUTES.care,
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 21s-7-6.2-7-11a7 7 0 0114 0c0 4.8-7 11-7 11z" />
        <circle cx="12" cy="10" r="2.5" />
      </svg>
    ),
  },
  {
    key: "records",
    href: ROUTES.records,
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M4 6h6l2 2h8v11H4z" />
      </svg>
    ),
  },
] as const;

/** Phone chrome: Today, Ask, Find care, Records. Hidden above 640px. */
export function AppTabBar() {
  const t = useTranslations("Nav");
  const pathname = usePathname();
  const current = pathname.split("/")[1] ?? "";
  if (current === "substances") return null;
  return (
    <BottomTabBar
      label={t("main")}
      Link={Link}
      items={TABS.map((tab) => ({
        href: tab.href,
        label: t(tab.key),
        current: current === tab.key || (tab.key === "records" && current === "reports"),
        icon: tab.icon,
      }))}
    />
  );
}
