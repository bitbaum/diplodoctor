"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { SymptomResult } from "@/components/SymptomResult";
import { TextBox } from "@/components/TextBox";
import { btnPrimary, btnQuiet, eyebrow, link, shell } from "@/components/ui";
import { Link, useRouter } from "@/i18n/navigation";
import { newItemId, parseItem, type Symptom } from "@/lib/health-item";
import { applyRedactions, assignTokens, findPersonalData, mapStrings, restore } from "@/lib/redact";
import { formatDate } from "@/lib/report";
import { API, ROUTES } from "@/lib/routes";
import { deleteItem, saveItem, useHydrated, useItems, useOwnModel, useOwnWords } from "@/lib/store";
import { MAX_SAID, saidText, type SymptomReading } from "@/lib/symptom";

const ERRORS = new Set(["not_configured", "busy", "unreadable"]);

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
  const router = useRouter();
  const ownModel = useOwnModel();
  const ownWords = useOwnWords();
  const [said, setSaid] = useState("");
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
    const all = [text, ...nextAnswers.map((a) => a.answer)].join("\n");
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
        return setFailure(res.status === 429 ? "rate" : ERRORS.has(code) ? code : "generic");
      }
      // The real words go back in here, on the device.
      setReading(mapStrings(body.reading, (s) => restore(s, redactions)));
      setAnswers(nextAnswers);
      setDraft([]);
    } catch {
      setFailure("generic");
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
    if (!item) return setFailure("generic");
    saveItem(item);
    router.replace(ROUTES.today);
  }

  return (
    <main className={`${shell} py-10 sm:py-14`}>
      <h1 className="headline text-4xl sm:text-5xl">{t("title")}</h1>
      <p className="mt-3 max-w-prose leading-relaxed text-fg-secondary">{t("lead")}</p>

      <form
        className="mt-8 grid max-w-3xl gap-4"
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
        <p className="text-xs text-fg-secondary">{t("speechNote")}</p>
        <div>
          <button
            type="submit"
            disabled={busy || !said.trim()}
            className={`${reading ? btnQuiet : btnPrimary} disabled:opacity-60`}
          >
            {busy ? t("checking") : t("check")}
          </button>
        </div>
      </form>

      {failure && (
        <div
          role="alert"
          className="mt-6 max-w-3xl rounded-control border border-accent px-4 py-3 text-sm"
        >
          <p>{t(`errors.${failure}`)}</p>
          {(failure === "not_configured" || failure === "busy") && (
            <Link href={ROUTES.ownModel} className={`${link} inline-flex min-h-11 items-center`}>
              {t("useOwn")}
            </Link>
          )}
        </div>
      )}

      {reading && (
        <section aria-live="polite" className="mt-10 grid max-w-3xl gap-6">
          <SymptomResult
            urgency={reading.urgency}
            answer={reading.answer}
            nextStep={reading.nextStep}
          />

          {reading.followUps.length > 0 && (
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
                  {t("update")}
                </button>
              </div>
            </div>
          )}

          <div>
            <button type="button" onClick={save} disabled={busy} className={btnPrimary}>
              {t("save")}
            </button>
          </div>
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

  const facts: [string, string | undefined][] = [
    [
      t("facts.where"),
      [item.bodyPart, item.side && t(`side.${item.side}`)].filter(Boolean).join(", "),
    ],
    [t("facts.duration"), item.duration],
    [t("facts.mechanism"), item.mechanism],
    [t("facts.lost"), item.functionLost.join(", ")],
  ];

  return (
    <main className={`${shell} py-10 sm:py-14`}>
      <p className="text-sm text-fg-secondary">{formatDate(item.date, locale)}</p>
      <h1 className="headline mt-1 text-4xl sm:text-5xl">{t("savedTitle")}</h1>
      <div className="mt-8 grid max-w-3xl gap-6">
        <blockquote className="border-l-2 border-border pl-4 leading-relaxed">
          {item.said}
        </blockquote>
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
          {facts
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="font-semibold text-fg-secondary">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
        </dl>
        <SymptomResult urgency={item.urgency} answer={item.answer} nextStep={item.nextStep} />
        <div className="flex flex-wrap items-center gap-3">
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
