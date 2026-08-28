# BMECycles (3-Month Subscription Flow)

This document explains how [BMECycles.jsx](./BMECycles.jsx) is shown for users on a 3-month (quarterly) subscription, cycle by cycle.

## Where BMECycles Is Mounted

- Route: `/bme-cycles`
- Defined in: `src/routes/AppRoutes.jsx`

## How the Page Version Is Chosen

`BMECycles.jsx` reads the query param `tab` using `useSearchParams()` and selects one of these UI datasets:

- `tab` missing -> `defaultData`
- `tab=cycle-two-complete` -> `cycleTwoCompleteData`
- `tab=higher` -> `higherData`
- `tab=montly-cycle` -> `montlyCycleData` (note: key is spelled `montly-cycle` in code)

The selection happens in `getContentData()`.

## 3-Month Subscription: Month-by-Month Behavior

The redirect into BMECycles is controlled by `useStackExpiration`:

- File: `src/hooks/useStackExpiration.js`
- Plan check: `plan === "3_months" || plan === "quarterly"`
- It computes:
  - subscription start = `expiryDate - 90 days`
  - `daysSinceStart`
  - `cyclesCompleted = Math.floor(daysSinceStart / 30)`

Then it builds the BMECycles URL:

- If `cyclesCompleted === 1`:
  - Redirect path stays `/bme-cycles`
  - BMECycles shows **defaultData**
  - Header: "Your First of Three 30-Day Learning Cycles Is Now Complete."

- If `cyclesCompleted === 2`:
  - Redirect path: `/bme-cycles?tab=cycle-two-complete`
  - BMECycles shows **cycleTwoCompleteData**
  - Header: "Your second of Three 30-Day Learning Cycles Is Now Complete."

- If `cyclesCompleted >= 3`:
  - Redirect path: `/bme-cycles?tab=higher`
  - BMECycles shows **higherData**
  - Header: "Your 3 month Learning Cycle Is Complete."

## Who Triggers the Redirect

`StackExpirationGuard` applies the redirect from `useStackExpiration` when user stack duration expires.

- File: `src/components/StackExpirationGuard.jsx`
- This guard is mounted globally in `AppRoutes`.

## Card Actions for 3-Month Users

In BMECycles:

- Option 1 -> `navigate("/stack/prebuild-stack")`
- Option 2 -> `navigate("/stack/prebuild-stack?tab=choose&from=previousStack")` if previous stack exists, otherwise `?tab=choose`
- Option 3 -> `navigate("/stack/prebuild-stack?tab=choose")`

So for quarterly users, BMECycles acts as the post-cycle decision screen after each 30-day segment.
