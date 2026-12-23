# Architecture

created_date: 2026-12-23
last_modified_date: 2026-12-23
last_modified_summary: Noted that a red production audit blocks Deploy.

Diplodoctor is one Next.js app. Health data stays in the browser unless a
signed-in person turns on the sealed account copy. The medical card never
leaves the device.

## Surfaces

- `app/[locale]/…` pages, five languages, prefix always on.
- `components/kit/` reusable parts meant for Causius and Skif as well:
  NextStepCard, CollapsibleSection, EmergencyBox, ClaimWithSource,
  SourceYearBadge, AnchorLink, RangeBar, DistanceRings, MoleculeConstellation,
  Rotorelief, FloorBand, BottomTabBar.
- Shared fleet packages: sitekit masthead and footer, design-tokens, chartkit
  Sparkline and Meter.

## Data

- Reports, measurements, medicines, appointments, notes, profile: browser
  store (`lib/store.ts`).
- Medical card: browser only, not part of account sync.
- Item pages: one JSON file per slug in `content/substances/`, loaded by
  `content/substances/types.ts`. Flag `SUBSTANCE_PAGES=on`.

## Reading a report

`lib/analyze.ts` asks a model for one JSON object. `lib/report.ts` decides
flags by comparing numbers. The model cannot lower urgency.

## Release

Work lands on `next`. A pull request into `main` runs CI (`verify` and
`integration`) and the production dependency audit. A red audit stops Deploy.
A green `main` deploys through `.github/workflows/deploy.yml` to the box
(`diplodoctor-app.service`). Overrides for advisories that still fail that
audit live in `pnpm-workspace.yaml`.
