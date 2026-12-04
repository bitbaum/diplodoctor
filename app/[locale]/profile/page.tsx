"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import {
  btnPrimary,
  btnQuiet,
  chip,
  field,
  label,
  lead,
  link,
  pageTitle,
  shell,
} from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { ROUTES } from "@/lib/routes";
import { INSURANCE_MODELS } from "@/lib/care";
import {
  CANTONS,
  PROFILE_LANGUAGES,
  SEXES,
  completeness,
  isOptionalField,
  parseProfile,
  type Profile,
  type ProfileField,
} from "@/lib/profile";
import { saveProfile, useHydrated, useProfile } from "@/lib/store";

type Draft = {
  birthYear: string;
  sex: string;
  heightCm: string;
  insuranceModel: string;
  postcode: string;
  canton: string;
  languages: string[];
  emergencyContact: string;
};

const toDraft = (p: Profile): Draft => ({
  birthYear: p.birthYear?.toString() ?? "",
  sex: p.sex ?? "",
  heightCm: p.heightCm?.toString() ?? "",
  insuranceModel: p.insuranceModel ?? "",
  postcode: p.postcode ?? "",
  canton: p.canton ?? "",
  languages: p.languages ?? [],
  emergencyContact: p.emergencyContact ?? "",
});

/** What was typed as a profile: whatever is not valid yet is simply not there yet. */
const fromDraft = (d: Draft): Profile =>
  parseProfile({
    birthYear: /^\d{4}$/.test(d.birthYear) ? Number(d.birthYear) : undefined,
    sex: d.sex || undefined,
    heightCm: d.heightCm ? Number(d.heightCm.replace(",", ".")) : undefined,
    insuranceModel: d.insuranceModel || undefined,
    postcode: d.postcode || undefined,
    canton: d.canton || undefined,
    languages: d.languages,
    emergencyContact: d.emergencyContact || undefined,
  });

/**
 * A small profile, kept on this device. It saves as you type, so there is no
 * Save button; the one button is "Next: add …", which takes you to the next
 * empty field. Each field says where it is used.
 */
export default function ProfilePage() {
  const hydrated = useHydrated();
  const profile = useProfile();
  return (
    <main className={`${shell} py-8 sm:py-12`}>{hydrated ? <Form initial={profile} /> : null}</main>
  );
}

function Form({ initial }: { initial: Profile }) {
  const t = useTranslations("Profile");
  const [draft, setDraft] = useState(() => toDraft(initial));
  const profile = fromDraft(draft);
  const { done, total, percent, next } = completeness(profile);
  const [saved, setSaved] = useState(false);

  // "Saved" shows after a change and fades back out, so it is clear nothing is left to press.
  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(false), 2500);
    return () => clearTimeout(timer);
  }, [saved, draft]);

  function set<K extends keyof Draft>(key: K, value: Draft[K]) {
    const nextDraft = { ...draft, [key]: value };
    setDraft(nextDraft);
    saveProfile(fromDraft(nextDraft));
    setSaved(true);
  }

  const row = (key: ProfileField, children: React.ReactNode, note?: string) => (
    <div>
      <label htmlFor={`p-${key}`} className={label}>
        {t(`fields.${key}`)}
      </label>
      <div className="mt-1">{children}</div>
      {(note || isOptionalField(key)) && (
        <p className="mt-1 text-sm text-fg-secondary">
          {[note, isOptionalField(key) ? t("optional") : undefined].filter(Boolean).join(" ")}
        </p>
      )}
    </div>
  );

  return (
    <>
      <h1 className={pageTitle}>{t("title")}</h1>
      <p className={lead}>{t("lead")}</p>

      <div className="card-soft mt-6 max-w-xl">
        <div className="flex items-baseline justify-between gap-3">
          <p className="font-semibold">{t("meter", { done, total })}</p>
          <p className="font-mono text-sm text-fg-secondary">{percent}%</p>
        </div>
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          aria-label={t("meterLabel")}
          className="mt-2 h-2 overflow-hidden rounded-full bg-border-subtle"
        >
          <div className="h-full bg-accent transition-[width]" style={{ width: `${percent}%` }} />
        </div>
        {next && (
          <p className="mt-4">
            <button
              type="button"
              className={btnPrimary}
              onClick={() => {
                const el = document.getElementById(
                  next === "languages" ? "p-languages-first" : `p-${next}`,
                );
                el?.scrollIntoView({ block: "center", behavior: "smooth" });
                el?.focus({ preventScroll: true });
              }}
            >
              {t("next", { field: t(`fields.${next}`) })}
            </button>
          </p>
        )}
      </div>

      <p role="status" aria-live="polite" className="mt-4 h-6 text-sm text-status-positive">
        {saved && (
          <>
            <span aria-hidden="true">✓ </span>
            {t("saved")}
          </>
        )}
      </p>

      <div className="mt-4 grid max-w-xl gap-6 min-[900px]:max-w-4xl min-[900px]:grid-cols-2">
        {row(
          "birthYear",
          <input
            id="p-birthYear"
            className={field}
            inputMode="numeric"
            maxLength={4}
            placeholder="1980"
            value={draft.birthYear}
            onChange={(e) => set("birthYear", e.target.value.replace(/\D/g, ""))}
          />,
        )}
        {row(
          "sex",
          <select
            id="p-sex"
            className={field}
            value={draft.sex}
            onChange={(e) => set("sex", e.target.value)}
          >
            <option value="" />
            {SEXES.map((s) => (
              <option key={s} value={s}>
                {t(`sex.${s}`)}
              </option>
            ))}
          </select>,
        )}
        {row(
          "heightCm",
          <input
            id="p-heightCm"
            className={field}
            inputMode="decimal"
            placeholder="170"
            value={draft.heightCm}
            onChange={(e) => set("heightCm", e.target.value)}
          />,
          t("heightNote"),
        )}
        {row(
          "insuranceModel",
          <select
            id="p-insuranceModel"
            className={field}
            value={draft.insuranceModel}
            onChange={(e) => set("insuranceModel", e.target.value)}
          >
            <option value="" />
            {INSURANCE_MODELS.map((m) => (
              <option key={m} value={m}>
                {t(`insurance.${m}`)}
              </option>
            ))}
          </select>,
          t("insuranceNote"),
        )}
        {row(
          "postcode",
          <input
            id="p-postcode"
            className={field}
            autoComplete="postal-code"
            maxLength={10}
            value={draft.postcode}
            onChange={(e) => set("postcode", e.target.value)}
          />,
          t("postcodeNote"),
        )}
        {row(
          "canton",
          <select
            id="p-canton"
            className={field}
            value={draft.canton}
            onChange={(e) => set("canton", e.target.value)}
          >
            <option value="" />
            {CANTONS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>,
        )}
        <div className="min-[900px]:col-span-2">
          <p id="p-languages" className={label}>
            {t("fields.languages")}
          </p>
          <div className="mt-1 flex flex-wrap gap-2" role="group" aria-labelledby="p-languages">
            {PROFILE_LANGUAGES.map((l, i) => (
              <button
                key={l}
                type="button"
                id={i === 0 ? "p-languages-first" : undefined}
                className={chip}
                aria-pressed={draft.languages.includes(l)}
                onClick={() =>
                  set(
                    "languages",
                    draft.languages.includes(l)
                      ? draft.languages.filter((x) => x !== l)
                      : [...draft.languages, l],
                  )
                }
              >
                {t(`languages.${l}`)}
              </button>
            ))}
          </div>
          <p className="mt-1 text-sm text-fg-secondary">{t("optional")}</p>
        </div>
        {row(
          "emergencyContact",
          <input
            id="p-emergencyContact"
            className={field}
            maxLength={160}
            value={draft.emergencyContact}
            onChange={(e) => set("emergencyContact", e.target.value)}
          />,
          t("emergencyNote"),
        )}
      </div>

      <p className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2">
        <Link href={ROUTES.care} className={btnQuiet}>
          {t("findCare")}
        </Link>
        <button
          type="button"
          className={`${link} min-h-11`}
          onClick={() => {
            if (!window.confirm(t("confirmClear"))) return;
            setDraft(toDraft({}));
            saveProfile({});
          }}
        >
          {t("clear")}
        </button>
      </p>
    </>
  );
}
