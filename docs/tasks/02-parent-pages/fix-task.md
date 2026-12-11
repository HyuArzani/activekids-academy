# Pass 2 fix task: parent pages (round 1)

Read `docs/tasks/README.md` first, then `docs/HANDOFF.md`, section "Things
that are easy to get wrong". Sources, with the details and `file:line` for
every item below:

- `docs/qa/parent-pages.md` (ids `PAR-QA-nn`)
- `docs/design/reviews/parent-pages.md` (ids `PAR-UX-nn`)

Work through the groups in order. Each group is one coherent change; run
`bunx tsc --noEmit` after each. Before touching Next.js APIs, read the
matching guide in `node_modules/next/dist/docs/`; this is Next 16.

QA left three test files that assert the correct behaviour and fail today:
`tests/integration/api/parent-qa-pass2.test.ts`,
`tests/component/parent-qa-pass2-states.test.ts`,
`tests/unit/parent-qa-pass2-time.test.ts`. They must pass when you finish.
Do not change their assertions. If one of them is wrong, say so in the
report and leave it.

## Scope limits

- Touch only the parent area: `src/components/parent/*`,
  `src/lib/parent-ui/*`, `src/app/parent/`, `src/app/api/parent/*`,
  `src/lib/domain/parent-portal.ts`, the parent-facing parts of
  `src/lib/domain/entitlements.ts` and `src/lib/domain/student-videos.ts`,
  the login, password and logout views of
  `src/components/auth/AuthShell.tsx`, the three dialog usages of
  `src/components/ui/dialog.tsx` (pass classes from the parent dialogs; do
  not restyle the shared component), and `tests/`.
- `src/components/dashboard/DashboardLayout.tsx` is shared with admin and
  coach. Change only the aria-labels named in item 15.
- **Admin and coach behaviour must not change.** `listStudentVideos` is
  also used by the admin and coach video routes, and the makeup core may be
  reached by admin code. Where a rule is for parents only, apply it on the
  parent path.
- No database migration. No new dependency.
- Do not invent academy rules or facts. Every rule the UI explains must
  come from the code and be cited in the report.
- All parent-facing text is Bahasa Indonesia.
- Do not commit, push or deploy.

## Group 1: wrong or unsafe data (PAR-QA-01, 03, 04, 05, 06, 07)

1. **Times (PAR-QA-01, PAR-UX-04).** The parent endpoints build `startAt`,
   `originalStartAt` and `endAt` as Jakarta wall-clock time with a literal
   `Z` (`parent-portal.ts:148, 381, 386, 487-488, 626`). Emit a true UTC
   instant ending in `Z` instead (the coach endpoint already does; follow
   it). The parent UI then shows the right time through `formatDateTime`
   (Asia/Jakarta), and `isPastSession` compares the right instant. Do not
   patch the `Z` in the UI. Parent endpoints only; the admin endpoints with
   the same pattern belong to Pass 3. If an existing test asserts the old
   wall-clock string, update it and list it in the report as an intended
   change.
2. **Makeup rules (PAR-QA-03, 04).** A parent makeup must accept exactly
   what `getEligibleOccurrences` offers (`parent-portal.ts:473-503`): the
   destination starts in the future and belongs to the package's class
   (`class_id_at_purchase`). Refuse a past or started destination with 409
   `past_occurrence` and another class with 409 `class_mismatch`, the same
   codes move uses (`entitlements.ts:1099-1112`). Apply this on the parent
   path; if an admin path shares `assignMakeupCore`, its behaviour stays as
   it is today.
3. **URL student (PAR-QA-05).** The skip, move and makeup routes ignore the
   `studentId` path segment. Validate it with `idSchema` and return 404
   when the entitlement does not belong to that student, with the same
   message for "not this student" and "does not exist".
4. **Videos (PAR-QA-06).** The parent videos route returns only rows with
   `is_published = true`, and its response does not include `uploadedBy`.
   Admin and coach lists are unchanged. Also replace the local regex in
   `src/app/api/parent/students/[id]/videos/route.ts:7` with the shared
   `idSchema`.
5. **Dashboard (PAR-QA-07, FILL-07).** The upcoming-sessions query returns
   one row per child and session, not one per entitlement, and the limit of
   10 counts sessions.

## Group 2: parent-facing API behaviour (PAR-QA-10, 11, 12)

6. Add a limit to the lists that have none: children, packages with their
   entitlements, reports, videos (parent path). Use 100, ordered newest
   first where there is a date. No paging UI in this round.
7. On the three write routes, authentication runs before validation: no
   session gives 401 even when the `Idempotency-Key` or an id is missing or
   malformed.
8. The parent videos route answers 404 for a student who is not the
   parent's child, the same status and message as for an unknown id.

## Group 3: states, errors and language (PAR-QA-02, 08, 14; PAR-UX-02, 09)

9. **Empty states (PAR-QA-02).** Each tab shows its Indonesian empty
   message when its list is empty. Fix the check in `FetchStateView` (or
   pass the list or an `isEmpty` predicate from each tab).
10. **No server text on screen (PAR-QA-08).** The parent UI never shows
    `error.message` from the API or `HTTP <status>`. Put one mapping from
    HTTP status and error `detail`/`code` to Indonesian copy in
    `src/lib/parent-ui/` and use it in `ParentPortal.tsx:93, 121`,
    `useContextFetch.ts`, `ChildPlans.tsx:38` and the three dialogs
    (`SkipActionDialog.tsx:138-153` is English today). Cover at least:
    session expired (401), no access (403), not found (404), too many
    requests (429), server error (500 and up), network failure, and the
    action details `skip_allowance_exceeded`, `past_occurrence`,
    `class_mismatch`, `destination_full`, `occurrence_not_planned`,
    `obsolete_version`, `invalid_status`, `stale_assignment`,
    `idempotency_key_reuse`, and the move-limit detail the code uses.
    Unknown codes get a neutral "Terjadi kesalahan. Silakan coba lagi."
11. **Locked history (PAR-UX-02).** When the server refuses an action
    because the session is older than the lock period, the parent sees that
    reason, not "no access". Give that 403 a machine detail the UI can map
    (for example `history_locked`) on the parent skip, move and makeup
    paths. Take the number of days from `attendance-policy.ts`, not a
    literal in the copy.
12. **Raw values (PAR-UX-09).** No raw enum reaches the parent: attendance
    status, entitlement status, package status, move type, video category.
    Use the label helpers in `format.ts`; unknown values show "Tidak
    diketahui". "Terlambat" is not shown in the destructive colour.
13. **Lint (PAR-QA-14).** Fix `react-hooks/set-state-in-effect` at
    `ChildPlans.tsx:43` without changing behaviour. Clear the lint warnings
    in the parent files you touch where the fix is trivial (unused
    imports).

## Group 4: dialogs and schedule (PAR-UX-01, 03, 05, 10, 11, 12)

14. **Dialogs say what will happen (PAR-UX-01).** Skip, move and makeup
    each show the session as "{hari}, {tanggal} pukul {jam} WIB" before the
    confirm button. After success the dialog stays open with a short
    confirmation and a "Tutup" button instead of closing by itself. Show
    remaining skip or move allowance only when the API response already
    contains it; do not add fields for it in this round.
15. **Accessibility (PAR-UX-12, part).** Error containers in the three
    dialogs and in the login and password forms have `role="alert"`. Radio
    groups have an accessible name (`aria-labelledby`). The child name on a
    child card is a real `<button>`, not a click-only `<div>`. The three
    aria-labels in `DashboardLayout.tsx` that are English become
    Indonesian ("Navigasi", "Tutup navigasi", "Buka navigasi"); no other
    change to that file.
16. **Why a button is missing (PAR-UX-03).** Where a schedule row offers no
    skip, move or makeup, show one muted line with the reason, taken from
    the state the row already has: the session has started or finished; the
    skip for this package is already used; the session is waiting for a
    makeup. Do not state a number that the API does not send.
17. **Small screens (PAR-UX-05, 10).** The three parent dialogs get
    `max-h-[calc(100dvh-2rem)] overflow-y-auto` so the confirm button can
    always be reached, and the skip dialog does not focus the textarea on
    open. Buttons, inputs and the retry button in the parent area and in
    the login and password forms are at least 44 px high (`h-11` or
    `min-h-11`).
18. **Dates (PAR-UX-11).** A full timestamp (package purchase date, report
    publication date) is formatted in Asia/Jakarta, not UTC. `formatDate`
    stays for date-only values.
19. **Long text (PAR-UX-15, part).** `break-words` on report and plan text.

## Group 5: session end and login copy (PAR-UX-06, 13 part)

20. When a session expires or the parent logs out from the portal, they
    land on the login form with a notice above it (`role="status"`): "Sesi
    Anda sudah berakhir. Silakan masuk kembali." or "Anda sudah keluar."
    The public landing page is not shown in between. Admin and coach may
    get the same behaviour if the code path is shared; say so in the
    report.
21. Login copy: replace "kredensial" with "Masukkan email dan kata sandi
    Anda." and the forced-change title with "Buat kata sandi baru". No
    "contact the academy" sentence (no contact channel is configured).

## Tests

For every item in Groups 1 to 3, a test that exercises behaviour: an
integration test against the test database for API rules, a unit test for
the error mapping and formatters, a render test for the empty state. No new
tests that only check a string exists in a source file. Do not weaken or
delete an existing assertion; where an assertion must change because the
behaviour changed on purpose (item 1), list it in the report with the
reason.

## Not in this round (do not start)

| Item | Reason |
|---|---|
| PAR-QA-09: attendance notes shown to parents | Owner decision |
| PAR-QA-13: admin HTML shell served to a parent | Low; server-side role redirect is a wider change, Pass 3 |
| PAR-UX-07: tab strip on small screens | Layout change that needs a browser check first |
| PAR-UX-08: per-child summary cards on the dashboard | Redesign; separate design task |
| PAR-UX-14: brand name and tokens in the portal | Owner decision on the name; tokens are a separate design task (PUB-UX-12) |
| PAR-UX-15: click-to-load video embeds | Later; no defect today |
| PAR-UX-13: "Lupa kata sandi" help line | Needs a contact channel (owner) |
| Package end date, visible skip and move limits, undo | "Needs owner" list in the design review |
| FILL-08 on admin endpoints | Pass 3 |
| The 4 failing component tests from Pass 1, the 20 lint errors outside the parent area | Owner decision; Passes 3 and 4 |

## Done when

- `bunx tsc --noEmit` passes (run `git checkout tsconfig.tsbuildinfo` after).
- `bunx eslint <files you touched>` shows no errors, and
  `bun run lint` shows no error in `src/components/parent/`,
  `src/lib/parent-ui/` or `src/app/api/parent/`.
- `NODE_ENV=production bun run build` succeeds (revert `next-env.d.ts`
  afterwards if the build changes it).
- With the database variables cleared: `bun test tests/unit` has 0 fail;
  `bun test tests/component` has exactly the 4 known failures and no
  others; every `tests/integration/api/parent-*.test.ts` passes, one file
  per run, including `parent-qa-pass2.test.ts`; the admin and coach video
  and entitlement test files still pass (find them with
  `ls tests/integration/api | grep -i -E "video|entitlement|makeup"`).
- `docs/tasks/02-parent-pages/fix-report.md` exists:

```
# Fix report: parent pages, round 1
## Items (1-21): done | not done (why) | changed approach (why)
## Rules shown to parents and where each comes from (file:line)
## Files changed
## Tests added or changed (and every existing assertion that changed, with the reason)
## Commands run and results (quote the summary lines)
## Things QA should look at closely
```
