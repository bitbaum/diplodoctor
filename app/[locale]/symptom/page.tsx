"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { SymptomFacts, SymptomResult } from "@/components/SymptomResult";
import { TextBox } from "@/components/TextBox";
import { btnPrimary, btnQuiet, eyebrow, lead, link, pageTitle, shell } from "@/components/ui";
import { Link, useRouter } from "@/i18n/navigation";
import { personalContext } from "@/lib/file-context";
import { specialtyForSymptom } from "@/lib/care";
import { newItemId, parseItem, type Symptom } from "@/lib/health-item";
import { applyRedactions, assignTokens, findPersonalData, mapStrings, restore } from "@/lib/redact";
import { formatDate } from "@/lib/report";
import { API, ROUTES } from "@/lib/routes";
import {
  deleteItem,
  saveItem,
  useHydrated,
  useItems,
  useOwnModel,
  useOwnWords,
  useProfile,
} from "@/lib/store";
import { MAX_SAID, saidText, type SymptomReading } from "@/lib/symptom";

/** Only these say anything but "our side": a rate limit waits, an unreadable reply may be reworded. */
const KNOWN = new Set(["unreadable"]);

/**
 * Tell us what's wrong: said or typed in the person's own words, read into a
 * structure, triaged, and saved to the file with one button. With ?id= it
 * shows a saved symptom, read-only.
 */
export default function SymptomPage() {
  const id = useSearchParams().get("id");
  return id ? <Saved id={id} /> : <CheckIn />;
}

function CheckIn() {
  const t = useTranslations("Symptom");
  const locale = useLocale();
  const ownModel = useOwnModel();
  const ownWords = useOwnWords();
  const items = useItems();
  const profile = useProfile();
  const [said, setSaid] = useState("");
  // The form folds away once there is a result, so the result is what is on screen.
  const [editing, setEditing] = useState(true);
  const [saved, setSaved] = useState(false);
  const resultRef = useRef<HTMLElement>(null);
  const [answers, setAnswers] = useState<{ question: string; answer: string }[]>([]);
  const [draft, setDraft] = useState<string[]>([]);
  const [reading, setReading] = useState<SymptomReading | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  // One id and one creation time per visit: saving twice is saving once.
  const [identity] = useState(() => ({ id: newItemId(), createdAt: new Date().toISOString() }));

  async function run(nextAnswers: { question: string; answer: string }[]) {
    const text = said.trim();
    if (!text || busy) return;
    setBusy(true);
    setFailure(null);
    // One set of placeholders for the words and the answers, as in Ask.
    const background = personalContext(items, profile);
    const all = [text, ...nextAnswers.map((a) => a.answer), background].join("\n");
    const redactions = assignTokens(findPersonalData(all, ownWords));
    try {
      const res = await fetch(API.symptom, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          said: applyRedactions(text, redactions),
          answers: nextAnswers.map((a) => ({
            question: a.question,
            answer: applyRedactions(a.answer, redactions),
          })),
          today: new Date().toISOString().slice(0, 10),
          context: background ? applyRedactions(background, redactions).slice(0, 1500) : undefined,
          locale,
          byok: ownModel ?? undefined,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        reading?: SymptomReading;
        error?: string;
      };
      if (!res.ok || !body.reading) {
        const code = body.error ?? "";
        return setFailure(res.status === 429 ? "rate" : KNOWN.has(code) ? code : "server");
      }
      // The real words go back in here, on the device.
      setReading(mapStrings(body.reading, (s) => restore(s, redactions)));
      setAnswers(nextAnswers);
      setDraft([]);
      setEditing(false);
      setSaved(false);
    } catch {
      setFailure("server");
    } finally {
      setBusy(false);
    }
  }

  function update() {
    if (!reading) return;
    const given = reading.followUps
      .map((question, i) => ({ question, answer: (draft[i] ?? "").trim() }))
      .filter((a) => a.answer);
    if (given.length) void run([...answers, ...given].slice(-3));
  }

  function save() {
    if (!reading) return;
    const fields = { ...reading, followUps: undefined };
    const today = new Date().toISOString().slice(0, 10);
    const item = parseItem({
      ...identity,
      kind: "symptom",
      date: today,
      said: saidText({ said: said.trim(), answers }).slice(0, MAX_SAID),
      ...fields,
    });
    if (!item) return setFailure("server");
    saveItem(item);
    setSaved(true);
  }

  // A new result takes the screen: scrolled to, and focused so a screen reader
  // reads it; an urgent one first of all.
  useEffect(() => {
    if (!reading || editing) return;
    const el = resultRef.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
  }, [reading, editing]);

  const emergency = reading?.urgency === "emergency";
  const careTarget = reading ? specialtyForSymptom(reading.bodyPart, reading.urgency) : "gp";

  return (
    <main className={`${shell} py-8 sm:py-12`}>
      <h1 className={pageTitle}>{t("title")}</h1>
      {!reading && <p className={lead}>{t("lead")}</p>}

      {reading && !editing ? (
        <div className="card-soft mt-6 flex max-w-3xl items-start justify-between gap-4">
          <div>
            <p className={eyebrow}>{t("yourWords")}</p>
            <p className="mt-1 line-clamp-3 leading-relaxed">{said}</p>
          </div>
          <button type="button" onClick={() => setEditing(true)} className={`${btnQuiet} shrink-0`}>
            {t("edit")}
          </button>
        </div>
      ) : (
        <form
          className="mt-6 grid max-w-3xl gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void run(answers);
          }}
        >
          <TextBox
            id="said"
            label={t("label")}
            rows={6}
            maxLength={MAX_SAID}
            value={said}
            onValueChange={setSaid}
            placeholder={t("placeholder")}
          />
          <p className="text-sm text-fg-secondary">{t("speechNote")}</p>
          <div>
            <button
              type="submit"
              disabled={busy || !said.trim()}
              className={`${btnPrimary} w-full sm:w-auto`}
            >
              {busy ? t("checking") : t("check")}
            </button>
          </div>
        </form>
      )}

      {failure && (
        <div
          role="alert"
          className="mt-6 max-w-3xl rounded-control border border-accent px-4 py-3 text-base"
        >
          <p>{t(`errors.${failure as "server" | "rate" | "unreadable"}`)}</p>
          {failure !== "rate" && (
            <p className="mt-2 flex flex-wrap items-center gap-x-5">
              {/* The same words go again: nothing to retype or record. */}
              <button
                type="button"
                className={btnQuiet}
                disabled={busy}
                onClick={() => void run(answers)}
              >
                {busy ? t("checking") : t("retry")}
              </button>
              {failure === "server" && (
                <Link
                  href={ROUTES.ownModel}
                  className={`${link} inline-flex min-h-11 items-center`}
                >
                  {t("useOwn")}
                </Link>
              )}
            </p>
          )}
        </div>
      )}

      {reading && !editing && (
        <section
          ref={resultRef}
          tabIndex={-1}
          aria-live={emergency ? "assertive" : "polite"}
          aria-label={t("result")}
          className="mt-6 grid max-w-3xl gap-5 scroll-mt-20 outline-none"
        >
          {/* What was understood comes first; the prose follows. An emergency still leads. */}
          {!emergency && <SymptomFacts facts={reading} />}
          <SymptomResult
            urgency={reading.urgency}
            answer={reading.answer}
            nextStep={reading.nextStep}
          />
          {emergency && <SymptomFacts facts={reading} />}

          {!emergency && reading.followUps.length > 0 && (
            <div className="grid gap-4">
              <p className={eyebrow}>{t("followUps")}</p>
              {reading.followUps.map((question, i) => (
                <TextBox
                  key={question}
                  id={`follow-${i}`}
                  label={question}
                  rows={2}
                  maxLength={500}
                  value={draft[i] ?? ""}
                  onValueChange={(v) => setDraft((d) => Object.assign([...d], { [i]: v }))}
                />
              ))}
              <div>
                <button
                  type="button"
                  onClick={update}
                  disabled={busy || draft.every((d) => !d?.trim())}
                  className={`${btnQuiet} disabled:opacity-60`}
                >
                  {busy ? t("checking") : t("update")}
                </button>
              </div>
            </div>
          )}

          {/* The next step is the one primary button: call, or find care. */}
          <div className="grid gap-3 sm:flex sm:flex-wrap sm:items-center">
            {emergency ? (
              <>
                <a href="tel:144" className={btnPrimary}>
                  {t("call144")}
                </a>
                <a href="tel:112" className={btnQuiet}>
                  {t("call112")}
                </a>
                <Link href={ROUTES.careFor("emergency")} className={btnQuiet}>
                  {t("nextCare.emergency")}
                </Link>
              </>
            ) : (
              <Link href={ROUTES.careFor(careTarget)} className={btnPrimary}>
                {t(`nextCare.${careTarget === "hand" ? "hand" : "gp"}`)}
              </Link>
            )}
            {!saved && (
              <button type="button" onClick={save} disabled={busy} className={btnQuiet}>
                {t("save")}
              </button>
            )}
          </div>

          {saved && (
            <div role="status" className="flex flex-wrap items-center gap-x-5 gap-y-1">
              <p className="font-semibold text-status-positive">
                <span aria-hidden="true">✓ </span>
                {t("saved")}
              </p>
              <Link
                href={ROUTES.symptomById(identity.id)}
                className={`${link} inline-flex min-h-11 items-center`}
              >
                {t("openRecord")}
              </Link>
              {!emergency && (
                <Link
                  href={ROUTES.careFor(careTarget)}
                  className={`${link} inline-flex min-h-11 items-center`}
                >
                  {t("findCare")}
                </Link>
              )}
            </div>
          )}
        </section>
      )}
    </main>
  );
}

function Saved({ id }: { id: string }) {
  const t = useTranslations("Symptom");
  const locale = useLocale();
  const router = useRouter();
  const items = useItems();
  const hydrated = useHydrated();
  const item = useMemo(
    () => items.find((i): i is Symptom => i.kind === "symptom" && i.id === id),
    [items, id],
  );

  if (!item) {
    return hydrated ? (
      <main className={`${shell} py-16`}>
        <p className="text-fg-secondary">{t("notFound")}</p>
        <p className="mt-4">
          <Link href={ROUTES.today} className={`${link} inline-flex min-h-11 items-center`}>
            {t("back")}
          </Link>
        </p>
      </main>
    ) : null;
  }

  const careTarget = specialtyForSymptom(item.bodyPart, item.urgency);

  return (
    <main className={`${shell} py-8 sm:py-12`}>
      <p className="text-sm text-fg-secondary">{formatDate(item.date, locale)}</p>
      <h1 className={`${pageTitle} mt-1`}>{t("savedTitle")}</h1>
      <div className="mt-8 grid max-w-3xl gap-6">
        {item.urgency !== "emergency" && <SymptomFacts facts={item} />}
        <SymptomResult urgency={item.urgency} answer={item.answer} nextStep={item.nextStep} />
        {item.urgency === "emergency" && <SymptomFacts facts={item} />}
        <div>
          <p className={eyebrow}>{t("yourWords")}</p>
          <blockquote className="mt-1 border-l-2 border-border pl-4 leading-relaxed">
            {item.said}
          </blockquote>
        </div>
        <div className="grid gap-3 sm:flex sm:flex-wrap sm:items-center">
          {item.urgency === "emergency" ? (
            <a href="tel:144" className={btnPrimary}>
              {t("call144")}
            </a>
          ) : (
            <Link href={ROUTES.careFor(careTarget)} className={btnPrimary}>
              {t(`nextCare.${careTarget === "hand" ? "hand" : "gp"}`)}
            </Link>
          )}
          <Link href={ROUTES.today} className={btnQuiet}>
            {t("back")}
          </Link>
          <button
            type="button"
            onClick={() => {
              if (!window.confirm(t("confirmDelete"))) return;
              deleteItem(item.id);
              router.push(ROUTES.today);
            }}
            className={`${link} ml-auto min-h-11 px-2`}
          >
            {t("delete")}
          </button>
        </div>
      </div>
    </main>
  );
}
