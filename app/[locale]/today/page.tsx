"use client";

import { Meter, Sparkline } from "@bitbaum/chartkit/react";
import { useLocale, useTranslations } from "next-intl";
import { NextStepCard } from "@/components/kit/NextStepCard";
import { btnPrimary, btnQuiet, link, pageTitle, shell, soft } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import {
  appointmentTime,
  appointmentWith,
  upcomingAppointments,
  type Medication,
} from "@/lib/health-item";
import {
  formatMeasurement,
  isReminderDue,
  latestByType,
  localStamp,
  ofType,
  reminderKey,
} from "@/lib/measurement";
import { completeness } from "@/lib/profile";
import { formatDate } from "@/lib/report";
import { useFileCopy } from "@/lib/file-sync";
import { ROUTES } from "@/lib/routes";
import {
  useCard,
  useHydrated,
  useItems,
  useProfile,
  useReminders,
  useReports,
  useToday,
} from "@/lib/store";

/**
 * The page a person returns to: one next step, then the file. Depth lives in
 * Records. Built from what is in this browser, signed in or not.
 */
export default function TodayPage() {
  const t = useTranslations("Today");
  const s = useTranslations("Symptom");
  const locale = useLocale();
  const reports = useReports();
  const items = useItems();
  const hydrated = useHydrated();
  const today = useToday();
  const copy = useFileCopy();
  const m = useTranslations("Measure");
  const reminders = useReminders();
  const profile = useProfile();
  const card = useCard();

  const upcoming = today ? upcomingAppointments(items, today).slice(0, 3) : [];
  const medicines = items.filter((i): i is Medication => i.kind === "medication");
  const latestValues = latestByType(items);
  const due = Object.entries(reminders).flatMap(([key, schedule]) => {
    const last = latestValues.find((l) => reminderKey(l.item.mtype, l.item.label) === key);
    const type = key.startsWith("other:") ? "other" : key;
    return today &&
      isReminderDue(schedule, last?.item.takenAt.slice(0, 10), localStamp().slice(0, 10))
      ? [{ key, type, label: key.startsWith("other:") ? key.slice(6) : undefined }]
      : [];
  });
  const profileStep = completeness(profile);
  const empty = hydrated && reports.length === 0 && items.length === 0;
  const weight = latestValues.find((l) => l.item.mtype === "weight");
  const bp = latestValues.find((l) => l.item.mtype === "bp");

  const spark = (type: "weight" | "bp") =>
    ofType(items, type)
      .slice(-8)
      .map((item) => ({ x: item.takenAt.slice(0, 10), y: item.value }));

  return (
    <main className={`${shell} py-8 sm:py-12`}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className={pageTitle}>{t("title")}</h1>
          <p className="mt-1.5 text-sm text-fg-tertiary">{t(copy === "on" ? "synced" : "local")}</p>
        </div>
        <Link href={ROUTES.measure} className={`${btnQuiet} hidden sm:inline-flex`}>
          + {t("logOne")}
        </Link>
      </div>

      <div className="mt-6">
        <NextStepCard
          kicker={t("nextKicker")}
          title={empty ? s("cta") : t("nextTitle")}
          body={empty ? t("start.body") : t("nextBody")}
          action={
            <Link href={empty ? ROUTES.symptom : ROUTES.newReport} className={btnPrimary}>
              {empty ? s("cta") : t("nextAction")}
            </Link>
          }
          quiet={
            <Link href={ROUTES.sampleReport} className={`${link} text-sm`}>
              {t("start.example")}
            </Link>
          }
        />
      </div>

      {hydrated && due.length > 0 && (
        <ul className="mt-6 grid gap-2" aria-label={t("nudgeLabel")}>
          {due.slice(0, 3).map((d) => (
            <li key={d.key} className={`${soft} flex flex-wrap items-center justify-between gap-3`}>
              <span className="font-semibold">
                {t("nudge", {
                  name:
                    (d.type === "other"
                      ? d.label
                      : m(`types.${d.type as "weight"}`)
                    )?.toLowerCase() ?? "",
                })}
              </span>
              <Link href={ROUTES.measureOf(d.type)} className={btnQuiet}>
                {t("logNow")}
              </Link>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <section>
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="headline text-xl">{t("file")}</h2>
            <Link href={ROUTES.records} className={`${link} text-sm`}>
              {t("all")}
            </Link>
          </div>
          <div className="mt-3 rounded-surface border border-border-subtle bg-surface-base px-5">
            {weight && (
              <FileRow
                label={m("types.weight")}
                value={formatMeasurement(weight.item, locale, m("pulse"))}
                hint={formatDate(weight.item.takenAt.slice(0, 10), locale)}
                spark={spark("weight")}
                sparkLabel={m("types.weight")}
              />
            )}
            {bp && (
              <FileRow
                label={m("types.bp")}
                value={formatMeasurement(bp.item, locale, m("pulse"))}
                hint={formatDate(bp.item.takenAt.slice(0, 10), locale)}
                spark={spark("bp")}
                sparkLabel={m("types.bp")}
              />
            )}
            <FileRow
              label={t("medicines")}
              value={String(medicines.length)}
              hint={medicines
                .slice(0, 2)
                .map((med) => med.name)
                .join(", ")}
              href={`${ROUTES.addRecord}?kind=medication`}
              view={t("view")}
            />
            <FileRow
              label={t("upcoming")}
              value={
                upcoming[0]
                  ? [
                      formatDate(upcoming[0].when.slice(0, 10), locale),
                      appointmentTime(upcoming[0]),
                    ]
                      .filter(Boolean)
                      .join(", ")
                  : t("nothingUpcoming")
              }
              hint={upcoming[0] ? appointmentWith(upcoming[0]) || upcoming[0].title : ""}
              href={upcoming[0] ? `${ROUTES.addRecord}?edit=${upcoming[0].id}` : ROUTES.addRecord}
              view={t("view")}
            />
            {!weight && !bp && medicines.length === 0 && upcoming.length === 0 && (
              <p className="py-4 text-fg-secondary">{t("start.body")}</p>
            )}
          </div>
          <p className="mt-3 sm:hidden">
            <Link href={ROUTES.measure} className={`${btnQuiet} w-full`}>
              + {t("logOne")}
            </Link>
          </p>
        </section>

        <aside className="grid gap-4">
          <div className={soft}>
            <div className="kicker">{t("cardTitle")}</div>
            <p className="mt-2 text-sm text-fg-secondary">{t("cardBody")}</p>
            <Link
              href={ROUTES.card}
              className={`${link} mt-3 inline-flex min-h-11 items-center font-semibold`}
            >
              {card ? t("card") : t("cardCta")} →
            </Link>
          </div>
          <div className={soft}>
            <div className="flex items-baseline justify-between gap-3">
              <b className="text-sm">{t("profileOpen")}</b>
              <span className="text-sm text-fg-tertiary">{profileStep.percent}%</span>
            </div>
            <div className="mt-2">
              <Meter
                value={profileStep.percent}
                max={100}
                label={t("profileMeter")}
                showValue={false}
              />
            </div>
            <Link
              href={ROUTES.profile}
              className={`${link} mt-3 inline-flex min-h-11 items-center text-sm`}
            >
              {profileStep.percent < 100 ? t("profileCta") : t("profileOpen")}
            </Link>
          </div>
        </aside>
      </div>
    </main>
  );
}

function FileRow({
  label,
  value,
  hint,
  spark,
  sparkLabel,
  href,
  view,
}: {
  label: string;
  value: string;
  hint?: string;
  spark?: { x: string; y: number }[];
  sparkLabel?: string;
  href?: string;
  view?: string;
}) {
  return (
    <div className="flex items-center gap-4 border-t border-border-subtle py-4 first:border-t-0">
      <div className="min-w-0 flex-1">
        <div className="text-sm text-fg-tertiary">{label}</div>
        <div className="mt-0.5 text-xl font-semibold">{value}</div>
        {hint && <div className="text-xs text-fg-tertiary">{hint}</div>}
      </div>
      {spark && spark.length > 1 && sparkLabel && (
        <Sparkline points={spark} label={sparkLabel} width={120} height={36} />
      )}
      {href && view && (
        <Link href={href} className={`${link} text-sm`}>
          {view}
        </Link>
      )}
    </div>
  );
}
