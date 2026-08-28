# Tutoring Enrollment & Hub — End-to-End Flow

This document describes the student-facing tutoring flow built on top of the
existing tutor onboarding system: how students discover specialists, build a
session, pay through Stripe, and land in their own tutoring hub. It also
explains every piece of state — `localStorage`, Firestore documents, and Cloud
Functions — that powers the flow.

---

## 1. High-Level Flow

```
/specialists  (BMESpecialist)
        |   pick a specific course/device/guide/outside-subject button on a card
        v
/build-my-session  (BuildMySession)
        |   primary subject = chosen on /specialists
        |   secondary suggestion = random other subject from same tutor
        |   "Add to My Enrollment" or "No Thanks"
        v
/enrollmentSummary  (EnrollmentSummary)
        |   fetches tutor + subject info for every selection
        |   "Proceed to Payment"  -->  createTutorEnrollmentSession (Cloud Fn)
        v
Stripe Checkout (hosted)
        |   user pays with card
        v
/youIn?session_id=...&type=tutoring  (YouIn)
        |   confirmTutorEnrollment (Cloud Fn)
        |   writes tutoringSubscription map + student docs + paymentHistory
        v
/tutorHub  (TutorHub)
        |   reads users/{uid}.tutoringSubscription
        |   shows next live lecture + cohort cards
```

Every page in this flow is fully dynamic: data flows from Firestore + localStorage
through React state into rendered cards. The only static pieces are visual
constants (icons, prices per session, cohort length).

---

## 2. Pages, Files & Routes

| Route                | Component                                              | Source file                                            |
| -------------------- | ------------------------------------------------------ | ------------------------------------------------------ |
| `/specialists`       | `BMESpecialist`                                        | `src/Tutor/BMESpecialists/BMESpecialist.jsx`           |
| _(card row)_         | `SpecialistCard`                                       | `src/Tutor/BMESpecialists/SpecialistCard.jsx`          |
| `/build-my-session`  | `BuildMySession`                                       | `src/Tutor/buildMySession/buildMySession.jsx`          |
| `/enrollmentSummary` | `EnrollmentSummary`                                    | `src/Tutor/enrollmentSummary/enrollmentSummary.jsx`    |
| `/youIn`             | `YouIn` _(handles Stripe redirect + payment confirm)_  | `src/Tutor/youIn/youIn.jsx`                            |
| `/tutorHub`          | `TutorHub`                                             | `src/Tutor/tutorHub/tutorHub.jsx`                      |
| _(cohort cards)_     | `CohortCard`                                           | `src/Tutor/components/CohortCard/CohortCard.jsx`       |

---

## 3. Data Sources Used Per Page

### `/specialists`

Reads:

- `tutorAccounts` — every doc with `activated === true`.
- For each tutor: full `teachingSelections` array (already on the tutor doc).
- For each tutor: subcollections `selectedCourses`, `selectedDevices`,
  `selectedGuides`, `outsideSubject` — used to pull each subject's
  `createdAt` (per-subject) and `schedules.days` if the array entry
  doesn't carry it.
- `courses`, `products`, `bmessence_module` — used as a fallback to resolve
  subject images by `selectedItemId` if the subject's own `imageUrl` is empty.

Renders:

- A card per activated tutor.
- Each card shows **at most 2 subjects**, picked at random per visit
  (Fisher–Yates shuffle slice). The full set is preserved for search-filter
  matching only.
- Cohort start/end on each subject is computed from the subject's `createdAt`:
  takes the **day-of-month** from `createdAt` and stamps it onto the **current
  month** for "start" and the **next month** for "end". E.g. `createdAt = 30
  March` → `May 30th – June 30th`. Day-of-month is clamped if the target month
  is shorter (e.g. day 31 in February → 28 / 29).
- Schedule (e.g. `Mon & Wed · 7:00 PM - 9:00 PM`) is derived from
  `schedules.days` in the subject doc / teaching-selection. Day keys are full
  English names (`Monday`, `Tuesday`, …) and times are 24h `HH:MM`; the page
  abbreviates day names and converts times to 12h AM/PM.
- Spots remaining is a deterministic `(hash(subjectId) % 7) + 2` per-subject
  number so it stays consistent across renders for the same subject.

When a card button (`Join now` / `Enroll in next cohort`) is clicked:

```js
localStorage.setItem("selectedTutorId",   <tutor uid>);
localStorage.setItem("selectedSubjectId", <selectedItemId>);
localStorage.setItem("selectedSubjectType", "course"|"device"|"guide"|"outsideSubject");
navigate("/build-my-session");
```

### `/build-my-session`

Reads:

- `tutorAccounts/{tutorId}` — for the chosen tutor.
- For both the **primary** (matches `selectedSubjectId`) and a randomly chosen
  **secondary** subject from the tutor's other `teachingSelections`:
  - `tutorAccounts/{tutorId}/{subcollection}/{subjectId}` — for `imageUrl`,
    `createdAt`, `schedules.days`.
  - Source collection (`courses` / `products` / `bmessence_module`) — fallback
    image when the subject doc has none.

Renders:

- **Left card** = primary subject (with the selected tutor, schedule, cohort
  start/end derived from this subject's `createdAt`).
- **Right card** = secondary suggestion ("`{firstName}` also teaches `{subject}`")
  with its own dates / schedule.
  - Random per page load if the tutor teaches more than one subject.
  - Hidden cleanly if the tutor only teaches one subject.

Buttons:

- **Add to My Enrollment** — appends the secondary to `enrollmentSelections` in
  localStorage, hides the right card, centers the left.
- **No Thanks** — hides the right card, centers the left.
- **Browse More Tutors** → `/specialists`.
- **Proceed to Enrollment summary** → `/enrollmentSummary`.

The primary subject is automatically added to `enrollmentSelections` on first
load (idempotent; won't duplicate on re-visit).

`enrollmentSelections` shape:

```ts
type EnrollmentSelection = {
    tutorId:      string;
    subjectId:    string; // = selectedItemId
    subjectType:  "course" | "device" | "guide" | "outsideSubject";
    itemName:     string;
};
```

Stored as JSON under `localStorage.enrollmentSelections`.

### `/enrollmentSummary`

Reads:

- `enrollmentSelections` from localStorage.
- For each entry, in parallel:
  - `tutorAccounts/{tutorId}` → tutor name, `specialistType`.
  - `tutorAccounts/{tutorId}/{subcollection}/{subjectId}` → image, `createdAt`,
    `schedules.days`.
  - Source collection — image fallback.

Renders:

- One **date block** + one **info row** **per subject**, paired top-to-bottom:
  ```
  Subject 1 date  (Time for cohort start + Cohort start/end)
  Subject 1 info  (icon · tutor · subject · day · time + price line)
  Subject 2 date
  Subject 2 info
  ...
  + 2 static bonus rows (BMEssentia Assistant + 5 BMEssence Vault Guides)
  ```
- Total at the bottom: `enrollment.length × $400/month` (8 sessions × $50).
- "Time for cohort start" = floor of (subject's cohort start date − today),
  clamped to ≥ 0.

Buttons:

- **Adjust My Enrollment** → `/build-my-session`.
- **Proceed to Payment** → calls Cloud Function `createTutorEnrollmentSession`
  and redirects to the returned Stripe Checkout URL via `window.location.href`.

### `/youIn` (post-payment landing)

Stripe redirects here after a successful charge:

```
https://bmessentia.com/youIn?session_id=cs_live_...&type=tutoring
```

On mount the page:

1. Reads `session_id` and `type` from the URL.
2. If both present and the user is signed in, calls Cloud Function
   `confirmTutorEnrollment({ sessionId })` exactly once (guarded by `useRef`).
3. On success, clears the localStorage keys used by the flow:
   - `enrollmentSelections`
   - `selectedTutorId`, `selectedSubjectId`, `selectedSubjectType`
   - `selectedSubjectId2`, `selectedSubjectType2`
4. Strips `session_id` and `type` from the URL so a refresh doesn't try to
   re-confirm.
5. Shows the existing congratulations content. The "Enter My Tutoring Hub"
   button is disabled while confirmation is in flight.

### `/tutorHub`

Reads:

- `users/{uid}.tutoringSubscription` — the canonical source of the user's
  active enrollment, written by `confirmTutorEnrollment`.
- For each `items[i]` in that map:
  - `tutorAccounts/{tutorId}` → tutor name, photo, `specialistType`.
  - `tutorAccounts/{tutorId}/{subcollection}/{subjectId}` → image, schedule.
  - Source collection — image fallback.

Renders:

- **Header** "My next Live Lecture is coming up" with the soonest upcoming
  session across **all** active subjects:
  `Academic Specialist · Hasan Khalid · MRI · Monday · June 2nd · 7:00 PM - 9:00 PM`
- **Active cohort cards** — one per active subject, each showing:
  - **Title above the card**: `Time for cohort start: <N> Days` (orange accent
    on the count). `daysUntilNext` is the floor difference between today and
    the next valid scheduled day for that subject.
  - Course image, course name, tutor avatar + name, specialist icon.
  - `cohortDays` (e.g. `Mon & Wed`), `cohortTime` (12h AM/PM, e.g. `7:00 PM
    - 9:00 PM`), `nextLectureDate` (e.g. `July 7th`).
  - `lecturesRemaining / totalLectures = max(0, 8 − pastSessionsSinceEnrollment)
    / 8`. Past sessions are counted day-by-day from `enrolledAt` to today,
    matching only valid scheduled day-of-week.
- "Enter Cohort Space" → `/board-room/tutor?section=board-room`.

Empty / expired states:

- No subscription → friendly empty state + Browse Specialists CTA.
- `tutoringSubscription.status === "expired"` or `expiresAt < now` → "Your
  tutoring subscription has expired" with the same CTA.

---

## 4. Firestore Layout

### `tutorAccounts/{tutorId}` (existing)

Used fields:

- `activated: boolean` — only activated tutors are shown on `/specialists`.
- `specialistType: "academic" | "industry" | "clinical"`
- `personal.fullName`, `personal.photoUrl`
- `professional.workEmail`, `professional.professionalBio`, `professional.jobTitle`
- `teachingSelections: Array<{ type, selectedItemId, itemName, imageUrl, schedules?: { days: { Monday: { start, end }, ... } } }>`

Subcollections used as canonical per-subject data:

- `tutorAccounts/{tutorId}/selectedCourses/{itemId}`
- `tutorAccounts/{tutorId}/selectedDevices/{itemId}`
- `tutorAccounts/{tutorId}/selectedGuides/{itemId}`
- `tutorAccounts/{tutorId}/outsideSubject/{itemId}`

Each subject doc carries `imageUrl`, `createdAt` / `created_at`, and
`schedules.days` (full English day names, 24h `HH:MM` slots).

### `tutorAccounts/{tutorId}/{subcollection}/{subjectId}/students/{userId}` (NEW)

Created by `confirmTutorEnrollment` for every subject the user paid for. Marks
the user as a student of that tutor for that subject.

```ts
{
    userId: string,
    email:  string | null,
    name:   string | null,
    enrolledAt:        Timestamp,
    expiresAt:         Timestamp,        // = enrolledAt + 1 month
    checkoutSessionId: string,
    tutorId:     string,
    subjectId:   string,
    subjectType: string,
    itemName:    string,
    status: "active" | "expired",
}
```

`expireTutorEnrollments` (scheduled) flips `status: "expired"` once the user's
`tutoringSubscription` expires.

### `users/{userId}.tutoringSubscription` (NEW map field)

Single source of truth for whether a user has an active tutoring subscription:

```ts
tutoringSubscription: {
    status:   "active" | "expired",
    startedAt:    Timestamp,
    expiresAt:    Timestamp,            // startedAt + 1 month
    interval:     "month",
    totalCents:   number,               // amount actually charged (incl. VAT)
    subtotalCents: number,
    vatCents:     number,
    currency:     "usd",
    checkoutSessionId: string,
    paymentIntent:    string | null,
    items:        EnrollmentSelection[], // every subject in the subscription
    pendingEnrollmentId: string,
    updatedAt:    Timestamp,
    expiredAt?:   Timestamp,            // set when scheduler expires it
}
```

### `pendingTutorEnrollments/{auto}` (NEW)

Created by `createTutorEnrollmentSession` so we don't have to squeeze the full
items array into Stripe metadata (which has a 500-char-per-value limit).

```ts
{
    userId: string,
    items:  EnrollmentSelection[],
    pricePerItemCents: number,         // 40000
    subtotalCents:     number,
    vatCents:          number,
    totalCents:        number,
    currency:          "usd",
    status:  "pending" | "confirmed",
    createdAt:    Timestamp,
    confirmedAt?: Timestamp,
    checkoutSessionId?: string,
    expiresAt?:        Timestamp,      // populated on confirm
}
```

### `paymentHistory/{auto}` (existing collection, new doc shape)

Mirrors the existing payment history pattern but with `type: "tutoring"`:

```ts
{
    userId: string,
    type:   "tutoring",
    status: "active",
    checkoutSessionId: string,
    items:  EnrollmentSelection[],
    totalCents:    number,
    subtotalCents: number,
    vatCents:      number,
    currency:      "usd",
    interval:      "month",
    createdAt:     Timestamp,
    expiresAt:     Timestamp,
}
```

---

## 5. Cloud Functions (`functions/index.js`)

All three are appended to the existing `functions/index.js` and reuse the same
`stripe`, `admin`, and `db` already configured for the platform's primary
subscription flow.

### `createTutorEnrollmentSession` — `https.onCall`

Input (from client):

```ts
{ items: EnrollmentSelection[] }
```

Behavior:

1. Requires `context.auth`. `userId = context.auth.uid`.
2. Sanitizes / dedupes items; rejects if empty.
3. Validates every `(tutorId, subjectId)` exists under the tutor's correct
   subcollection.
4. Loads `users/{userId}` to get the email (required by Stripe).
5. Pricing: `subtotal = items.length × $400 × 100`, `vat = round(subtotal *
   0.05)`, `total = subtotal + vat`.
6. Writes a `pendingTutorEnrollments` doc with the full payload.
7. Creates a Stripe Checkout Session in `mode: "payment"`:
   - `client_reference_id = userId`.
   - Single line item priced at `total` cents.
   - `metadata: { type: "tutoring", pendingEnrollmentId, itemsCount, subtotalCents, vatCents, totalCents }`.
   - `success_url: ${BASE_URL}/youIn?session_id={CHECKOUT_SESSION_ID}&type=tutoring`.
   - `cancel_url:  ${BASE_URL}/enrollmentSummary`.
8. Returns `{ url, pendingEnrollmentId }`.

### `confirmTutorEnrollment` — `https.onCall`

Input:

```ts
{ sessionId: string }
```

Behavior:

1. Requires `context.auth`.
2. Retrieves the Stripe session; verifies `payment_status === "paid"`,
   `client_reference_id === auth.uid`, and `metadata.type === "tutoring"`.
3. Loads the linked `pendingTutorEnrollments/{id}` doc; if already
   `confirmed`, returns idempotently.
4. Computes `startedAt = now`, `expiresAt = startedAt + 1 month`.
5. Atomically (single batch):
   - Sets `users/{userId}.tutoringSubscription` (merge).
   - For every item, sets `tutorAccounts/{tutorId}/{subcollection}/{subjectId}/students/{userId}` with `status: "active"`.
   - Creates a new `paymentHistory` doc.
   - Marks the pending doc `status: "confirmed"`.
6. Returns `{ ok: true, expiresAt: <ms>, items }`.

### `expireTutorEnrollments` — `pubsub.schedule("every 60 minutes")`

Behavior:

1. Queries `users where tutoringSubscription.status == "active"`.
2. For each user whose `tutoringSubscription.expiresAt < now`:
   - Updates `users/{uid}.tutoringSubscription.status = "expired"` and stamps `expiredAt`.
   - For every `items[i]`, mirrors `status: "expired"` + `expiredAt` onto
     `tutorAccounts/{tutorId}/{subcollection}/{subjectId}/students/{uid}`.
3. Batches in chunks of 400 ops to stay under Firestore limits.

### Deployment

The first deploy must include the three new functions:

```bash
firebase deploy \
    --only functions:createTutorEnrollmentSession,\
functions:confirmTutorEnrollment,\
functions:expireTutorEnrollments
```

No new Stripe / functions config keys are required — the existing
`stripe.secret_key` config is reused.

---

## 6. localStorage Keys

| Key                       | Set by                               | Read by                          | Cleared by |
| ------------------------- | ------------------------------------ | -------------------------------- | ---------- |
| `selectedTutorId`         | `BMESpecialist` (card button)        | `BuildMySession`                 | `YouIn` after confirm |
| `selectedSubjectId`       | `BMESpecialist` (card button)        | `BuildMySession`                 | `YouIn` after confirm |
| `selectedSubjectType`     | `BMESpecialist` (card button)        | `BuildMySession`                 | `YouIn` after confirm |
| `selectedSubjectId2`      | `BuildMySession` (Add to Enrollment) | _(consumers, optional)_          | `YouIn` after confirm |
| `selectedSubjectType2`    | `BuildMySession` (Add to Enrollment) | _(consumers, optional)_          | `YouIn` after confirm |
| `enrollmentSelections`    | `BuildMySession` (primary + Add)     | `EnrollmentSummary`              | `YouIn` after confirm |

`enrollmentSelections` is a JSON array of `EnrollmentSelection` objects (see
shape above).

---

## 7. Date / Schedule Helpers

The same set of helpers is implemented (and kept in sync) inside
`BMESpecialist.jsx`, `buildMySession.jsx`, `enrollmentSummary.jsx`, and
`tutorHub.jsx`:

- `formatCohortDates(createdAt)` — turns a Firestore timestamp / Date / ISO
  string / `{seconds}` into `{ cohortStartDate: "May 30th", cohortEndDate:
  "June 30th" }` using the day-of-month from `createdAt`, the **current**
  month for start, and the **next** month for end. Day is clamped to the last
  valid day of each target month.
- `formatScheduleFromDays(days)` — sorts full-name day keys in week order
  (`Monday → Sunday`), abbreviates them to `Mon`/`Tue`/…, and joins with `&`.
  Times use `format24To12` (e.g. `19:00 → 7:00 PM`).
- `nextSessionDate(dayNames, fromDate, notAfter?)` (TutorHub) — returns the
  next JS `Date` matching any valid day, optionally clamped to `notAfter`.
- `countPastSessions(start, end, dayNames)` (TutorHub) — counts day-by-day how
  many valid scheduled days have passed; used for `lecturesRemaining`.
- `ordinalSuffix(n)` — `1st`, `2nd`, `3rd`, `4th`, …
- `toJsDate(value)` — robust converter that handles Firestore `Timestamp`
  objects (`.toDate()`), `Date`, ISO strings, numbers, and `{seconds}` tuples.

---

## 8. Pricing & Billing Constants

- **Price per subject**: `$400/month`  =  `$50 × 8 sessions per month`.
- **VAT**: `5%`, computed on subtotal, added on top (matches the existing
  platform-wide `createCheckoutSession`).
- **Subscription length**: 1 month from the moment the Stripe session is
  confirmed by `confirmTutorEnrollment`.
- **Auto-expiry**: the hourly `expireTutorEnrollments` scheduled function
  flips active → expired without any user action.

---

## 9. Component Tweaks Made During the Flow

- `SpecialistCard.jsx` — both the "Join now" (upcoming-cohort branch) and
  "Enroll in next cohort" (in-progress branch) buttons now invoke `onEnroll`,
  so every card-level CTA carries through the chosen subject id.
- `SpecialistCard.css` — `.specialistCourses` is `flex-wrap: wrap` and each
  `.courseCard` is `flex: 1 1 calc(50% - 10px); min-width: 220px` so multiple
  subjects stack gracefully.
- `buildMySession.css` — added `.buildSessionFlex--solo` to centre the left
  card cleanly when the right side is hidden (after No Thanks / Add to
  Enrollment).
- `enrollmentSummary.css` — added `.enrollmentSubjectRow` to pair each
  subject's date block with its info card; first row keeps the original
  50px top margin, subsequent rows tighten to 20px between pairs and 0px
  between a pair's own date and info.
- `CohortCard.jsx` — `cardTitle` now accepts a `ReactNode`. String titles
  retain the auto-period span behavior; JSX titles render as-is. Used by
  `tutorHub.jsx` to render `Time for cohort start: <span>3 Days</span>`
  with the orange accent on the day count.

---

## 10. Adding a New Subject Type Later

If a new subject type is added (e.g. `workshop`):

1. Add it to `CATEGORY_CONFIG` / `SUBJECT_SUBCOLLECTION_BY_TYPE` everywhere
   the lookup is keyed by `subjectType` (BMESpecialist, BuildMySession,
   EnrollmentSummary, TutorHub, plus the cloud function's
   `TUTOR_SUBJECT_SUBCOLLECTION`).
2. Provide a fallback image and (optionally) a source collection mapping in
   `TYPE_FALLBACK_IMAGE` / `TYPE_SOURCE_COLLECTION`.
3. The rest of the flow (storage, Stripe, user/student docs) just works
   because every layer keys off the generic
   `{ tutorId, subjectId, subjectType }` shape.
