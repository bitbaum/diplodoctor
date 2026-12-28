# Changelog

created_date: 2026-09-10
last_modified_date: 2026-12-28
last_modified_summary: Page words corrected where they said more than the code does.

What changed for the people who use Diplodoctor, newest first. Every entry
comes from a change merged into this repository; where there is a number in
brackets, it is the pull request to read for the detail.

## 2026-12-28 — The pages say only what is true

### Changed

- **Security** named no outside script and said requests go only to this
  site. It now names the feedback widget, which Loki serves and which talks to
  Loki, and says that speech goes through our server to a speech service.
- **Photos:** Home, Today, the report form and the platform page said names
  are removed in your browser. That is true for text; on a photo you cover
  them yourself, and the pages now say so.
- **The footer and the page description** said AI "connects you to the people
  you choose". They now say it helps you find care near you, and that the
  marketplace is planned and not built.
- **Your own model key** "stays in your browser" became: kept in your browser
  and sent with each reading to reach your provider.
- **Ecosystem** said one OrangeCat account opens every product, and that
  sign-in with OrangeCat was planned. It now says what is true here: you can
  sign in with an OrangeCat account, and handing a dispute to Causius is planned.
- **Keep my file in my account** no longer says the server is in Switzerland;
  no place is named until it is confirmed.

## 2026-12-23 — A clearer front door, and sourced item pages behind a flag

### Changed

- **Home** tells how it goes in three steps, with one button. A faint spiral
  and a floor band appear on Home only.
- **Today** opens with one next step, then the file. On a phone, a tab bar
  holds Today, Ask, Find care and Records.
- **Find care, reports and the medical card** follow the same quieter layout:
  one obvious next action, less competing copy. The card puts allergies first
  and keeps the QR beside the text.
- **144** sits in the header on every page.

### Added

- **Item pages** for substances (and later devices and methods) stay off
  unless `SUBSTANCE_PAGES=on`, and are never indexed. Each claim keeps its
  source, year and a stable anchor.

## 2026-12-13 — A private medical card

### Added

- **Medical card** (from Today): allergies, regular medicines, key conditions
  and who to call, on one high-contrast card with a QR code of the plain text.
  Show it full screen or print it. It is kept only on your device, is not part
  of the copy in your account, and medicines, contact and birth year from your
  file are offered for you to add.

## 2026-12-04 — QA walk: lasting problems, better Find care matches

### Fixed

- **A problem that has lasted weeks is no longer called routine.** If a symptom
  has lasted two weeks or more and you can no longer do something (grip, walk,
  lift), or it is not getting better after an injury, the check-in says at
  least "soon" and points to a GP or a specialist, whatever the model answered.
- **Find care, hand and bones:** a place needs an orthopaedics, hand-surgery or
  trauma tag (or such a name); "sport" in a name alone no longer counts, and
  practices listing many unrelated specialties are out unless one is orthopaedics.
  Orthopaedics and hand surgery rank above sports medicine.
- **Find care, GPs:** gynaecology, Spiraldynamik and aesthetic or surgical
  clinics are no longer shown as GPs; practices tagged only general rank first.
- **Opening hours in plain words:** "Open 24 hours" and "incl. public holidays"
  in every language, and hours that cannot be read are hidden, not shown raw.
- **Find care on a phone:** after a search the results come into view.
- **Roadmap:** goals show as Now, Next or Later as in ROADMAP.md, with a short
  lead about what is live.

## 2026-12-04 — A walk through every page, fixed

### Fixed

- **The home page no longer shows raw text** ("Home.can.ask.title") in place of
  the Ask card, in any language, and a test now fails when a message the home
  page uses is missing in a language.

### Changed

- **Find care drops more look-alikes.** Physiotherapy, ear-nose-throat and
  aesthetic practices no longer show as GPs (any spelling, "Ästhetische" too),
  and untagged therapy centres no longer show under hand and bones unless they
  are tagged orthopaedics or hand surgery.

- **Find care matches better.** A GP is a doctor tagged general, family or
  internal medicine, or an untagged one whose name does not say eye, foot,
  psychiatry, Chinese medicine, dental, skin or children's medicine; "hand and
  bones" is orthopaedics, hand surgery, trauma and sports medicine, never
  dermatology, neurosurgery or radiology. You choose 2, 5, 15 or 30 km next to
  the search (kept in the address), the insurance note is always the first
  thing above the results, and a link with a kind of care and a postcode
  searches by itself.
- **Measurements:** with one reading you see the value and "Log again to see
  your trend", blood pressure names its two lines, the doubled axis label is
  gone, and after saving there is a link to Today.
- **Records** read "Blood pressure 128/82 mmHg, pulse 72" instead of a stored key.
- **Profile** saves with a visible "Saved", asks only for what Find care and Ask
  use (optional fields no longer count towards the meter), and uses two columns
  on wide screens.
- **Symptom check-in** shows what was understood first, with an icon and a
  three-step "how soon" scale written out in words.
- **Today** stacks measurement cards in one column on small phones and shows
  the profile as a card with a button.
- **Roadmap** opens with two sentences and a "More" toggle, and each goal says
  Now, Next or Later instead of "0% recorded progress".
- **Ask** says what it can see: how many measurements and symptoms, and how
  complete the profile is, counted on your device.

## 2026-12-04 — Find care that works, and the platform roadmap

### Changed

- **Find care asks servers that answer, and no longer cuts results short.** The
  Swiss and French OpenStreetMap servers come first, and doctors are no longer
  lost behind pharmacies in a busy area.
- **Find care no longer stops when one map server is busy.** It now asks
  several public OpenStreetMap servers in turn, remembers one that failed for a
  few minutes, keeps an answer for a day and shows an older one rather than
  none. Your position is still rounded to about 1 km and not stored or logged.
- **When no map server answers, you still get a next step.** The screen says
  the map service is busy, offers "Open the map search" (OpenStreetMap's own
  search for what you typed) and a Retry button, in all five languages.
- **The roadmap, changelog and README describe one health platform**: your
  personal file, symptom check-in, measurements and Find care are live; goods
  and services through OrangeCat, a care-home round and practices are next;
  care abroad, pharmacies and hospitals are later, with the rules they need
  said plainly. New: `docs/platform.md`.
- "Browse OrangeCat" on Find care now opens OrangeCat's service listings.

## 2026-12-04 — Find care, measurements, a profile, and a calmer look (#119)

### Added

- **Find care** (`/care`, replaces People). Type a postcode or city, or tap
  "Use my location"; see doctors, clinics, hospitals and pharmacies from
  OpenStreetMap, nearest first, with call, website and directions. Your
  position is rounded to about 1 km and not stored or logged.
- **Log a measurement**: weight, blood pressure, glucose, temperature, pain,
  sleep, steps or your own. One tap from Today, a trend chart, a "high/low"
  mark by arithmetic (information, not a diagnosis) and an optional reminder
  on this device. Recent values go to Ask.
- **A profile** (`/profile`) kept on this device, with a completeness meter.
- **Symptom check**: a button to find a GP or specialist near you; an
  emergency shows only emergency guidance (144 / 112); the result takes the
  screen; a visible "Saved".

### Changed

- Calmer screens, one main button each, 144 and 112 in the footer, and the
  feedback button out of the lower-right corner.
- Report: a clear "values within range" button, numbers in your language's
  format, one name per measurement. An appointment no longer shows "GP" twice.
- A symptom check that gets an unreadable reply now tries the next free model
  before giving up. Errors on our side say so and offer Retry.

## 2026-11-15 — One header, one footer, one kind of field

### Changed

- **The header and footer are the fleet's.** The menu, its phone fold and the
  footer now come from the shared site package, so a fix made there reaches
  Diplodoctor without a change here. On a phone the header holds the menu and
  sign-in; the languages and the light/dark switch are at the foot of the page.
- **Every field looks the same.** Names, dates, the search box and the boxes
  with a microphone now share one background, border and label, instead of
  two that did not match.

## 2026-11-15 — Speak a note

### Added

- **Speak instead of typing.** A record's note, the notes on a medicine or an
  appointment, and the text of a new report have the same microphone as Ask;
  the words come back into the box to edit. Nothing about the audio is kept.

## 2026-11-01 — The assistant asks before it advises

### Added

- **Speak your question.** Ask has a microphone, like every other chat in the
  fleet; a take lasts until you press done and comes back as text you can edit
  before sending. Nothing about the audio is kept. (#68)

### Changed

- **A symptom gets questions first.** Tell the assistant about a symptom with
  no report shared and it asks up to four short questions (where, since when,
  what makes it worse, what you tried), then uses your answers: what such
  details commonly go with, general self-care, which signs mean seeing a doctor
  soon, and a short note for the doctor. It asks whenever you invite it to.
  (#69, #71, #72)
- **Your language, not the page's.** Answers come in the language you write
  in, also from OrangeCat's bot chats, which always ask in English. (#70)
- **Reply buttons that answer.** Under its questions, the one-tap replies are
  answers to them ("Since yesterday", "After a fall"), not "I have more info".
  (#71, #73)

### Fixed

- **No medicine by name.** The assistant never names a medicine, painkiller,
  cream or supplement, not even one sold without a prescription; a German
  answer had suggested ibuprofen. (#70)
- **No report you never shared.** A symptom answer no longer opens with "I
  can't see your report". (#71, #72)

## 2026-10-26 — Shared account lifecycle

### Changed

- **Shared account recovery and sign-in.** AccountKit supplies account screens
  and runtime, including recovery and consistent second-factor enforcement.
  Existing accounts, health-file ownership and product roles retain their tables.

## 2026-10-26

### Fixed

- **Readable roadmap and changelog labels.** Development pages now use their
  own translation namespace in all five languages, separate from medical records.

## 2026-10-15

### Added

- **Keep your file in your account, if you choose.** One switch in Account.
  The file is kept sealed on our server and follows you to any device you sign
  in on. Off by default; turning it off deletes the copy.
- **Ask about your own file.** Questions answered from your records only, with
  names hidden before anything is sent. Information, not a diagnosis.

### Changed

- **A health file, not a report reader.** The header is now Today, Records and
  People. Today shows what is next, the latest results and your medicines;
  Records is everything in one list you can search (a typo still finds it) and
  filter, and you can add medicines, appointments and notes beside reports. The
  home page says so in fewer words.

### Added

- **Accounts, if you want one.** Sign in with email and password, a link,
  a passkey, two-factor, OrangeCat or the shared sign-in, in all five languages.
  Reading a report still needs none, and nothing health-related is stored on
  the server.

### Changed

- **Much less to read.** The home page went from about a thousand words to a
  couple of hundred: what it is, one value read, how it works, why it is
  private, and who can help. The depth moved to Platform and Security; the
  intake form, the report page and People were cut by a quarter to a third. A
  test now holds each page to a word budget. {#less-text}
- **Warm paper and pine green, not clinical blue.** Blue is every hospital's
  colour. The look is one file (`app/theme.css`), so it stays a one-line change.
  {#colour}
- **Every control in the header and footer is at least 44px**, at phone, tablet
  and desktop width, in all five languages. {#targets}

## 2026-10-14 (later)

### Changed

- **Three kinds of help, said honestly.** Any AI model (there is no "Diplodoctor
  model"; it is whichever model answers), a health assistant anyone can be, under
  a name or a pseudonym, whose view is an opinion and whose helpfulness will be
  shown, and a licensed professional, whose licence can be proven without
  revealing who they are. `/clinicians` is now `/people`. Nobody is listed yet and
  the pages say so; the zero-knowledge licence proof is planned. {#people}
- **A look of its own.** Light and calm by default, dark on request or when your
  device asks, with a toggle in the header. The whole look is one file,
  `app/theme.css`, and a test keeps any change readable. {#theme}

## 2026-10-14

### Added

- **Read a lab report.** Paste it or photograph its pages, in any language. Every
  value comes out with its unit, its printed range and the line of the report
  it was read from. {#read}
- **The numbers decide, not the model.** Whether a value is outside its range is
  worked out by comparing it with the printed bounds, and the urgency shown can
  never be lower than the values imply. {#flags}
- **What it means, as information.** A plain explanation for each value outside
  its range, questions to take to your doctor, and the words of a non-lab
  document explained. Never a diagnosis. {#explain}
- **Follow a value over time.** When the same measurement is in an earlier report
  in this browser, the earlier value and the direction are shown. Units are
  never converted. {#trends}
- **Private by construction.** Names, birth dates, addresses, insurance, patient
  and order numbers are replaced in your browser before anything is sent;
  reports live in this browser only; an anonymised file can be exported for a
  clinician. {#privacy}
- **Five languages.** The whole site and every reading in English, German,
  French, Italian and Spanish. {#languages}
- **Your own model.** Connect an API key and the reading runs on your own
  budget; the key stays in your browser. {#own-model}
- **Roadmap, changelog and the rules for clinicians**, said plainly, with
  nobody listed who does not exist. {#records}
