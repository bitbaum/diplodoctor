# Roadmap

created_date: 2026-09-10
last_modified_date: 2026-12-23
last_modified_summary: Recorded the design overhaul as done and item pages as waiting on a clinician read.

Where Diplodoctor is going, in the order it is going there. Nothing below is
dated on purpose, and nothing is ticked unless it is shipped and live. "Now" is
what is shipped, "Next" is being built or planned next, "Later" is wanted but
not started. Why this order: `docs/platform.md`; how it compares:
`docs/competition/chatgpt-health.md`.

## Mission and vision

**Mission.** Diplodoctor is building a global marketplace of humans in the loop
for health, so that anyone, anywhere can understand their health and reach the
right doctor or helper. AI reads and explains; it always connects you to a
person.

**Vision.**

- People own their records. They can take their lab results to the provider
  they choose and get tailored advice, including advice on their medicines from
  a provider who is allowed to give it where they are.
- Providers of every background list their own credentials (licences, schools,
  approvals or experience), and people choose whom to trust. This helps
  doctors, clinics and pharmacies reach more patients, and widens the supply of
  care.
- Care abroad as information: where a procedure or a medicine is available and
  who to ask, never a promise.
- AI reads and explains. It does not replace people; it connects you to the
  right ones.

**Sister products** (direction only): Causius does the same for legal matters, Bitbaum puts builders in the loop, and
financial advice may follow later.

**Status, honestly.** Live now: your own health file, lab reports in plain
words, measurements, the symptom check-in and Find care. The marketplace,
provider profiles, lab results taken to a provider and care abroad are Next or
Later, and are not built yet.

**How it is built.** Diplodoctor is ONE health platform: a shared core that
holds a person, their measurements, medicines, appointments, documents and
consent, and views on that core for each setting: your own file, a care-home
round, a practice, a pharmacy. We ship it in small live slices and do not fork
it into several apps. Information, not diagnosis: the numbers decide the flags,
a person decides what leaves the file, and medical advice stays with people
licensed where the patient is.

## Now

### Your personal health file, private by construction {#file}

One file, kept in this browser, that is yours.

- [x] Today, Records, and medicines, appointments and notes beside reports {#health-file}
- [x] A profile kept on this device: postcode, insurance model and the basics, with a completeness meter {#profile}
- [x] Search that forgives a typo, and filters that live in the address {#find}
- [x] Ask about your file, in a chat, answered from it with names hidden first
- [x] The file kept for you across devices, sealed on our host, for signed-in people, if they choose
- [x] Names, birth dates, addresses, insurance, patient and order numbers replaced in the browser before anything is sent {#anonymise}
- [x] Details covered on page photos before they are sent {#anonymise-photos}
- [x] An anonymised file to hand to a person you choose {#anonymise-export}
- [x] A strict content security policy and security headers {#security}
- [ ] Keys only the owner holds, so the operator cannot open the file {#keys}
- [ ] Zero-knowledge proofs wherever an identity would otherwise be exposed, starting with a licence {#zk}
- [ ] Read the text of a photographed page in the browser, so photos are anonymised automatically too
- [ ] Model providers that contractually do not train on or retain what they are sent
- [ ] An independent security review before the first real users

### Say what is wrong: a symptom check-in {#symptom}

By voice or text, in your own words, and a next step comes back.

- [x] Describe a symptom by voice or text in German, French, Italian, English or Spanish {#symptom-intake}
- [x] Red-flag rules decide urgency, written as code and never lowered by the model; an emergency shows only 144 / 112 {#red-flags}
- [x] A questions-first, information-only answer, saved to the file with a visible "Saved"
- [x] From a check-in, a one-tap route to Find care with the matching kind of doctor

### Measurements and trends {#measure}

- [x] Log weight, blood pressure and pulse, glucose, temperature, pain, sleep, steps or your own {#measure-log}
- [x] A trend chart and a "high / low" mark by arithmetic, as information and never a diagnosis {#measure-trend}
- [x] An optional reminder on this device, nothing sent anywhere {#measure-reminder}
- [x] Recent values offered to Ask as context

### Read a lab report and say what it means {#read}

A report in, a health file out, without an account.

- [x] Intake by pasted text or a photo of the report, several pages in order {#intake}
- [x] Every value extracted: name, value, unit, printed range, flag, and the line it was read from {#values}
- [x] The flag decided by comparing the numbers, not by the model; urgency never lower than the flags imply {#flags}
- [x] Plain-language information on each value outside its range, as information and never a diagnosis {#explain}
- [x] Questions to ask your doctor, written from the values outside their range {#questions}
- [x] Reports kept in the browser, with export and import {#export}
- [x] A value followed across reports in this browser, with units never converted {#trends}
- [x] The interface and the reading in German, French, Italian, English and Spanish {#languages}
- [x] Analysis through the fleet's shared model chain, with a rate limit; or your own model {#models}
- [ ] A set of real reports with known values, to measure how often extraction is right
- [ ] Reports that arrive as a PDF

### Find care {#care}

Doctors, clinics, hospitals and pharmacies near a postcode, a city or your
position. A map of who is nearby, not a recommendation or a rating.

- [x] Search by postcode, city or "use my location", by kind of care (GP, hand and bones, emergency, pharmacy) and radius {#care-search}
- [x] Call, website and directions on each place; a hint when your insurance model asks for a GP, HMO or Telmed step first {#care-hint}
- [x] Data from OpenStreetMap (Overpass), places by postcode from geo.admin.ch with Nominatim abroad; attribution shown {#care-data}
- [x] Several public map servers tried in turn, answers kept for a day, an older answer rather than none {#care-reliable}
- [x] When no map server answers, a link to OpenStreetMap's own search and a Retry, so the screen still ends in an action {#care-fallback}
- [x] Location used on demand, rounded to about 1 km, never stored or logged {#care-privacy}
- [ ] Opening hours and phone checked against a second source
- [ ] Coverage and insurance-model filters beyond the hint

### A look of its own, and one place that says what it is {#look}

- [x] A light, calm theme, dark on request, the whole look in one file {#theme}
- [x] Home in three steps, one next action per page, phone tab bar {#overhaul}
- [ ] Substance, device and method pages, after a clinician read; flag stays off {#items}
- [x] A test that keeps any theme readable (WCAG AA) {#theme-test}
- [x] Roadmap and changelog kept in this repository and rendered from the fleet map {#records}
- [ ] Problem, solution, mission and vision filled in on the Loki profile
- [ ] An OrangeCat profile, so the project can be found and funded
- [ ] A Solon organisation, so its rules can be decided in the open

## Next

### A legal opinion on the medical-device line {#mdr}

Software that interprets one person's values may be a medical device under the
Swiss MepV (which follows the EU MDR). "Information, not diagnosis", with
medical advice left to people licensed where the patient is, is the design that
keeps it clear of that; it needs a real opinion before the explanation step is promoted.

- [ ] A written opinion on whether the explanation step is a medical device, before it is promoted

### One core, several views {#core}

The same people, measurements, medicines, appointments, documents, tasks and
consent underneath every setting. Institutional data never mixes with a
personal file except by a recorded consent.

- [ ] A person record, with the owner implied in personal mode so existing files keep loading {#core-person}
- [ ] Organisations and units, with memberships that are separate from product roles
- [ ] A recorded share: what, with whom, when, revocable; the only bridge from a personal file to an institution
- [ ] Reminders beyond this device: a retest, a refill, a follow-up

### A care-home round {#round}

A round of vitals through a home, on made-up residents only, with a file to take away.

- [ ] Pick a resident, enter blood pressure and pulse, weight, glucose, temperature, pain and to-dos, then one "next resident" button
- [ ] Flags by arithmetic against prescribed or house limits, labelled as such and not an early-warning score
- [ ] An end-of-round CSV export (PDF after)
- [ ] Synthetic residents in a clearly labelled demo; nothing near real residents without an explicit yes and a legal review

### Measurement import {#import}

- [ ] Bring measurements in from a file (CSV from a meter, a spreadsheet) instead of typing each one, with a preview before anything is saved
- [ ] Say what was read, what was skipped and why; the person decides what lands in the file

### A doctor finder by insurance and cost {#finder}

Find care today shows who is near. The next step is who is near AND fits your cover.

- [ ] Filter Find care by the insurance model on your profile (family doctor, HMO, Telmed) and by whether a practice takes new patients
- [ ] What a visit may cost you (franchise, retention), explained in plain words and labelled as an estimate

### Practices and clinics {#clinics}

- [ ] A patient hands a practice their file by choice, anonymised until they decide otherwise
- [ ] A practice's patients arrive with their results read and their questions written
- [ ] A practice runs Diplodoctor on a model inside its own walls, so patient data never leaves it
- [ ] A practice's own branding and languages on its own address

### A marketplace of humans in the loop {#marketplace}

Doctors, clinics, pharmacies, therapists and other helpers offer their work to
people anywhere and reach more patients; people find the right human for their
question. Listings and payment run on OrangeCat services, global from the
start. Today Find care links to [OrangeCat's service listings](https://orangecat.ch/discover?type=services);
nothing is listed or vetted by Diplodoctor yet.

- [ ] Medical goods and services found through OrangeCat, from Diplodoctor, with the seller's own rules shown
- [ ] Assistants and licensed professionals offer their work as OrangeCat services and are paid there, in any currency
- [ ] How helpful people found a provider, shown on their profile, from the people they helped
- [x] The rules: what an AI model may say, what an assistant's view is, what only a licensed professional may give, and who may be pseudonymous {#people-rules}
- [ ] Admission, labelling and evaluation rules adopted by a recorded vote on Solon

### Provider profiles, with credentials the provider lists {#providers}

Providers of every background say who they are: licences, schools, approvals
or experience, listed by the provider and labelled as self-declared until
checked. People choose whom to trust. Medical advice stays with professionals
licensed where the patient is.

- [ ] A profile where a provider lists licences, schools, approvals and experience, each labelled self-declared or checked
- [ ] What each provider may offer where the patient is, shown on the profile: information, an assistant's view, or medical advice from a licensed professional
- [ ] A licence proven with a zero-knowledge proof against the public register, so a licensed professional can stay pseudonymous

### Take your lab results to a provider you choose {#to-provider}

Your results go to a provider only when you decide. This builds on the
anonymised export that is live today.

- [ ] "Have a person look at it": an anonymised file handed to a provider you choose
- [ ] Tailored advice back in your file, including advice on your medicines from a provider who is allowed to give it where you are
- [ ] Each hand-over recorded and revocable

### Health matters worked by an agent {#matters}

A health matter is any concern to be handled. The agent keeps the timeline,
drafts, and proposes anything outward for the owner to approve.

- [x] Accounts of our own, optional, pseudonymous by default: email and password, link, passkey, two-factor, OrangeCat and the shared sign-in
- [ ] One account across the fleet without a second sign-up
- [ ] A timeline of results, visits and documents; family history
- [ ] Drafts proposed for the owner to approve: an appointment request, a letter to the Krankenkasse
- [ ] A dispute with an insurer handed to Causius
- [ ] Caring for someone else, with their consent recorded and revocable

## Later

- [ ] Pharmacies as partners for medication packs and supply lists, not a dispensing system
- [ ] Hospitals on the same core, behind their own systems, not a replacement for them
- [ ] A medication round with a second check, after the care home's own process is confirmed
- [ ] Devices, such as a Bluetooth blood-pressure cuff, once hardware is approved; Web Bluetooth works on Android and Chrome, not on iOS
- [ ] The EPD (elektronisches Patientendossier)
- [ ] Android Health Connect, Apple Health export, Garmin, Withings, Oura, when a person needs them
- [ ] Home diagnostics, ordered and read through a licensed professional
- [ ] More languages where there are readers; the five already shipped are the Swiss three, English and Spanish
- [ ] Look: more themes beside the first, one file each

### Care abroad and medical tourism, as information {#abroad}

Where a procedure or a medicine is available abroad, and who to ask:
information, never a promise. It needs legal and quality rules (who may offer
what, where, with what recourse) before anything is listed.

- [ ] Where a procedure or a medicine is available abroad, with who to ask and what to check first
- [ ] Legal and quality rules adopted before any provider abroad is listed
