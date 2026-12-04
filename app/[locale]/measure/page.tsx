"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { TrendChart } from "@/components/TrendChart";
import { btnPrimary, btnQuiet, chip, field, label, link, pageTitle, shell } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { MEASURE_TYPES, newItemId, parseItem, type MeasureType } from "@/lib/health-item";
import {
  SCHEDULES,
  formatMeasurement,
  localNowMs,
  localStamp,
  measurementFlag,
  ofType,
  reminderKey,
  trendSeries,
  unitOf,
  validateMeasurement,
  type Schedule,
} from "@/lib/measurement";
import { ROUTES } from "@/lib/routes";
import { deleteItem, saveItem, saveReminder, useItems, useReminders } from "@/lib/store";
import { formatDate } from "@/lib/report";

const isType = (v: string | null): v is MeasureType =>
  (MEASURE_TYPES as readonly string[]).includes(v ?? "");

/**
 * Log a measurement in a few seconds: pick what, type the number, Save. Below
 * it, the last value and a trend for what was picked. Everything stays in this
 * browser with the rest of the file. A value outside the general adult range
 * is marked by arithmetic, as in a report, and is information, not a diagnosis.
 */
export default function MeasurePage() {
  const asked = useSearchParams().get("type");
  const [type, setType] = useState<MeasureType>(isType(asked) ? asked : "weight");
  return <Logger key={type} type={type} onType={setType} />;
}

function Logger({ type, onType }: { type: MeasureType; onType: (t: MeasureType) => void }) {
  const t = useTranslations("Measure");
  const locale = useLocale();
  const items = useItems();
  const reminders = useReminders();
  const [value, setValue] = useState("");
  const [value2, setValue2] = useState("");
  const [pulse, setPulse] = useState("");
  const [name, setName] = useState("");
  const [unit, setUnit] = useState("");
  const [at, setAt] = useState<string | null>(null);
  const [error, setError] = useState<{ error: string; field: string } | null>(null);
  const [saved, setSaved] = useState<{
    flag: "low" | "high" | "normal" | null;
    text: string;
  } | null>(null);
  const [days, setDays] = useState<30 | 90>(30);

  const list = useMemo(() => ofType(items, type, name.trim() || undefined), [items, type, name]);
  const points = trendSeries(list, days, localNowMs());
  const latest = list.at(-1);
  const shownUnit = unitOf(type, unit.trim() || latest?.unit);
  const rKey = reminderKey(type, name.trim());
  const schedule: Schedule = reminders[rKey] ?? "none";

  function save() {
    const checked = validateMeasurement({ mtype: type, value, value2, pulse, label: name, unit });
    if (!checked.ok) return setError({ error: checked.error, field: checked.field });
    const item = parseItem({
      id: newItemId(),
      createdAt: new Date().toISOString(),
      kind: "measurement",
      mtype: type,
      ...checked.fields,
      takenAt: at ?? localStamp(),
    });
    if (!item || item.kind !== "measurement")
      return setError({ error: "implausible", field: "value" });
    saveItem(item);
    setError(null);
    setSaved({
      flag: measurementFlag(type, item.value, item.value2),
      text: formatMeasurement(item, locale, t("pulse")),
    });
  }

  function another() {
    setValue("");
    setValue2("");
    setPulse("");
    setAt(null);
    setSaved(null);
  }

  const big = `${field} !min-h-16 text-3xl font-semibold tabular`;
  const bad = (f: string) =>
    error?.field === f ? { "aria-invalid": true, "aria-describedby": "err" } : {};

  return (
    <main className={`${shell} py-8 sm:py-12`}>
      <h1 className={pageTitle}>{t("title")}</h1>

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label={t("what")}>
        {MEASURE_TYPES.map((m) => (
          <button
            key={m}
            type="button"
            className={chip}
            aria-pressed={m === type}
            onClick={() => onType(m)}
          >
            {t(`types.${m}`)}
          </button>
        ))}
      </div>

      {saved ? (
        <div role="status" className="card-soft mt-6 max-w-xl">
          <p className="text-lg font-semibold text-status-positive">
            <span aria-hidden="true">✓ </span>
            {t("saved")} <span className="tabular text-fg-primary">{saved.text}</span>
          </p>
          {saved.flag && saved.flag !== "normal" && (
            <p className="mt-2 text-status-warning">
              <strong>{t(`flag.${saved.flag}`)}</strong> · {t("flagNote")}
            </p>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" className={btnPrimary} onClick={another}>
              {t("another")}
            </button>
            <Link href={ROUTES.today} className={btnQuiet}>
              {t("seeToday")}
            </Link>
            {saved.flag && saved.flag !== "normal" && (
              <Link href={ROUTES.careFor("gp")} className={btnQuiet}>
                {t("findCare")}
              </Link>
            )}
          </div>
        </div>
      ) : (
        <form
          className="mt-6 grid max-w-xl gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
          noValidate
        >
          {type === "other" && (
            <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
              <div>
                <label htmlFor="m-name" className={label}>
                  {t("name")}
                </label>
                <input
                  id="m-name"
                  className={`${field} mt-1`}
                  value={name}
                  maxLength={60}
                  onChange={(e) => setName(e.target.value)}
                  {...bad("label")}
                />
              </div>
              <div>
                <label htmlFor="m-unit" className={label}>
                  {t("unit")}
                </label>
                <input
                  id="m-unit"
                  className={`${field} mt-1`}
                  value={unit}
                  maxLength={20}
                  onChange={(e) => setUnit(e.target.value)}
                />
              </div>
            </div>
          )}

          <div className={type === "bp" ? "grid grid-cols-2 gap-3" : ""}>
            <div>
              <label htmlFor="m-value" className={label}>
                {type === "bp" ? t("systolic") : t(`types.${type}`)}
                {shownUnit && type !== "bp" && <span className="font-normal"> ({shownUnit})</span>}
              </label>
              <input
                id="m-value"
                inputMode="decimal"
                autoComplete="off"
                className={`${big} mt-1`}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                {...bad("value")}
              />
            </div>
            {type === "bp" && (
              <div>
                <label htmlFor="m-value2" className={label}>
                  {t("diastolic")}
                </label>
                <input
                  id="m-value2"
                  inputMode="decimal"
                  autoComplete="off"
                  className={`${big} mt-1`}
                  value={value2}
                  onChange={(e) => setValue2(e.target.value)}
                  {...bad("value2")}
                />
              </div>
            )}
          </div>
          {type === "bp" && (
            <div>
              <label htmlFor="m-pulse" className={label}>
                {t("pulseLabel")}
              </label>
              <input
                id="m-pulse"
                inputMode="numeric"
                autoComplete="off"
                className={`${field} mt-1 max-w-40`}
                value={pulse}
                onChange={(e) => setPulse(e.target.value)}
                {...bad("pulse")}
              />
            </div>
          )}

          {error && (
            <p id="err" role="alert" className="text-status-negative">
              {t(`errors.${error.error as "required" | "implausible" | "bp_order"}`)}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <button type="submit" className={btnPrimary}>
              {t("save")}
            </button>
            {at === null ? (
              <button
                type="button"
                className={`${link} min-h-11`}
                onClick={() => setAt(localStamp())}
              >
                {t("now")}
              </button>
            ) : (
              <input
                type="datetime-local"
                aria-label={t("when")}
                className={`${field} max-w-64`}
                value={at}
                max={localStamp()}
                onChange={(e) => setAt(e.target.value || localStamp())}
              />
            )}
          </div>
        </form>
      )}

      <section className="mt-12" aria-labelledby="trend">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="trend" className="text-xl font-semibold tracking-tight">
            {t("trend")}
          </h2>
          <div className="flex gap-2" role="group" aria-label={t("period")}>
            {([30, 90] as const).map((d) => (
              <button
                key={d}
                type="button"
                className={chip}
                aria-pressed={days === d}
                onClick={() => setDays(d)}
              >
                {t("days", { days: d })}
              </button>
            ))}
          </div>
        </div>
        {latest ? (
          <>
            <p className="mt-3 text-base text-fg-secondary">
              {t("latest")}:{" "}
              <span className="tabular text-2xl font-semibold text-fg-primary">
                {formatMeasurement(latest, locale, t("pulse"))}
              </span>{" "}
              · {formatDate(latest.takenAt.slice(0, 10), locale)}
            </p>
            {list.length < 2 ? (
              <p className="mt-3 text-fg-secondary">{t("logAgain")}</p>
            ) : points.length > 0 ? (
              <div className="mt-3 max-w-2xl">
                <TrendChart
                  points={points}
                  locale={locale}
                  unit={type === "bp" ? "mmHg" : shownUnit}
                  legend={
                    type === "bp"
                      ? { first: t("systolicShort"), second: t("diastolicShort") }
                      : undefined
                  }
                  label={t("chartLabel", {
                    name: type === "other" ? name || t("types.other") : t(`types.${type}`),
                    count: points.length,
                    days,
                  })}
                />
              </div>
            ) : (
              <p className="mt-3 text-fg-secondary">{t("noneInPeriod", { days })}</p>
            )}
          </>
        ) : (
          <p className="mt-3 text-fg-secondary">{t("none")}</p>
        )}

        <div className="mt-6 max-w-xl">
          <label htmlFor="reminder" className={label}>
            {t("reminder")}
          </label>
          <select
            id="reminder"
            className={`${field} mt-1`}
            value={schedule}
            onChange={(e) => saveReminder(rKey, e.target.value as Schedule)}
          >
            {SCHEDULES.map((s) => (
              <option key={s} value={s}>
                {t(`schedule.${s}`)}
              </option>
            ))}
          </select>
          <p className="mt-1 text-sm text-fg-secondary">{t("reminderNote")}</p>
        </div>

        {list.length > 0 && (
          <ul className="mt-6 max-w-xl divide-y divide-border-subtle border-y border-border-subtle">
            {list
              .toReversed()
              .slice(0, 8)
              .map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-3 py-1">
                  <span>
                    <span className="tabular font-semibold">
                      {formatMeasurement(m, locale, t("pulse"))}
                    </span>
                    <span className="ml-3 text-sm text-fg-secondary">
                      {formatDate(m.takenAt.slice(0, 10), locale)}
                    </span>
                  </span>
                  <button
                    type="button"
                    className={`${link} min-h-11 px-2 text-sm`}
                    onClick={() => {
                      if (window.confirm(t("confirmDelete"))) deleteItem(m.id);
                    }}
                  >
                    {t("delete")}
                  </button>
                </li>
              ))}
          </ul>
        )}
      </section>
    </main>
  );
}
