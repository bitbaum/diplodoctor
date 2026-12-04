import { parseNumber } from "./report";

const TAGS: Record<string, string> = {
  en: "en-GB",
  de: "de-CH",
  fr: "fr-CH",
  it: "it-CH",
  es: "es-ES",
};
export const numberLocale = (locale: string) => TAGS[locale] ?? "en-GB";

/**
 * A printed value in the reader's number format. "13 . 8" (a space either side
 * of the point, as some readings leave it) and "13,8" both become 13.8 and are
 * set by Intl, so de-CH writes 13.8 and fr-CH 13,8, with the SAME number of
 * decimals as printed. Anything that is not a plain number ("<0.5",
 * "negativ") is returned as it was.
 */
export function formatValue(raw: string, locale: string): string {
  const printed = raw.trim().replace(/(\d)\s*([.,])\s*(\d)/g, "$1$2$3");
  const n = parseNumber(printed);
  if (n === null) return raw.trim().replace(/(\d)\s+([.,])\s+(\d)/g, "$1$2$3");
  const decimals = /[.,](\d+)$/.exec(printed.replace(/[\s'’]/g, ""))?.[1]?.length ?? 0;
  return new Intl.NumberFormat(numberLocale(locale), {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: Math.abs(n) >= 10_000,
  }).format(n);
}

const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "");

function distance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++)
      row[j] = Math.min(
        prev[j]! + 1,
        row[j - 1]! + 1,
        prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    prev = row;
  }
  return prev[b.length]!;
}

/**
 * One name for a measurement. The report prints "Hämoglobin" and the reading
 * adds the English "Hemoglobin": two spellings of one word are one name, so
 * the second is shown only when it really differs ("Ferritin" and "Speicher-
 * eisen"), and then in muted text.
 */
export function analyteLabel(name: string, analyte?: string): { name: string; alt?: string } {
  const main = name.replace(/\s+/g, " ").trim();
  const other = analyte?.replace(/\s+/g, " ").trim();
  if (!other) return { name: main };
  const a = fold(main);
  const b = fold(other);
  if (!b || a === b || a.includes(b) || b.includes(a)) return { name: main };
  if (distance(a, b) <= Math.max(2, Math.floor(Math.min(a.length, b.length) / 5)))
    return { name: main };
  return { name: main, alt: other };
}
