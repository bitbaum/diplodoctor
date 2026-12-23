"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRef, useState, type FormEvent } from "react";
import { encode } from "uqr";
import { btnPrimary, btnQuiet, chip, field, label, link, pageTitle } from "@/components/ui";
import {
  buildCardText,
  cardLabels,
  cardSuggestions,
  cardTextTooLong,
  medicineLine,
  parseCard,
  type Card,
  type CardMedicine,
  type CardSuggestions,
} from "@/lib/medical-card";
import { deleteCard, saveCard, useCard, useHydrated, useItems, useProfile } from "@/lib/store";

type Draft = {
  allergies: string;
  medicines: { name: string; dose: string }[];
  conditions: string;
  contactName: string;
  contactPhone: string;
  name: string;
  birth: string;
};

const STEPS = ["allergies", "medicines", "conditions", "contact", "about"] as const;
type Step = (typeof STEPS)[number];

const BLANK = { name: "", dose: "" };

const toDraft = (card: Card | null): Draft => ({
  allergies: card?.allergies.join("\n") ?? "",
  medicines: card?.medicines.length
    ? card.medicines.map((m) => ({ name: m.name, dose: m.dose ?? "" }))
    : [BLANK],
  conditions: card?.conditions.join("\n") ?? "",
  contactName: card?.contactName ?? "",
  contactPhone: card?.contactPhone ?? "",
  name: card?.name ?? "",
  birth: card?.birth ?? "",
});

const fromDraft = (d: Draft): Card | null =>
  parseCard({
    ...d,
    allergies: d.allergies.split("\n"),
    conditions: d.conditions.split("\n"),
  });

/**
 * The medical card: five short questions, then the card. It is saved on this
 * device as it is typed (lib/store.ts) and nothing here talks to a server.
 */
export function MedicalCard() {
  const t = useTranslations("Card");
  const hydrated = useHydrated();
  return (
    <div className="max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <h1 className={pageTitle}>{t("title")}</h1>
        <span className="inline-flex items-center gap-1.5 rounded-pill bg-accent-muted px-2.5 py-1 text-xs font-semibold text-accent-text">
          {t("lock")}
        </span>
      </div>
      <p className="mt-3 max-w-lede text-fg-secondary print:hidden">{t("lede")}</p>
      {hydrated && <Flow />}
    </div>
  );
}

function Flow() {
  const card = useCard();
  const items = useItems();
  const profile = useProfile();
  /** The step being edited, or null for the finished card. */
  const [step, setStep] = useState<number | null>(card ? null : 0);
  const [draft, setDraft] = useState(() => toDraft(card));

  if (step === null && card) {
    return (
      <View
        card={card}
        onEdit={() => {
          setDraft(toDraft(card));
          setStep(0);
        }}
        onDelete={() => {
          deleteCard();
          setDraft(toDraft(null));
          setStep(0);
        }}
      />
    );
  }

  return (
    <Form
      step={step ?? 0}
      draft={draft}
      suggestions={cardSuggestions(items, profile)}
      onStep={setStep}
      onChange={(next) => {
        setDraft(next);
        saveCard(fromDraft(next));
      }}
    />
  );
}

function Form({
  step,
  draft,
  suggestions,
  onStep,
  onChange,
}: {
  step: number;
  draft: Draft;
  suggestions: CardSuggestions;
  onStep: (step: number | null) => void;
  onChange: (draft: Draft) => void;
}) {
  const t = useTranslations("Card");
  const words = cardLabels(useLocale());
  const name: Step = STEPS[step] ?? "allergies";
  const last = step === STEPS.length - 1;
  const filled = fromDraft(draft) !== null;
  const set = (patch: Partial<Draft>) => onChange({ ...draft, ...patch });
  const setMedicine = (at: number, patch: Partial<Draft["medicines"][number]>) =>
    set({ medicines: draft.medicines.map((m, i) => (i === at ? { ...m, ...patch } : m)) });

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!last) onStep(step + 1);
    else if (filled) onStep(null);
  }

  const lines = (key: "allergies" | "conditions") => (
    <label className="block">
      <span className="text-xl font-semibold">{words[key]}</span>
      <span className="mt-1 block text-sm text-fg-secondary">{t("onePerLine")}</span>
      <textarea
        className={`${field} mt-2`}
        rows={4}
        maxLength={1000}
        value={draft[key]}
        onChange={(e) => set({ [key]: e.target.value })}
      />
    </label>
  );

  const input = (key: "contactName" | "contactPhone" | "name" | "birth", text: string) => (
    <label className="block">
      <span className={label}>{text}</span>
      <input
        className={`${field} mt-1`}
        type={key === "contactPhone" ? "tel" : "text"}
        maxLength={key === "birth" ? 40 : key === "contactPhone" ? 60 : 120}
        autoComplete="off"
        value={draft[key]}
        onChange={(e) => set({ [key]: e.target.value })}
      />
    </label>
  );

  const have = new Set(draft.medicines.map((m) => m.name.trim().toLowerCase()));
  const offered: { key: string; text: string; add: () => void }[] =
    name === "medicines"
      ? suggestions.medicines
          .filter((m) => !have.has(m.name.toLowerCase()))
          .map((m: CardMedicine) => ({
            key: m.name,
            text: medicineLine(m),
            add: () =>
              set({
                medicines: [
                  ...draft.medicines.filter((x) => x.name || x.dose),
                  { name: m.name, dose: m.dose ?? "" },
                ],
              }),
          }))
      : name === "contact" && suggestions.contact && !draft.contactName && !draft.contactPhone
        ? [suggestions.contact].map((c) => ({
            key: "contact",
            text: [c.name, c.phone].filter(Boolean).join(", "),
            add: () => set({ contactName: c.name, contactPhone: c.phone }),
          }))
        : name === "about" && suggestions.birth && !draft.birth
          ? [suggestions.birth].map((birth) => ({
              key: "birth",
              text: `${words.birth} ${birth}`,
              add: () => set({ birth }),
            }))
          : [];

  const preview = fromDraft(draft);

  return (
    <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
      <form onSubmit={submit}>
        <ol
          className="mt-2 flex gap-1.5"
          aria-label={t("step", { n: step + 1, total: STEPS.length })}
        >
          {STEPS.map((s, i) => (
            <li key={s} className="flex-1">
              <div className={`h-1 rounded-pill ${i <= step ? "bg-accent" : "bg-border"}`} />
              <div className="mt-1.5 hidden text-xs text-fg-tertiary sm:block">
                {i + 1}. {words[s === "about" ? "name" : s]}
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-2 text-sm sm:hidden">
          <b>{t("step", { n: step + 1, total: STEPS.length })}</b>
        </p>

        <div className="mt-3 grid gap-4">
          {(name === "allergies" || name === "conditions") && lines(name)}

          {name === "medicines" && (
            <fieldset className="grid gap-3">
              <legend className="mb-3 text-xl font-semibold">{words.medicines}</legend>
              {draft.medicines.map((m, i) => (
                <div key={i} className="flex flex-wrap items-end gap-2">
                  <label className="min-w-40 flex-1">
                    <span className={label}>{t("medicine")}</span>
                    <input
                      className={`${field} mt-1`}
                      maxLength={120}
                      autoComplete="off"
                      value={m.name}
                      onChange={(e) => setMedicine(i, { name: e.target.value })}
                    />
                  </label>
                  <label className="min-w-32 flex-1">
                    <span className={label}>{t("dose")}</span>
                    <input
                      className={`${field} mt-1`}
                      maxLength={200}
                      autoComplete="off"
                      value={m.dose}
                      onChange={(e) => setMedicine(i, { dose: e.target.value })}
                    />
                  </label>
                  {(m.name || m.dose) && (
                    <button
                      type="button"
                      className={btnQuiet}
                      aria-label={t("removeMedicine", { name: m.name || String(i + 1) })}
                      onClick={() => {
                        const rest = draft.medicines.filter((_, x) => x !== i);
                        set({ medicines: rest.length ? rest : [BLANK] });
                      }}
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}
              <button
                type="button"
                className={`${link} min-h-11 justify-self-start`}
                onClick={() => set({ medicines: [...draft.medicines, BLANK] })}
              >
                {t("addMedicine")}
              </button>
            </fieldset>
          )}

          {name === "contact" && (
            <fieldset className="grid gap-3">
              <legend className="mb-3 text-xl font-semibold">{words.contact}</legend>
              {input("contactName", t("contactName"))}
              {input("contactPhone", t("contactPhone"))}
            </fieldset>
          )}

          {name === "about" && (
            <>
              {input("name", t("yourName"))}
              {input("birth", t("birth"))}
            </>
          )}

          {offered.length > 0 && (
            <div>
              <p className={label}>{t("fromFile")}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {offered.map((o) => (
                  <button
                    key={o.key}
                    type="button"
                    className={chip}
                    aria-label={t("add", { item: o.text })}
                    onClick={o.add}
                  >
                    <span aria-hidden="true">+&nbsp;</span>
                    {o.text}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="mt-6">
          <button
            type="submit"
            className={`${btnPrimary} w-full sm:w-auto`}
            disabled={last && !filled}
          >
            {last ? t("show") : t("next")}
          </button>
          {last && !filled && <p className="mt-2 text-sm text-fg-secondary">{t("needOne")}</p>}
        </div>
        <p className="mt-3 flex flex-wrap gap-x-6">
          {step > 0 && (
            <button type="button" className={`${link} min-h-11`} onClick={() => onStep(step - 1)}>
              {t("back")}
            </button>
          )}
          {!last && filled && (
            <button type="button" className={`${link} min-h-11`} onClick={() => onStep(null)}>
              {t("show")}
            </button>
          )}
        </p>
      </form>
      {preview && (
        <aside className="print:hidden">
          <div className="kicker hidden lg:block">{t("soFar")}</div>
          <details className="lg:hidden">
            <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold">
              {t("preview")}
            </summary>
            <div className="mt-3">
              <Face card={preview} compact />
            </div>
          </details>
          <div className="mt-3 hidden lg:block">
            <Face card={preview} compact />
          </div>
        </aside>
      )}
    </div>
  );
}

/** The QR code as one SVG path, or null when the text does not fit in any code. */
function qrPath(text: string): { size: number; d: string } | null {
  try {
    const { size, data } = encode(text, { ecc: "M", border: 4 });
    const d = data
      .flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : "")))
      .join("");
    return { size, d };
  } catch {
    return null;
  }
}

/** The card itself: black on white whatever the theme, for a screen held up or a sheet of paper. */
function Face({ card, compact = false }: { card: Card; compact?: boolean }) {
  const t = useTranslations("Card");
  const locale = useLocale();
  const words = cardLabels(locale);
  const text = buildCardText(card, locale);
  const qr = qrPath(text);
  const contact = [card.contactName, card.contactPhone].filter(Boolean).join(" · ");
  return (
    <div className={compact ? "medical-card medical-card-compact" : "medical-card"}>
      <div className="medical-card-head">
        <p className="medical-card-title">{words.title}</p>
        <p className="medical-card-emergency">{words.emergency}</p>
      </div>
      {(card.name || card.birth) && (
        <p className="medical-card-who">
          {card.name && <span>{card.name}</span>}
          {card.birth && (
            <span className="medical-card-born">
              {words.birth} {card.birth}
            </span>
          )}
        </p>
      )}
      <div className="medical-card-grid">
        <div>
          {card.allergies.length > 0 && (
            <div className="medical-card-allergy">
              <p className="medical-card-kicker">{words.allergies}</p>
              {card.allergies.map((item) => (
                <p key={item} className="medical-card-allergy-item">
                  {item}
                </p>
              ))}
            </div>
          )}
          {card.medicines.length > 0 && (
            <div className="medical-card-block">
              <p className="medical-card-kicker">{words.medicines}</p>
              {card.medicines.map((m) => (
                <p key={m.name} className="medical-card-line">
                  {m.name}
                  {m.dose ? <span> · {m.dose}</span> : null}
                </p>
              ))}
            </div>
          )}
          {card.conditions.length > 0 && (
            <div className="medical-card-block">
              <p className="medical-card-kicker">{words.conditions}</p>
              {card.conditions.map((item) => (
                <p key={item} className="medical-card-line">
                  {item}
                </p>
              ))}
            </div>
          )}
          {contact && (
            <div className="medical-card-block">
              <p className="medical-card-kicker">{words.contact}</p>
              {card.contactPhone ? (
                <a
                  className="medical-card-call"
                  href={`tel:${card.contactPhone.replace(/[^\d+]/g, "")}`}
                >
                  {contact}
                </a>
              ) : (
                <p className="medical-card-line">{contact}</p>
              )}
            </div>
          )}
        </div>
        {qr && (
          <figure className="medical-card-qr">
            <svg
              viewBox={`0 0 ${qr.size} ${qr.size}`}
              role="img"
              aria-label={t("qr")}
              shapeRendering="crispEdges"
            >
              <path d={qr.d} fill="#000" />
            </svg>
            <figcaption>{t("qrHint")}</figcaption>
          </figure>
        )}
      </div>
    </div>
  );
}

function View({
  card,
  onEdit,
  onDelete,
}: {
  card: Card;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const t = useTranslations("Card");
  const locale = useLocale();
  const full = useRef<HTMLDialogElement>(null);
  const text = buildCardText(card, locale);
  return (
    <div className="mt-6">
      {qrPath(text) === null ? (
        <p role="alert" className="mb-3 text-status-warning print:hidden">
          {t("noQr")}
        </p>
      ) : (
        cardTextTooLong(text) && (
          <p role="alert" className="mb-3 text-status-warning print:hidden">
            {t("tooLong")}
          </p>
        )
      )}

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="print-card">
          <Face card={card} />
        </div>
        <div className="print:hidden">
          <button
            type="button"
            className={`${btnPrimary} w-full`}
            onClick={() => full.current?.showModal()}
          >
            {t("full")}
          </button>
          <p className="mt-3">
            <button type="button" className={`${btnQuiet} w-full`} onClick={() => window.print()}>
              {t("print")}
            </button>
          </p>
          <p className="mt-3 flex flex-wrap justify-center gap-x-6">
            <button type="button" className={`${link} min-h-11`} onClick={onEdit}>
              {t("edit")}
            </button>
            <button
              type="button"
              className={`${link} min-h-11 text-status-negative`}
              onClick={() => {
                if (window.confirm(t("confirmDelete"))) onDelete();
              }}
            >
              {t("delete")}
            </button>
          </p>
          <div className="card-soft mt-4 text-sm text-fg-secondary">
            <b className="text-fg-primary">{t("where")}</b>
            <br />
            {t("whereBody")}
          </div>
        </div>
      </div>

      {/* A native dialog: above everything on the page, closed by Escape, focus kept inside. */}
      <dialog ref={full} className="medical-card-full" aria-label={t("title")}>
        <form method="dialog">
          <button className={btnQuiet}>{t("close")}</button>
        </form>
        <Face card={card} />
      </dialog>
    </div>
  );
}
