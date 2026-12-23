# Substance information pages

Health information on substances in plain words, from prescription medicines to
others. Diplodoctor covers health; legal status never decides what gets a page.

Routes: `/<locale>/substances` and `/<locale>/substances/<slug>`. They answer 404
unless `SUBSTANCE_PAGES=on`, are always `noindex`, and are linked from no menu,
footer or sitemap. Publishing is the owner's decision.

Slugs and claim ids are permanent: other sites cite
`/<locale>/substances/<slug>#<claim-id>`. Never rename either.

Text is English and German. French, Italian and Spanish readers get the English
text with a notice in their language.

## Adding a substance page

1. Add `content/substances/<slug>.json`, following `content/substances/types.ts`.
   `slug` equals the file name. Sections are any of `overview`, `effects`,
   `duration`, `risks`, `notFor`, `dose`, `call144` (a pointer to
   `call-144.json`) and `research`; leave out the ones that do not apply.
2. Every claim needs a unique id, English and German text, and at least one
   source registered in `sources.json` with the exact quote. Mark a quote that
   must not be shown `"hideQuote": true` and say why in `hideReason`.
3. `deeperResearch` (`{ "url": "…", "label": "…" }`) is optional and shows a link
   only when set.
4. Run `pnpm test`. No code and no message changes are needed.

`call-144.json`, `sources.json` and `chrome.json` are shared files, not
substances. `chrome.json` is the reviewed wording the `Substances` messages were
taken from; the pages read the messages.
