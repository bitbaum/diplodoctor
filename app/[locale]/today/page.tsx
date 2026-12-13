"use client";

import { useLocale, useTranslations } from "next-intl";
import { btnPrimary, btnQuiet, card, chip, link, pageTitle, shell, soft } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import {
  appointmentTime,
  appointmentWith,
  MEASURE_TYPES,
  itemTitle,
  upcomingAppointments,
  type Medication,
} from "@/lib/health-item";
import {
  formatMeasurement,
  isReminderDue,
  latestByType,
  localStamp,
  reminderKey,
} from "@/lib/measurement";
import { completeness } from "@/lib/profile";
import { formatDate, reportDate } from "@/lib/report";
import { useFileCopy } from "@/lib/file-sync";
import { ROUTES } from "@/lib/routes";
import { useHydrated, useItems, useProfile, useReminders, useReports, useToday } from "@/lib/store";

const UPCOMING = 5;
const LATEST = 3;
const MEDICINES = 6;

const addHref = (kind: string) => `${ROUTES.addRecord}?kind=${kind}`;

/**
 * The page a person returns to: what is next, what came back, what they take.
 *
 * It answers "what do I need to know today" and nothing else; everything with
 * depth lives in Records. Built from what is in this browser, so it works the
 * same signed in or not. An empty file shows the three ways to start instead
 * of three empty boxes.
 */
export default function TodayPage() {
  const t = useTranslations("Today");
  const r = useTranslations("Records");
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

  const upcoming = today ? upcomingAppointments(items, today).slice(0, UPCOMING) : [];
  const latest = reports
    .toSorted((a, b) => reportDate(b).localeCompare(reportDate(a)))
    .slice(0, LATEST);
  const medicines = items.filter((i): i is Medication => i.kind === "medication");
  const notes = items
    .filter((i) => i.kind === "symptom" || i.kind === "note")
    .toSorted(
      (a, b) =>
        (b.kind === "symptom" || b.kind === "note" ? b.date : "").localeCompare(
          a.kind === "symptom" || a.kind === "note" ? a.date : "",
        ) || b.createdAt.localeCompare(a.createdAt),
    )
    .slice(0, LATEST);
  const todo = reports.flatMap((rep) =>
    rep.followUps.filter((f) => !f.done).map((f) => ({ ...f, report: rep })),
  );
  const empty = hydrated && reports.length === 0 && items.length === 0;
  const latestValues = latestByType(items);
  // A reminder is due when a day (or a week) has passed since that measure was logged.
  const due = Object.entries(reminders).flatMap(([key, schedule]) => {
    const last = latestValues.find((l) => reminderKey(l.item.mtype, l.item.label) === key);
    const type = key.startsWith("other:") ? "other" : key;
    return today &&
      isReminderDue(schedule, last?.item.takenAt.slice(0, 10), localStamp().slice(0, 10))
      ? [{ key, type, label: key.startsWith("other:") ? key.slice(6) : undefined }]
      : [];
  });
  const profileStep = completeness(profile);

  return (
    <main className={`${shell} py-10 sm:py-14`}>
      <h1 className={pageTitle}>{t("title")}</h1>
      <p className="mt-2 text-sm text-fg-secondary">{t(copy === "on" ? "synced" : "local")}</p>

      <p className="mt-6">
        <Link href={ROUTES.symptom} className={`${btnPrimary} w-full sm:w-auto`}>
          {s("cta")}
        </Link>
      </p>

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

      <section className="mt-8" aria-labelledby="log">
        <h2 id="log" className="kicker">
          {t("log")}
        </h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {MEASURE_TYPES.filter((x) => x !== "other").map((type) => (
            <Link key={type} href={ROUTES.measureOf(type)} className={chip}>
              {m(`types.${type}`)}
            </Link>
          ))}
        </div>
        {latestValues.length > 0 && (
          <ul className="mt-3 grid grid-cols-1 gap-2 min-[480px]:grid-cols-2 lg:grid-cols-3">
            {latestValues.slice(0, 6).map(({ item, direction, flag }) => (
              <li key={item.id}>
                <Link
                  href={ROUTES.measureOf(item.mtype)}
                  className={`${card} block transition-colors hover:border-fg-muted`}
                >
                  <span className="block text-sm text-fg-secondary">
                    {item.mtype === "other" ? item.label : m(`types.${item.mtype}`)}
                  </span>
                  <span className="mt-1 block text-2xl font-semibold tabular">
                    {formatMeasurement(item, locale, m("pulse"))}
                    {direction && direction !== "same" && (
                      <span aria-hidden="true" className="ml-2 text-base text-fg-secondary">
                        {direction === "up" ? "↗" : "↘"}
                      </span>
                    )}
                  </span>
                  {flag && flag !== "normal" && (
                    <span className="mt-1 block text-sm font-semibold text-status-warning">
                      {m(`flag.${flag}`)}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {empty && (
        <div className={`${soft} mt-8`}>
          <h2 className="text-xl font-semibold tracking-tight">{t("start.title")}</h2>
          <p className="mt-1 text-fg-secondary">{t("start.body")}</p>
          <p className="mt-3 flex flex-wrap gap-x-5">
            <Link href={ROUTES.newReport} className={`${link} inline-flex min-h-11 items-center`}>
              {t("add.report")}
            </Link>
            <Link
              href={ROUTES.sampleReport}
              className={`${link} inline-flex min-h-11 items-center`}
            >
              {t("start.example")}
            </Link>
          </p>
        </div>
      )}

      {hydrated && !empty && (
        <div className="mt-10 grid gap-8 lg:grid-cols-2">
          <section aria-labelledby="up">
            <h2 id="up" className="kicker">
              {t("upcoming")}
            </h2>
            {upcoming.length === 0 && todo.length === 0 ? (
              <p className="mt-3 text-fg-secondary">{t("nothingUpcoming")}</p>
            ) : (
              <ul className="mt-3 grid gap-2">
                {upcoming.map((a) => {
                  const time = appointmentTime(a);
                  return (
                    <li key={a.id}>
                      <Link
                        href={`${ROUTES.addRecord}?edit=${a.id}`}
                        className={`${card} block transition-colors hover:border-fg-muted`}
                      >
                        <span className="block font-semibold">{a.title}</span>
                        <span className="mt-1 block text-sm text-fg-secondary">
                          {[formatDate(a.when.slice(0, 10), locale), time, appointmentWith(a)]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
            {todo.length > 0 && (
              <div className="mt-6">
                <h3 className="text-sm font-medium text-fg-secondary">{t("todo")}</h3>
                <ul className="mt-2 grid gap-2">
                  {todo.slice(0, 5).map((f) => (
                    <li key={`${f.report.id}-${f.id}`}>
                      <Link
                        href={ROUTES.reportById(f.report.id)}
                        className={`${link} inline-flex min-h-11 items-center`}
                      >
                        {f.text}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section aria-labelledby="latest">
            <h2 id="latest" className="kicker">
              {t("latest")}
            </h2>
            {latest.length === 0 ? (
              <p className="mt-3 text-fg-secondary">{r("empty")}</p>
            ) : (
              <ul className="mt-3 grid gap-2">
                {latest.map((rep) => {
                  const outside = rep.results.filter((x) => x.flag !== "normal").length;
                  const date = reportDate(rep);
                  return (
                    <li key={rep.id}>
                      <Link
                        href={ROUTES.reportById(rep.id)}
                        className={`${card} block transition-colors hover:border-fg-muted`}
                      >
                        <span className="block font-semibold">{rep.title}</span>
                        <span className="mt-1 block text-sm text-fg-secondary">
                          {date ? formatDate(date, locale) : r("undated")}
                          {rep.results.length > 0 && (
                            <span
                              className={`ml-3 font-mono text-xs ${outside > 0 ? "text-status-warning" : ""}`}
                            >
                              {r("outside", { outside, total: rep.results.length })}
                            </span>
                          )}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section aria-labelledby="meds">
            <h2 id="meds" className="kicker">
              {t("medicines")}
            </h2>
            {medicines.length === 0 ? (
              <p className="mt-3 text-fg-secondary">{t("noMedicines")}</p>
            ) : (
              <ul className="mt-3 grid gap-2">
                {medicines.slice(0, MEDICINES).map((m) => (
                  <li key={m.id}>
                    <Link
                      href={`${ROUTES.addRecord}?edit=${m.id}`}
                      className={`${card} block transition-colors hover:border-fg-muted`}
                    >
                      <span className="block font-semibold">{m.name}</span>
                      {(m.dose || m.schedule) && (
                        <span className="mt-1 block text-sm text-fg-secondary">
                          {[m.dose, m.schedule].filter(Boolean).join(" · ")}
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="notes">
            <h2 id="notes" className="kicker">
              {t("notes")}
            </h2>
            {notes.length === 0 ? (
              <p className="mt-3 text-fg-secondary">{t("noNotes")}</p>
            ) : (
              <ul className="mt-3 grid gap-2">
                {notes.map((n) => (
                  <li key={n.id}>
                    <Link
                      href={
                        n.kind === "symptom"
                          ? ROUTES.symptomById(n.id)
                          : `${ROUTES.addRecord}?edit=${n.id}`
                      }
                      className={`${card} block transition-colors hover:border-fg-muted`}
                    >
                      <span className="block font-semibold">{itemTitle(n)}</span>
                      <span className="mt-1 block text-sm text-fg-secondary">
                        {n.kind === "symptom" || n.kind === "note"
                          ? formatDate(n.date, locale)
                          : ""}
                        {n.kind === "symptom" && (
                          <span
                            className={`ml-3 font-mono text-xs ${n.urgency === "routine" ? "" : n.urgency === "soon" ? "text-status-warning" : "text-status-negative"}`}
                          >
                            {s(`urgency.${n.urgency}.chip`)}
                          </span>
                        )}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3">
              <Link href={addHref("note")} className={`${link} inline-flex min-h-11 items-center`}>
                {t("add.note")}
              </Link>
            </p>
          </section>
        </div>
      )}

      {hydrated && (
        <aside aria-labelledby="profile-card" className={`${soft} mt-10 max-w-xl`}>
          <h2 id="profile-card" className="text-lg font-semibold tracking-tight">
            {t("profile", { percent: profileStep.percent })}
          </h2>
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={profileStep.percent}
            aria-label={t("profileMeter")}
            className="mt-2 h-2 overflow-hidden rounded-full bg-border-subtle"
          >
            <div className="h-full bg-accent" style={{ width: `${profileStep.percent}%` }} />
          </div>
          <p className="mt-3">
            <Link href={ROUTES.profile} className={btnQuiet}>
              {profileStep.percent < 100 ? t("profileCta") : t("profileOpen")}
            </Link>
          </p>
        </aside>
      )}

      <p className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-1">
        <Link href={ROUTES.records} className={`${link} inline-flex min-h-11 items-center`}>
          {t("all")}
        </Link>
        <Link href={addHref("medication")} className={`${link} inline-flex min-h-11 items-center`}>
          {t("add.medication")}
        </Link>
        <Link href={addHref("appointment")} className={`${link} inline-flex min-h-11 items-center`}>
          {t("add.appointment")}
        </Link>
        <Link href={ROUTES.card} className={`${link} inline-flex min-h-11 items-center`}>
          {t("card")}
        </Link>
      </p>
    </main>
  );
}
