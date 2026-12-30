# Agents

<!-- fleet:rules:begin — generated from bitbaum/fleet templates/agent-rules.md; edit it there, not here -->

## Org rules

Read `bitbaum/fleet` `AGENTS.md`, `SHARED.md` and the registers it names before
inventing a host, a name, a page or a shared behaviour. Do not copy their facts
into this file.

- **Packages first.** If a `@bitbaum/*` package (or `bip-kit`, `limitkit`,
  `threadkit`, `ai-forms`) already does it, use it and fix a defect in the
  package, not in this app. Every chat is `@bitbaum/chatkit`, every search box
  `@bitbaum/searchkit`, every chart `@bitbaum/chartkit`, accounts
  `@bitbaum/accountkit`, model calls `@bitbaum/ai-kit`. Review this product's
  `package-plan.json` before building anything. When a second product needs
  what one product built (a map, a globe, a calculator), extract it into a
  package before writing the second copy.
- **The experience belongs to the package.** Anywhere a person types words
  there is a microphone (`@bitbaum/chatkit`: `Composer`, `DictationField`);
  articles are `@bitbaum/writingkit/react`, comments are chatkit's
  `CommentThread`, header, menu, tab bar and footer are `@bitbaum/sitekit`.
  Apps own brand, words and backend, not the behaviour or the layout. If a
  component cannot do what the product needs, extend the package in the same
  session (fleet `AGENTS.md`, "The experience belongs to the package").
- **A gap is a task, not an answer.** Never end the work, or a reply, at "not
  supported" or "not available". When a source cannot be read or a case does
  not fit the model, find another way (another format or publisher, the
  official tool measured, the model extended) and do it. What truly cannot be
  done yet is tracked with its plan, never presented as a limit of the product.
- **Work from the plan, and keep it true** (the owner, 2026-12-26). The plan is
  `docs/prd/<name>/PRD.md` where there is one, else `ROADMAP.md`. Read it
  before you start; with Loki's tools connected, `loki_plan_read` shows it with
  the owner's newest changes. In the same pull request, tick what you finished
  and write in what was decided or added. End a commit message with
  `PRD: <item ID>` where the item has one, or `PRD: none, <why>`. Loki lists
  what was built and is in no plan.
- **We improve as we work.** Every session leaves the system better at the
  next one. When something fails, fix the cause where it lives (package,
  template, check, prompt, these rules) and add the check that would have
  caught it. Before building what a lab already ships (Claude, ChatGPT, Grok,
  Gemini, Cursor), study how theirs works and take the good parts. Write what
  the next agent needs where it will read it, dated (fleet `AGENTS.md`, "We
  improve as we work").
- **We only pay when somebody pays us** (the owner, 2026-12-23). A person's own
  AI key pays for itself: we are the plumbing. A subscriber's models are paid
  out of what they paid, never more. Everybody else gets free models and a
  clear offer to subscribe or bring a key. No spending on free users, tools or
  ads until the owner sets a loss budget in the back office
  (`@bitbaum/adminkit/spend`, `AiMoney`); do not propose any. Never write a
  second set of these limits in an app (fleet `AGENTS.md`, "Money").
- **Every page leads to an action.** What a reader learns, they can act on
  from the same screen: file, pay, apply, compare, ask, contact.
- **One shape per kind.** Things of the same kind look the same and sit in the
  same place (fleet `AGENTS.md`, "One shape per kind").
- **Designed, not generated.** Before building or restyling a screen, follow
  the `bitbaum-design` skill in `@bitbaum/design-tokens` (from 1.8.0:
  `.claude/skills/bitbaum-design` after `pnpm exec design-tokens-skill`, or
  `node_modules/@bitbaum/design-tokens/skills/bitbaum-design/SKILL.md`): one
  art direction, built on the tokens, then screenshotted with its `look.mjs`
  and fixed until it holds up. A visual pull request carries its screenshots.
- **GitHub Actions is CI and deploy** (decided 2026-12-23). Checks and deploys
  run on GitHub Actions. Gitea is an optional mirror.
- **One big PR per deployable unit.** Batch related work. Merge only when
  checks are green and the PR has no hold label. No duplicate CI runs. Open a
  non-draft pull request and leave it. Never merge by hand, through the merge
  API, with `--auto` or with an admin bypass. Never force-push a shared
  branch. Never use `--no-verify`.
- **Open source by default.** Existing public repos stay public. Private data
  (legal case, finances, other people's details, secrets) never goes in a repo.
- **Nothing made up.** A fact on a page or in a doc needs a source that was
  opened; where there is none, the line is removed or softened. A gap is
  filled with sourced data, never with a guess.
- **Bitcoin orange is for Bitcoin and top-of-funnel actions only.**
- **No model identifier** in anything pushed to a repository.
- Before you finish, run `node <fleet>/scripts/ci/docs-truth-audit.mjs --dir .`:
  the same check the sweep runs on every pull request.

<!-- fleet:rules:end -->

Read `bitbaum/fleet` `AGENTS.md` and the registers it names before inventing a
host, a name, or a page. Do not copy those facts into this file.

Repo-only notes live below this line.

- **Finish to production.** An instruction from the owner is done when it is
  live on diplodoctor.orangecat.ch, not when a pull request is open. Open a
  non-draft PR, let CI go green and the fleet's auto-merge sweep
  (`auto-merge.yml`) merge it, watch the Deploy run, and check the live site.
  `live-check.yml` asks the live site from outside after every deploy; a red
  Live check means the product is not working, whatever Deploy said.
- Run: `pnpm install`, `pnpm dev`. Check before pushing: `pnpm run verify`
  (format check, lint, typecheck, tests, build).
- Tests are Vitest, next to the code they test (`lib/*.test.ts`,
  `i18n/parity.test.ts`). They are hermetic. `pnpm run test:integration` drives
  sign-up and sign-in against a throwaway `*_test` Postgres (CI provides one).
  `pnpm run check:analyze` and `pnpm run check:ask` are the checks that call a
  real model; they need a vendor key and are not in CI. Run `check:ask` after
  changing the ask prompt.
- Every string a reader sees lives in `messages/{en,de,fr,it,es}.json`; the
  parity test fails on a missing key or a changed argument. English is the
  source. German uses Swiss spelling (ss, never ß). Link with
  `@/i18n/navigation`, never `next/link`, so a reader on `/de` stays on `/de`.
  Every page is under its language prefix (`localePrefix: "always"`); see
  `i18n/routing.ts` for why the unprefixed default broke Causius in production.
- **A medical record is the most private thing here. Security and privacy are
  not negotiable, whatever else is.** A report leaves the browser only after
  `lib/redact.ts` has anonymised it; nothing about a report is stored or logged
  on the server, except the file a signed-in person chooses to keep there,
  sealed (`lib/health-file.ts`); the CSP in `lib/security.ts` stays nonce-based with
  `connect-src 'self'`. A change that loosens any of these needs a reason
  written next to it.
- **This repository is public and the product handles medical reports.** No
  real person's report, name, birth date, insurance or order number goes into
  the code, the tests, the sample or a commit message. `lib/sample.ts` is
  invented.
- **Information, not diagnosis.** Do not weaken the system prompt's refusal to
  diagnose, advise on a medicine, or reassure. There are three kinds of help (any
  AI model, a health assistant, a licensed professional) and the labels on
  `/people` say what each is allowed to do. An assistant is anyone, evaluated by
  the people they helped, whose view is an opinion; a licensed professional's
  licence is verified and may be proven by a zero-knowledge proof so they can stay
  pseudonymous. Do not blur those labels: who may give medical advice where the
  patient is treated is set by law, not by us. There is no "Diplodoctor model" —
  the AI is whichever model answers; never write copy that implies a proprietary one.
- **The model reads; code decides.** A flag comes from `computeFlag` in
  `lib/report.ts`, and `attention` can never be lower than `attentionFloor`
  implies. Do not move either decision back into the prompt.
- The report (`lib/report.ts`) is the one shape the reading produces, the
  browser stores and Export writes. Change the zod schema, not a copy of it.
- The model call is `@bitbaum/ai-kit`'s `complete()` in `lib/analyze.ts`. Do not
  add a vendor SDK, a hand-rolled fetch to a model, or a pinned model id.
- **The look is `app/theme.css` and nothing else.** Colour, faces, radii, headline
  case and action style are values there; components use semantic tokens only
  (`bg-surface-base`, `text-fg-secondary`, `rounded-surface`, `bg-accent`), never a
  hex, a palette colour or a one-off radius. `lib/theme.test.ts` enforces AA contrast
  in light and dark, so restyling is safe. The owner asked (2026-10-14) that Diplodoctor
  look different from OrangeCat/Loki/Solon (light, calm, not black and orange) and that a
  change like "red and white" or "more gothic" stays a one-file edit; keep it so.
  `globals.css` defines no token of its own. Whether a capability works today is decided
  only in `lib/capabilities.ts`.
- **Words are a cost.** A landing page is a decision to try, not a document: `lib/copy-budget.test.ts`
  holds Home, the intake form, the report page and `/people` to a word budget, and depth lives one
  click away. Before adding a sentence, ask who reads it and what they do next; if nobody does,
  cut it. Use `<details>` for what only some people need.
- **Zero-knowledge proofs are the fleet's ethos, applied here where an identity would
  otherwise be exposed:** proving a licence without revealing who holds it, and later other
  claims. They are planned; no page may say they exist until they do.
- Diplodoctor and Causius (and the accounting product later) approach the same problems the
  same way and are built the same way, so they coexist: same packages, same privacy
  pattern, same three kinds of help. They differ in their theme and their domain.
- Nothing is claimed on a page unless it is true today. No invented clinicians,
  ratings or testimonials.
- `ROADMAP.md` and `CHANGELOG.md` are the public record; Loki's fleet map
  ingests them and the site reads the map back. A user-facing change adds a
  changelog line in the same pull request.
