"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { btnPrimary, btnQuiet, chip, field, lead, link, pageTitle, shell } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import {
  RADII_KM,
  SPECIALTIES,
  directionsHref,
  fallbackMapUrl,
  insuranceHintKey,
  parseOpeningHours,
  isOsmUrl,
  isSpecialty,
  type CareResult,
  type Place,
  type RadiusKm,
  type Specialty,
} from "@/lib/care";
import { numberLocale } from "@/lib/format";
import { API, EXTERNAL, ROUTES } from "@/lib/routes";
import { useProfile } from "@/lib/store";
import { useLocale } from "next-intl";

type Origin = { lat: number; lon: number } | { q: string };
type Status = "idle" | "locating" | "loading" | "done" | "error";

/**
 * Find care: doctors, clinics, hospitals and pharmacies near a point.
 *
 * Location is asked for only when the button is pressed, and a postcode or
 * city works instead. The browser sends it to /api/care, which rounds it,
 * looks it up at free services (Swiss geocoder, OpenStreetMap) and keeps
 * nothing. Nothing here is a recommendation or a rating: it is a map of who is
 * nearby, with a way to call, visit or get there.
 */
export default function CarePage() {
  const t = useTranslations("Care");
  const locale = useLocale();
  const params = useSearchParams();
  const profile = useProfile();
  const start = params.get("specialty");
  const [specialty, setSpecialty] = useState<Specialty | null>(isSpecialty(start) ? start : null);
  const startRadius = Number(params.get("radius"));
  const [radius, setRadius] = useState<RadiusKm>(
    (RADII_KM as readonly number[]).includes(startRadius) ? (startRadius as RadiusKm) : 5,
  );
  const [query, setQuery] = useState(params.get("postcode")?.trim().slice(0, 80) ?? "");
  const [origin, setOrigin] = useState<Origin | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string>("");
  const [result, setResult] = useState<CareResult | null>(null);
  const [mapUrl, setMapUrl] = useState("");
  const last = useRef<{ from: Origin; spec: Specialty | null; km: RadiusKm } | null>(null);
  const resultsRef = useRef<HTMLHeadingElement>(null);
  const prefilled = useRef(Boolean(params.get("postcode")));

  // The profile's postcode is offered, never searched on its own.
  useEffect(() => {
    if (!prefilled.current && profile.postcode) {
      prefilled.current = true;
      setQuery(profile.postcode);
    }
  }, [profile.postcode]);

  const search = useCallback(async (from: Origin, spec: Specialty | null, km: RadiusKm) => {
    setStatus("loading");
    setError("");
    last.current = { from, spec, km };
    // Where to send the person if no map server answers: built from what they asked.
    const own = fallbackMapUrl({ ...from, specialty: spec ?? undefined });
    setMapUrl(own);
    try {
      const res = await fetch(API.care, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...from, specialty: spec ?? undefined, radius: km }),
      });
      const body = (await res.json().catch(() => ({}))) as Partial<CareResult> & {
        error?: string;
        fallback?: { mapUrl?: string };
      };
      if (!res.ok || !body.places || !body.origin) {
        if (isOsmUrl(body.fallback?.mapUrl)) setMapUrl(body.fallback.mapUrl);
        setError(
          res.status === 429 ? "rate" : body.error === "not_found" ? "not_found" : "unavailable",
        );
        setStatus("error");
        return;
      }
      setResult({ origin: body.origin, places: body.places });
      setStatus("done");
      // Pin down the position we were given, so a filter does not geocode again.
      setOrigin({ lat: body.origin.lat, lon: body.origin.lon });
    } catch {
      setError("unavailable");
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    if (status !== "done") return;
    const heading = resultsRef.current;
    if (!heading) return;
    // Bring the count and the first result up under the form, also on a phone
    // where the form fills the screen; scroll-mt keeps a sticky bar off it.
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({
      block: "start",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
    // Only when a fresh result arrives.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);

  function locate() {
    if (!("geolocation" in navigator)) {
      setError("no_location");
      setStatus("error");
      return;
    }
    setStatus("locating");
    setError("");
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        void search({ lat: pos.coords.latitude, lon: pos.coords.longitude }, specialty, radius),
      () => {
        setError("denied");
        setStatus("error");
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 5 * 60_000 },
    );
  }

  /** Keep the chosen kind of care and distance in the address, so a reload or a shared link repeats them. */
  function remember(spec: Specialty | null, km: RadiusKm) {
    const url = new URL(window.location.href);
    if (spec) url.searchParams.set("specialty", spec);
    else url.searchParams.delete("specialty");
    url.searchParams.set("radius", String(km));
    window.history.replaceState(null, "", url);
  }

  function pick(next: Specialty | null) {
    setSpecialty(next);
    remember(next, radius);
    if (origin) void search(origin, next, radius);
  }

  function chooseRadius(next: RadiusKm) {
    setRadius(next);
    remember(specialty, next);
    if (origin) void search(origin, specialty, next);
    else if (query.trim().length >= 2 && status !== "idle")
      void search({ q: query.trim() }, specialty, next);
  }

  function wider() {
    chooseRadius(RADII_KM[Math.min(RADII_KM.indexOf(radius) + 1, RADII_KM.length - 1)]!);
  }

  // Opened from a link with a kind of care and a postcode (?specialty=hand&postcode=8001): search once.
  const autoRan = useRef(false);
  useEffect(() => {
    const postcode = params.get("postcode")?.trim() ?? "";
    const wanted = params.get("specialty");
    if (postcode.length < 2 || postcode.length > 80 || !isSpecialty(wanted)) return;
    // After the first paint, and guarded when it runs (not when it is scheduled),
    // so a development double-mount neither skips the search nor repeats it.
    const timer = setTimeout(() => {
      if (autoRan.current) return;
      autoRan.current = true;
      void search({ q: postcode }, wanted, radius);
    }, 0);
    return () => clearTimeout(timer);
    // Once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hintKey = insuranceHintKey(profile.insuranceModel);
  const busy = status === "loading" || status === "locating";
  const km = new Intl.NumberFormat(numberLocale(locale), {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });

  return (
    <main className={`${shell} py-8 sm:py-12`}>
      <p
        role="note"
        className="mb-6 flex flex-wrap items-center gap-x-4 rounded-control border-2 border-status-negative px-4 py-2"
      >
        <span className="font-semibold">{t("emergency")}</span>
        <a href="tel:144" className={`${link} inline-flex min-h-11 items-center font-semibold`}>
          {t("call144")}
        </a>
        <a href="tel:112" className={`${link} inline-flex min-h-11 items-center font-semibold`}>
          {t("call112")}
        </a>
      </p>

      <h1 className={pageTitle}>{t("title")}</h1>
      <p className={lead}>{t("lead")}</p>

      <form
        className="mt-6 grid max-w-2xl gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          const q = query.trim();
          if (q.length >= 2 && !busy) void search({ q }, specialty, radius);
        }}
      >
        <label htmlFor="where" className="block text-sm font-semibold text-fg-secondary">
          {t("where")}
        </label>
        <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
          <input
            id="where"
            className={field}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoComplete="postal-code"
            placeholder={t("placeholder")}
            maxLength={80}
          />
          <button type="submit" className={btnPrimary} disabled={busy || query.trim().length < 2}>
            {busy ? t("searching") : t("search")}
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("radius")}>
          <span className="text-sm font-semibold text-fg-secondary">{t("radius")}</span>
          {RADII_KM.map((r) => (
            <button
              key={r}
              type="button"
              className={chip}
              aria-pressed={radius === r}
              onClick={() => chooseRadius(r)}
            >
              {t("km", { km: r })}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <button type="button" className={btnQuiet} onClick={locate} disabled={busy}>
            {t("useLocation")}
          </button>
          <p className="text-sm text-fg-secondary">{t("consent")}</p>
        </div>
      </form>

      <div className="mt-8 flex flex-wrap gap-2" role="group" aria-label={t("filter")}>
        <button
          type="button"
          className={chip}
          aria-pressed={specialty === null}
          onClick={() => pick(null)}
        >
          {t("all")}
        </button>
        {SPECIALTIES.map((s) => (
          <button
            key={s}
            type="button"
            className={chip}
            aria-pressed={specialty === s}
            onClick={() => pick(s)}
          >
            {t(`specialty.${s}`)}
          </button>
        ))}
      </div>

      <div aria-live="polite" className="mt-6">
        {status === "error" && (
          <div role="alert" className="rounded-control border border-accent px-4 py-3">
            <p>{t(`errors.${error || "unavailable"}`)}</p>
            {error === "unavailable" && (
              <div className="mt-3 flex flex-wrap gap-2">
                <a href={mapUrl} rel="noopener noreferrer" target="_blank" className={btnPrimary}>
                  {t("openMap")}
                </a>
                <button
                  type="button"
                  className={btnQuiet}
                  disabled={busy}
                  onClick={() => {
                    const l = last.current;
                    if (l) void search(l.from, l.spec, l.km);
                  }}
                >
                  {t("retry")}
                </button>
              </div>
            )}
          </div>
        )}
        {status === "done" && result && (
          <section aria-labelledby="results">
            <h2
              id="results"
              ref={resultsRef}
              tabIndex={-1}
              className="scroll-mt-24 text-xl font-semibold tracking-tight outline-none"
            >
              {t("results", { count: result.places.length })}
            </h2>
            <p role="note" className="card-soft mt-3 max-w-2xl text-base">
              {t(hintKey)}
            </p>
            {result.places.length === 0 ? (
              <p className="mt-2 text-fg-secondary">{t("none")}</p>
            ) : (
              <ul className="mt-4 grid gap-3">
                {result.places.map((p, i) => {
                  // Headings only in a hand-and-bones list; "All" is plain distance order.
                  const group = result.places.every((x) => x.specialty === "hand")
                    ? p.group
                    : undefined;
                  const heading = group && group !== result.places[i - 1]?.group;
                  return (
                    <Fragment key={p.id}>
                      {heading && (
                        <li
                          role="presentation"
                          className="mt-2 text-sm font-semibold uppercase tracking-wide text-fg-secondary first:mt-0"
                        >
                          {t(group === "also" ? "groupAlso" : "groupSpecialist")}
                        </li>
                      )}
                      <PlaceCard place={p} km={km.format(p.distanceKm)} />
                    </Fragment>
                  );
                })}
              </ul>
            )}
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-1">
              {radius !== RADII_KM[RADII_KM.length - 1] && (
                <button type="button" className={btnQuiet} onClick={wider} disabled={busy}>
                  {t("wider", { km: RADII_KM[RADII_KM.indexOf(radius) + 1]! })}
                </button>
              )}
              <p className="text-sm text-fg-secondary">{t("coverage")}</p>
            </div>
            <p className="mt-2 text-xs text-fg-tertiary">{t("osm")}</p>
          </section>
        )}
      </div>

      <section className="mt-12 grid gap-4 sm:grid-cols-2" aria-label={t("soon.title")}>
        <article className="card-soft">
          <p className="kicker">{t("soon.badge")}</p>
          <h2 className="mt-2 text-xl font-semibold tracking-tight">{t("abroad.title")}</h2>
          <p className="mt-2 text-fg-secondary">{t("abroad.body")}</p>
          <p className="mt-4">
            <Link href={ROUTES.ask} className={btnQuiet}>
              {t("abroad.cta")}
            </Link>
          </p>
        </article>
        <article className="card-soft">
          <p className="kicker">{t("soon.badge")}</p>
          <h2 className="mt-2 text-xl font-semibold tracking-tight">{t("goods.title")}</h2>
          <p className="mt-2 text-fg-secondary">{t("goods.body")}</p>
          <p className="mt-4">
            <a href={EXTERNAL.orangecatServices} className={btnQuiet}>
              {t("goods.cta")}
            </a>
          </p>
        </article>
      </section>
    </main>
  );
}

function PlaceCard({ place: p, km }: { place: Place; km: string }) {
  const t = useTranslations("Care");
  const hours = parseOpeningHours(p.openingHours) && {
    always: p.openingHours === "24/7",
    text: p.openingHours,
    holidays: Boolean(p.hoursHolidays),
  };
  return (
    <li className="rounded-surface border border-border p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-lg font-semibold leading-snug">{p.name}</h3>
        <span className="shrink-0 font-mono text-sm text-fg-secondary">{t("km", { km })}</span>
      </div>
      <p className="mt-1 text-sm text-fg-secondary">
        {[t(`specialty.${p.specialty}`), ...p.specialities].join(" · ")}
      </p>
      {p.address && <p className="mt-2">{p.address}</p>}
      {hours && (
        <p className="mt-1 text-sm text-fg-secondary">
          {hours.always
            ? t("open24")
            : `${t("hours")}: ${hours.text}${hours.holidays ? ` (${t("holidays")})` : ""}`}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {p.phone && (
          <a href={`tel:${p.phone}`} className={btnQuiet}>
            {t("call")}
          </a>
        )}
        {p.website && (
          <a href={p.website} rel="noopener noreferrer" target="_blank" className={btnQuiet}>
            {t("website")}
          </a>
        )}
        <a href={directionsHref(p)} rel="noopener noreferrer" target="_blank" className={btnQuiet}>
          {t("directions")}
        </a>
      </div>
    </li>
  );
}
