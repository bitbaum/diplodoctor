"use client";

import { byokLabel } from "@bitbaum/ai-kit/byok";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { PhotoRedactor } from "@/components/PhotoRedactor";
import { btnPrimary, btnQuiet, card, field, label, link, shell } from "@/components/ui";
import { TextBox } from "@/components/TextBox";
import { Link, useRouter } from "@/i18n/navigation";
import { localeEnglishNames, toLocale } from "@/i18n/routing";
import { MAX_PAGES } from "@/lib/analyze-limits";
import { newId, type ReportFile } from "@/lib/report";
import { API, ROUTES } from "@/lib/routes";
import { shrinkImage, type ShrunkImage } from "@/lib/shrink-image";
import { applyRedactions, assignTokens, findPersonalData, mapStrings, restore } from "@/lib/redact";
import { saveReport, saveOwnWords, useHydrated, useOwnModel, useOwnWords } from "@/lib/store";

/** Sent to the model by English name; shown to the reader in their language. */
const LANGUAGES = ["English", "German", "French", "Italian", "Spanish"] as const;
type Language = (typeof LANGUAGES)[number];

/**
 * What each failure offers as a way past it. Fleet rule "no dead ends":
 * anything that stops someone shows the way forward on the same screen. The
 * words themselves are in the message catalogue under `NewReport.errors`.
 */
const WAYS_OUT: Record<string, { ownModel?: boolean; byHand?: boolean }> = {
  not_configured: { ownModel: true, byHand: true },
  busy: { ownModel: true, byHand: true },
  busy_own: { ownModel: true },
  no_vision: { ownModel: true },
  rate_limited: { ownModel: true, byHand: true },
  bad_own_model: { ownModel: true },
  unreadable_analysis: { ownModel: true },
  empty: {},
  bad_image: {},
  too_many_pages: {},
  offline: {},
  unknown: {},
};
type ErrorCode = keyof typeof WAYS_OUT;
/** Our side, or the network: the same words for all of them, and Retry resends what is on screen. */
const OUR_SIDE = new Set(["not_configured", "busy", "offline", "unknown"]);
/** Where trying again can help; the others need the person to change something first. */
const CAN_RETRY = new Set([...OUR_SIDE, "busy_own", "unreadable_analysis"]);

interface Page extends ShrunkImage {
  id: string;
  name: string;
  /** How many areas the reader has blacked out on it. */
  covered: number;
}

interface Availability {
  text: boolean;
  photo: boolean;
}

export default function NewReportPage() {
  const t = useTranslations("NewReport");
  const r = useTranslations("Redact");
  const locale = toLocale(useLocale());
  const router = useRouter();
  const ownModel = useOwnModel();
  const hydrated = useHydrated();
  const [text, setText] = useState("");
  const [pages, setPages] = useState<Page[]>([]);
  // The reader's own language is always asked for; this is what else they want.
  const [languages, setLanguages] = useState<Language[]>([localeEnglishNames[locale]]);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<ErrorCode | null>(null);
  const [manual, setManual] = useState(false);
  const [title, setTitle] = useState("");
  const [provider, setProvider] = useState("");
  const [collected, setCollected] = useState("");
  const [free, setFree] = useState<Availability | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  // Anonymisation is on unless the reader turns it off for this report.
  const [anonymise, setAnonymise] = useState(true);
  const savedWords = useOwnWords();
  const [wordsDraft, setWordsDraft] = useState<string | null>(null);
  const wordsText = wordsDraft ?? savedWords.join(", ");
  const ownWordList = useMemo(
    () =>
      wordsText
        .split(/[,;\n]/)
        .map((w) => w.trim())
        .filter((w) => w.length >= 2),
    [wordsText],
  );
  // Values the reader has chosen to send after all (a false find).
  const [keep, setKeep] = useState<Set<string>>(new Set());
  const found = useMemo(
    () => (anonymise ? findPersonalData(text, ownWordList) : []),
    [anonymise, text, ownWordList],
  );
  const redactions = useMemo(
    () => assignTokens(found.filter((f) => !keep.has(f.value))),
    [found, keep],
  );
  const sentText = useMemo(() => applyRedactions(text, redactions), [text, redactions]);

  // What the free models can do right now, asked once, so the page can say it
  // BEFORE someone adds a report. Unknown (offline) says nothing.
  useEffect(() => {
    let stale = false;
    fetch(API.health)
      .then((r) => r.json())
      .then((body: { analysis?: Availability }) => {
        if (!stale && body.analysis) setFree(body.analysis);
      })
      .catch(() => {});
    return () => {
      stale = true;
    };
  }, []);

  function fail(code: string) {
    const known: ErrorCode = code in WAYS_OUT ? code : "unknown";
    setFailure(known);
    if (WAYS_OUT[known]?.byHand) setManual(true);
  }

  async function addPages(files: FileList | null) {
    if (!files?.length) return;
    setFailure(null);
    const room = MAX_PAGES - pages.length;
    if (files.length > room) fail("too_many_pages");
    const added: Page[] = [];
    for (const file of Array.from(files).slice(0, Math.max(0, room))) {
      try {
        added.push({ ...(await shrinkImage(file)), id: newId(), name: file.name, covered: 0 });
      } catch {
        fail("bad_image");
      }
    }
    setPages((current) => [...current, ...added].slice(0, MAX_PAGES));
  }

  async function analyse(e?: React.FormEvent) {
    e?.preventDefault();
    setFailure(null);
    if (!text.trim() && pages.length === 0) return fail("empty");
    setBusy(true);
    try {
      const res = await fetch(API.analyze, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          // Only the anonymised text leaves the browser.
          text: sentText,
          languages,
          locale,
          byok: ownModel ?? undefined,
          images: pages.map(({ mediaType, data }) => ({ mediaType, data })),
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { report?: ReportFile; error?: string };
      if (!res.ok || !body.report) {
        return fail(body.error === "busy" && ownModel ? "busy_own" : (body.error ?? "unknown"));
      }
      // The real values go back in here, on the device, and the table of what
      // each placeholder stood for is kept with the report for later exports.
      const restored = { ...mapStrings(body.report, (s) => restore(s, redactions)), redactions };
      saveReport(restored);
      router.push(ROUTES.reportById(restored.id));
    } catch {
      fail("offline");
    } finally {
      setBusy(false);
    }
  }

  function fileByHand(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    const r: ReportFile = {
      version: 1,
      id: newId(),
      kind: "other",
      title: title.trim(),
      provider: provider.trim() || undefined,
      reference: undefined,
      collected: collected || undefined,
      reported: undefined,
      summary: "",
      results: [],
      terms: [],
      questions: [],
      followUps: [],
      notes: [],
      attention: "routine",
      attentionReason: undefined,
      texts: text.trim() ? [{ lang: "und", label: t("byHand.original"), text: text.trim() }] : [],
      redactions: [],
      createdAt: new Date().toISOString(),
    };
    saveReport(r);
    router.push(ROUTES.reportById(r.id));
  }

  const usingOwn = hydrated && ownModel;
  let modelLine: string;
  if (usingOwn) modelLine = t("modelOwn", { model: byokLabel(ownModel) });
  else if (free && !free.text) modelLine = t("modelOff");
  else if (free && !free.photo) modelLine = t("modelFreeNoPhoto");
  else modelLine = t("modelFree");

  const editingPage = pages.find((p) => p.id === editing);
  const editingIndex = pages.findIndex((p) => p.id === editing);

  return (
    <main className={`${shell} py-10 sm:py-14`}>
      {editingPage && (
        <PhotoRedactor
          image={editingPage}
          label={t("page", { n: editingIndex + 1 })}
          onCancel={() => setEditing(null)}
          onDone={(next, covered) => {
            setPages(
              pages.map((p) =>
                p.id === editingPage.id ? { ...p, ...next, covered: p.covered + covered } : p,
              ),
            );
            setEditing(null);
          }}
        />
      )}
      <h1 className="headline text-4xl sm:text-5xl">{t("title")}</h1>
      <p className="mt-3 max-w-prose leading-relaxed text-fg-secondary">{t("lead")}</p>
      <p className="mt-1">
        <Link href={ROUTES.sampleReport} className={`${link} inline-flex min-h-11 items-center`}>
          {t("example")}
        </Link>
      </p>

      <form onSubmit={analyse} className="mt-8 grid max-w-3xl gap-6">
        <TextBox
          id="text"
          label={t("textLabel")}
          rows={10}
          value={text}
          onValueChange={setText}
          placeholder={t("textPlaceholder")}
        />

        <div className="flex items-center gap-3 text-sm text-fg-tertiary">
          <span className="h-px flex-1 bg-border-subtle" />
          {t("or")}
          <span className="h-px flex-1 bg-border-subtle" />
        </div>

        <div>
          <label
            htmlFor="image"
            className="flex min-h-[4.5rem] cursor-pointer flex-col justify-center rounded-surface border border-dashed border-border px-5 py-4"
          >
            <span className="font-semibold text-fg-primary">{t("photoLabel")}</span>
            <span className="mt-0.5 text-sm text-fg-secondary">
              {t("photoHint", { max: MAX_PAGES })}
            </span>
          </label>
          <input
            id="image"
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            disabled={pages.length >= MAX_PAGES}
            onChange={(e) => {
              void addPages(e.target.files);
              e.target.value = "";
            }}
            className="sr-only"
          />
          {pages.length > 0 && (
            <>
              <p aria-live="polite" className="mt-3 text-sm">
                {t("pages", { count: pages.length })}
              </p>
              <ol className="mt-2 flex flex-wrap gap-2">
                {pages.map((page, i) => (
                  <li
                    key={page.id}
                    className="flex items-center gap-2 rounded-control border border-border-subtle bg-surface-raised pl-3 text-sm"
                  >
                    <span>
                      {t("page", { n: i + 1 })}
                      <span className="ml-2 text-xs text-fg-secondary">
                        {page.covered
                          ? r("coveredCount", { count: page.covered })
                          : r("notCovered")}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setEditing(page.id)}
                      className="inline-flex min-h-11 items-center px-2 text-sm font-medium underline decoration-border-subtle underline-offset-4 hover:decoration-fg-muted"
                    >
                      {r("cover")}
                    </button>
                    <button
                      type="button"
                      aria-label={t("removePage", { n: i + 1 })}
                      onClick={() => setPages(pages.filter((p) => p.id !== page.id))}
                      className="inline-flex min-h-11 min-w-11 items-center justify-center text-lg text-fg-secondary hover:text-fg-primary"
                    >
                      <span aria-hidden="true">&times;</span>
                    </button>
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>

        <fieldset>
          <legend className="text-sm font-medium">{t("languagesLegend")}</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {LANGUAGES.map((l) => {
              const on = languages.includes(l);
              return (
                <label
                  key={l}
                  className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-control border px-3.5 text-sm ${
                    on ? "border-fg-primary bg-surface-raised" : "border-border-subtle"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() =>
                      setLanguages(on ? languages.filter((x) => x !== l) : [...languages, l])
                    }
                    className="accent-[var(--color-accent)]"
                  />
                  {t(`lang.${l}`)}
                </label>
              );
            })}
          </div>
        </fieldset>

        <section aria-labelledby="privacy-title" className="card-soft grid gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="max-w-prose">
              <h2 id="privacy-title" className="text-lg font-semibold tracking-tight">
                {r("title")}
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-fg-secondary">{r("lead")}</p>
              <p className="mt-1 text-sm text-fg-secondary">
                {modelLine}{" "}
                <Link href={ROUTES.ownModel} className={link}>
                  {usingOwn ? t("change") : t("useOwn")}
                </Link>
              </p>
            </div>
            <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={anonymise}
                onChange={(e) => setAnonymise(e.target.checked)}
                className="h-5 w-5 accent-[var(--color-accent)]"
              />
              {r("toggle")}
            </label>
          </div>

          {anonymise ? (
            <>
              <details>
                <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-medium text-fg-secondary">
                  {r("more")}
                </summary>
                <label htmlFor="own-words" className="mt-1 block text-sm font-medium">
                  {r("ownWords")}
                </label>
                <input
                  id="own-words"
                  value={wordsText}
                  onChange={(e) => setWordsDraft(e.target.value)}
                  onBlur={() => {
                    saveOwnWords(ownWordList);
                    setWordsDraft(null);
                  }}
                  placeholder={r("ownWordsPlaceholder")}
                  autoComplete="off"
                  className={`${field} mt-2`}
                />
                <p className="mt-1.5 text-xs text-fg-secondary">{r("ownWordsHint")}</p>
              </details>

              {text.trim() !== "" && (
                <div>
                  <p className="text-sm font-medium" aria-live="polite">
                    {found.length ? r("found", { count: redactions.length }) : r("foundNone")}
                  </p>
                  {found.length > 0 && (
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {found.map((f) => {
                        const hidden = !keep.has(f.value);
                        return (
                          <li key={f.value}>
                            <button
                              type="button"
                              aria-pressed={hidden}
                              title={hidden ? r("sendThis") : r("hideThis")}
                              onClick={() => {
                                const next = new Set(keep);
                                if (hidden) next.add(f.value);
                                else next.delete(f.value);
                                setKeep(next);
                              }}
                              className={`inline-flex min-h-11 items-center gap-2 rounded-control border px-3 text-sm ${
                                hidden
                                  ? "border-fg-primary bg-surface-page"
                                  : "border-border-subtle text-fg-secondary line-through"
                              }`}
                            >
                              <span className="font-mono text-[0.625rem] uppercase tracking-caps text-accent">
                                {r(`kind.${f.kind}`)}
                              </span>
                              {f.value}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  <details className="mt-3 text-sm">
                    <summary className="inline-flex min-h-11 cursor-pointer items-center text-fg-secondary">
                      {r("preview")}
                    </summary>
                    <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap rounded-control border border-border-subtle bg-surface-page p-3 font-mono text-xs leading-relaxed">
                      {sentText}
                    </pre>
                  </details>
                </div>
              )}

              {pages.some((p) => p.covered === 0) && (
                <p className="rounded-control border border-accent px-3 py-2 text-sm">
                  {r("photosWarning")}
                </p>
              )}
            </>
          ) : (
            <p className="rounded-control border border-accent px-3 py-2 text-sm">
              {r("offWarning")}
            </p>
          )}
        </section>

        {failure && (
          <div role="alert" className="rounded-control border border-accent px-4 py-3 text-sm">
            <p>{t(`errors.${OUR_SIDE.has(failure) ? "server" : failure}`, { max: MAX_PAGES })}</p>
            {CAN_RETRY.has(failure) && (
              <p className="mt-2">
                <button
                  type="button"
                  className={btnQuiet}
                  disabled={busy}
                  onClick={() => void analyse()}
                >
                  {busy ? t("busy") : t("retry")}
                </button>
              </p>
            )}
            {WAYS_OUT[failure]?.ownModel && (
              <p className="mt-1">
                <Link
                  href={ROUTES.ownModel}
                  className={`${link} inline-flex min-h-11 items-center`}
                >
                  {t("openSettings")}
                </Link>
              </p>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-5">
          <button type="submit" disabled={busy} className={btnPrimary}>
            {busy ? t("busy") : t("submit")}
          </button>
          {!manual && (
            <button type="button" className={`${link} min-h-11`} onClick={() => setManual(true)}>
              {t("byHandLink")}
            </button>
          )}
        </div>
      </form>

      {manual && (
        <form onSubmit={fileByHand} className={`${card} mt-10 grid max-w-3xl gap-5`}>
          <h2 className="text-2xl font-semibold tracking-tight">{t("byHand.title")}</h2>
          <p className="text-sm text-fg-secondary">
            {t("byHand.body")}{" "}
            <Link href={ROUTES.records} className={link}>
              {t("byHand.import")}
            </Link>
          </p>
          <div>
            <label htmlFor="title" className={label}>
              {t("byHand.about")}
            </label>
            <input
              id="title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={`${field} mt-2`}
            />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="provider" className={label}>
                {t("byHand.provider")}
              </label>
              <input
                id="provider"
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                className={`${field} mt-2`}
              />
            </div>
            <div>
              <label htmlFor="collected" className={label}>
                {t("byHand.collected")}
              </label>
              <input
                id="collected"
                type="date"
                value={collected}
                onChange={(e) => setCollected(e.target.value)}
                className={`${field} mt-2`}
              />
            </div>
          </div>
          <div>
            <button type="submit" className={btnQuiet}>
              {t("byHand.save")}
            </button>
          </div>
        </form>
      )}
    </main>
  );
}
