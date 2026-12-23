import { defineBrand } from "@bitbaum/design-tokens/brand";

/**
 * What this product is called and where it lives — written once, when the
 * product was created from bitbaum/fleet templates/app, and nowhere else.
 *
 * `brand` is the fleet's brand contract (@bitbaum/design-tokens/brand):
 * renaming the product is an edit to this file. `design-tokens-brand-check`
 * (in `verify`) fails if the name is typed anywhere else.
 *
 * Problem, solution, mission, vision, roadmap and changelog are NOT here: they
 * have one producer, the Loki project profile (fleet AGENTS.md, "The identity
 * contract"), and the roadmap and changelog pages render it.
 */
export const brand = defineBrand({
  name: "Diplodoctor",
  slug: "diplodoctor",
  domain: "diplodoctor.orangecat.ch",
  /** The one sentence the product claims. Replace it with the real one. */
  promise: "Diplodoctor is in beta.",
  /** The public origin. The box env may override it. */
  url: process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL || undefined,
  sourceUrl: "https://git.orangecat.ch/bitbaum/diplodoctor",
});

/** The older shape, derived from `brand`, for code that reads SITE. */
export const SITE = {
  slug: brand.slug,
  title: brand.name,
  url: brand.url,
  repo: brand.sourceUrl ?? "",
} as const;
