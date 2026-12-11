# Pass 1 fix task, round 2: landing and public pages

Read `docs/tasks/README.md` first. Source for every item: the "Round 2"
section of `docs/qa/public-pages.md` (ids `PUB-QA-20` to `PUB-QA-28`).

QA round 2 verdict was FAIL for two reasons only: item 16 of round 1 is
partly done (PUB-QA-20) and one test assertion was weakened (PUB-QA-26).
The rest of this task closes the low findings that need no owner decision.

Before touching Next.js APIs (router, `useSearchParams`, `not-found`), read
the matching guide in `node_modules/next/dist/docs/`. This is Next 16.

## Scope limits

Same as round 1 (`fix-task.md`, "Scope limits"): public-area files and
`tests/` only. No migration. No invented academy content. All visitor text
in Bahasa Indonesia. Do not edit admin, coach or parent files. Do not
commit, push or deploy.

## Items

### 1. Nav and footer links to empty sections, in every public view (PUB-QA-20, medium)

Today the landing page (`AcademyLandingPage.tsx:118-137`) and the coaches
page (`CoachesPage.tsx:84-94`) each compute their own `hidden` list. The
register and status views (`AuthShell.tsx:289,310`) and the 404 page
(`src/app/not-found.tsx:10,23`) pass no `hidden` list, so they link to
`/coaches`, `/#contact` and the schedule section even when those are empty.

- Extract the rule into **one pure function** (for example
  `computeHiddenNav(page, config)` next to the nav in the public area) that
  returns the `PublicNavId[]` to hide: `coaches` when there are no coaches
  in the config and none in the CMS content, `schedule` when there are no
  schedules, `contact` when there is no phone, email, WhatsApp or social
  link. Use it in the landing page, the coaches page, the register and
  status views, and the 404 page. Behaviour of the landing and coaches
  pages must not change.
- The register and status views must apply the same rule with the same
  data source as the landing page (the public landing response for the
  academy in the URL). While that data is loading, or if the request fails,
  the three links are hidden: a link appears only when its content is known
  to exist. Do not show a loading or error message for this in these views.
- The 404 page follows the same rule. If it stays a server component with
  no data, it hides the three links; that is acceptable.
- A `useSearchParams` user needs a `<Suspense>` boundary or the production
  build breaks (see `docs/HANDOFF.md`).

Tests: unit tests for the pure function that call it with data (no
coaches, CMS coaches only, config coaches only, no schedule, each contact
channel alone, nothing at all). Not string checks on source files.

### 2. `/coaches` uses the academy from the URL (PUB-QA-22, low)

`CoachesPage.tsx:60-61` hardcodes the default academy id in the fetch URL.
Read `?academyId=` the same way `AuthShell.tsx:78-79` does, with the same
shared default constant (no second copy of the literal id), and keep the
`academyId` on the links between public views as the other views do.

### 3. Success screen must not come back after the visitor leaves it (PUB-QA-25, low)

`PublicRegistrationForm.tsx:139` opens on the success step whenever
`ak-pendaftaran-terkirim` is in `sessionStorage`, and only the "Kembali"
button clears it. A visitor who submits and then presses "Daftar" in the
header sees the old reference instead of a blank form.

Required behaviour:
- Refreshing the page while on the success screen still shows the success
  screen (round 1, item 12).
- Opening the register view again by any navigation (header "Daftar",
  landing CTA, a typed URL) shows a blank form.

Suggested approach: mark the success state in the URL (for example replace
the URL with `?view=register&terkirim=1` after a successful submit) and show
the success screen only when both the marker and the stored record are
present; otherwise clear the stored record and show the form. Put the
decision in a small pure function so it can be unit-tested with data.

### 4. Restore the weakened test assertion (PUB-QA-26)

`tests/component/layout-language.test.ts:50` asserts only
`toContain("authors:")`. Assert the exact value the layout has:
`authors: [{ name: "ActiveKids Academy" }]`.

### 5. Delete the stray file (PUB-QA-27)

Delete `scratchpad-check.test.ts` at the repository root (zero bytes).

### 6. Make the new tests of this round real

Round 2 found that `tests/component/public-fix-round.test.ts` only checks
that strings exist in source files. Do not rewrite that file. For the
behaviour you add or change in items 1 to 3, write tests that call
functions with data and assert results. Do not add new string-presence
tests, and do not loosen or delete any existing assertion. If an existing
assertion must change because of an intended behaviour change, say which
and why in the report.

## Not in this round (do not start)

| Item | Reason |
|---|---|
| PUB-QA-21: "Futsal Academy Default" in the footer | Database row; open owner decision (FILL-09) |
| PUB-QA-23: one canonical stored phone form | Needs an owner choice of format; belongs with V1-03 phone normalisation |
| PUB-QA-24: "petunjuk login sebentar lagi" wording | Owner content |
| The 4 failing component tests ("Dasbor", "Akademi", "Tervalidasi", `isAuthenticatedDashboard`) | Stale after the owner's wording change; owner must say which wording is intended. Do not edit them |
| 21 lint errors in admin, coach, parent and UI files | Passes 2 to 4 |
| Everything in round 1's "Not in this round" table | Unchanged |

## Done when

- `bunx tsc --noEmit` passes (run `git checkout tsconfig.tsbuildinfo` after).
- `bunx eslint <files you touched>` shows no errors.
- `NODE_ENV=production bun run build` succeeds (the local `.env` sets
  `NODE_ENV=development`, which makes the build fail in a misleading way).
- With the database variables cleared: `bun test tests/unit` has 0 fail;
  `bun test tests/component` has exactly the 4 known failures and no
  others; `registration.test.ts` and `public-input-validation.test.ts`
  pass.
- `docs/tasks/01-public-pages/fix-report-round2.md` exists:

```
# Fix report: public pages, round 2
## Items (1-6): done | not done (why) | changed approach (why)
## Files changed
## Tests added or changed
## Commands run and results (quote the summary lines)
## Things QA should look at closely
```
