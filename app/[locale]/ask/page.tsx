"use client";

import {
  ChatScreen,
  ChatStarters,
  ChatThread,
  Composer,
  type ChatMessageData,
} from "@bitbaum/chatkit/react";
import "@bitbaum/chatkit/styles.css";
import { useLocale, useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { btnPrimary, btnQuiet, link, pageTitle, shell, soft } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { buildFileContext } from "@/lib/file-context";
import { completeness } from "@/lib/profile";
import { findRedFlags } from "@/lib/red-flags";
import { applyRedactions, assignTokens, findPersonalData, restore } from "@/lib/redact";
import { API, ROUTES } from "@/lib/routes";
import { SITE } from "@/lib/site";
import {
  useHydrated,
  useItems,
  useOwnModel,
  useOwnWords,
  useProfile,
  useReports,
} from "@/lib/store";

/** Words that make a message a symptom; only decides whether to offer the check-in. */
const SYMPTOM_WORDS =
  /\b(hurts?|pain(?:ful)?|aches?|aching|swollen|swelling|sore|dizzy|nausea|rash|itch\w*|cough\w*|symptoms?)\b|schmerz|weh\b|tut weh|geschwollen|schwindel|übel|ausschlag|juck|husten|douleur|dolor|dolore|mal de/i;

/**
 * Ask about your own file, in the fleet's one chat (chatkit), as the whole
 * display: the conversation fills the screen under the site header, the title
 * and the composer float over it (ChatScreen, as Loki and Solon do). The file
 * is turned into text here, run through the same redaction as a report, and
 * sent with the conversation; the answer comes back with the placeholders put
 * back so it reads as it should. Nothing is kept on the server, and the thread
 * itself lives only in this tab: leave and it is gone, which for health
 * questions is the right default.
 */
export default function AskPage() {
  const t = useTranslations("Ask");
  const s = useTranslations("Symptom");
  const locale = useLocale();
  const reports = useReports();
  const items = useItems();
  const ownModel = useOwnModel();
  const ownWords = useOwnWords();
  const profile = useProfile();
  const hydrated = useHydrated();
  const [messages, setMessages] = useState<ChatMessageData[]>([]);
  const [sending, setSending] = useState(false);
  const counter = useRef(0);
  const abort = useRef<AbortController | null>(null);

  const empty = reports.length === 0 && items.length === 0;
  // What Ask can read, counted here from this device. Nothing is sent to show it.
  const seen = (
    <p className="text-center text-sm text-fg-secondary">
      {t("seen", {
        measurements: items.filter((i) => i.kind === "measurement").length,
        symptoms: items.filter((i) => i.kind === "symptom").length,
        percent: completeness(profile).percent,
      })}
    </p>
  );
  // The last thing said describes a symptom: offer the check-in, which saves it to the file.
  const lastUser = messages.findLast((m) => m.role === "user" && !m.failed)?.content ?? "";
  const offerCheckIn =
    messages.length > 0 &&
    (SYMPTOM_WORDS.test(lastUser) || findRedFlags(lastUser).some((f) => f.present));

  async function ask(history: ChatMessageData[]): Promise<ChatMessageData> {
    const id = `a${++counter.current}`;
    const raw = buildFileContext(reports, items, profile);
    const typed = history.map((m) => m.content).join("\n");
    // One set of placeholders for the file AND the questions, so a name typed
    // in a question is hidden the same way as the one in a report.
    const redactions = assignTokens(findPersonalData(`${raw}\n${typed}`, ownWords));
    abort.current = new AbortController();
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: abort.current.signal,
        body: JSON.stringify({
          messages: history.map((m) => ({
            role: m.role,
            content: applyRedactions(m.content, redactions),
          })),
          context: applyRedactions(raw, redactions),
          locale,
          byok: ownModel ?? undefined,
        }),
      });
      if (!res.ok) {
        // Rate limits wait; everything else is "our side", and Retry resends the same question.
        const key = res.status === 429 ? "rate" : "server";
        return { id, role: "assistant", content: t(`errors.${key}`), failed: true };
      }
      // The server has already taken the replies block out of the text; a
      // reply is a thing the person may send next, so it gets its names back too.
      const { text, replies } = (await res.json()) as { text: string; replies?: string[] };
      return {
        id,
        role: "assistant",
        content: restore(text, redactions),
        replies: (replies ?? []).map((r) => restore(r, redactions)),
      };
    } catch (error) {
      if ((error as Error).name === "AbortError")
        return { id, role: "assistant", content: "", failed: true };
      return { id, role: "assistant", content: t("errors.server"), failed: true };
    }
  }

  async function run(history: ChatMessageData[]) {
    setMessages(history);
    setSending(true);
    const answer = await ask(history);
    setSending(false);
    setMessages([...history, answer]);
  }

  function send(text: string) {
    const clean = text.trim();
    if (!clean || sending) return false;
    const base = messages.filter((m) => !m.failed);
    void run([...base, { id: `u${++counter.current}`, role: "user", content: clean }]);
    return true;
  }

  function retry() {
    const base = messages.filter((m) => !m.failed);
    if (base.length) void run(base);
  }

  if (hydrated && empty) {
    return (
      <main className={`${shell} py-8 sm:py-12`}>
        <h1 className={pageTitle}>{t("title")}</h1>
        <p className="mt-2 text-sm text-fg-secondary">{t("subtitle")}</p>
        <div className={`${soft} mt-6 max-w-2xl !p-4`}>
          <p>
            <strong>{t("empty.title")}.</strong>{" "}
            <span className="text-fg-secondary">{t("empty.body")}</span>
          </p>
          <p className="mt-3 flex flex-wrap items-center gap-x-5">
            <Link href={ROUTES.symptom} className={btnPrimary}>
              {s("cta")}
            </Link>
            <Link href={ROUTES.newReport} className={`${link} inline-flex min-h-11 items-center`}>
              {t("empty.report")}
            </Link>
          </p>
        </div>
        <div className="mt-3 max-w-2xl text-left [&>p]:text-left">{seen}</div>
      </main>
    );
  }

  return (
    <main>
      <h1 className="sr-only">{t("title")}</h1>
      <ChatScreen
        fill="viewport"
        className="ask-screen"
        composer={
          <Composer
            onSend={(text) => send(text)}
            placeholder={t("placeholder")}
            sending={sending}
            onStop={() => abort.current?.abort()}
            // Records until the person presses done; /api/transcribe writes
            // it down, and the words land in the box to edit before sending.
            voice={{ transcribeUrl: API.transcribe, prefer: "server" }}
            labels={{ ...t.raw("composer") }}
          />
        }
        footnote={t("disclaimer")}
      >
        <ChatThread
          messages={messages}
          live={sending ? { status: t("thread.working") } : null}
          onStop={() => abort.current?.abort()}
          onRetry={retry}
          onReply={send}
          share={{ title: SITE.title }}
          labels={{ ...t.raw("thread") }}
          empty={
            <>
              {seen}
              <ChatStarters
                starters={[t("starters.s1"), t("starters.s2"), t("starters.s3")]}
                onPick={send}
              />
              <p className="mt-4 text-center">
                <Link href={ROUTES.symptom} className={btnQuiet}>
                  {s("cta")}
                </Link>
              </p>
            </>
          }
        >
          {offerCheckIn && !sending && (
            <p className="mt-4 text-center">
              <Link href={ROUTES.symptom} className={`${link} inline-flex min-h-11 items-center`}>
                {t("offer")}
              </Link>
            </p>
          )}
        </ChatThread>
      </ChatScreen>
    </main>
  );
}
