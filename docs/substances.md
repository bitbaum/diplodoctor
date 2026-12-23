# Substances, devices and methods

created_date: 2026-12-13
last_modified_date: 2026-12-23
last_modified_summary: Documented treats, notFor and the optional history strand on the item schema.

Health information in plain words, from prescription medicines to other
substances, and later devices and methods. Legal status never decides what
gets a page. Conventional and alternative claims get the same evidence grade.

Routes: `/<locale>/substances` and `/<locale>/substances/<slug>`. They answer
404 unless `SUBSTANCE_PAGES=on`, are always `noindex`, and are linked from no
menu, footer or sitemap. Publishing is the owner's decision, after a clinician
read.

Slugs and claim ids are permanent: other sites cite
`/<locale>/substances/<slug>#<claim-id>`. Never rename either.

Text is English and German. French, Italian and Spanish readers get the
English text with a notice in their language.

## Adding a page

1. Add `content/substances/<slug>.json`, following `content/substances/types.ts`.
   `slug` equals the file name. Set `kind` to `substance`, `device` or `method`.
2. Required fields: name, reviewStatus, lastChecked, sections. Optional:
   `smiles` (draws the faint molecule), `summary` (one sourced line on the
   index), `dependence` (`high` / `low` / `unknown`, sourced).
3. Sections may include `overview`, `treats` (what it treats or does not),
   `notFor`, `risks`, `effects`, `duration`, `research`, `history`, `call144`.
   `history` is the optional history-of-medicine strand. `dose` is reserved
   and must never hold a dosing instruction.
4. Every claim needs a unique id, English and German text, at least one source
   in `sources.json`, and an `evidence` grade: `systematic-review`, `rct`,
   `observational`, `case-report`, `expert-opinion` or `traditional-use`.
5. Mark a quote that must not be shown `"hideQuote": true` and say why.
6. Run `pnpm test`. No code change is needed for a new item of an existing kind.

No dosing instructions, no sourcing or acquisition information.

`call-144.json`, `sources.json` and `chrome.json` are shared files, not items.
