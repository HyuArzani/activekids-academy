# QA parent pages: FAIL

Date: 2026-12-11. Run by `qa-engineer` on `main` at `39f305a` against the
local dev server. Saved by the observer because the QA agent could not
write the report file.

Verdict: FAIL. No blocker. Five high defects: PAR-QA-01, 03, 04, 06, 07.
Access control holds: no call returned another family's data and no call
returned 500.

## Commands run and results

- Preflight: `bun run --bun scripts/qa-preflight.ts` printed `QA_PREFLIGHT_OK`.
- `bun run lint`: exit 1, `✖ 590 problems (21 errors, 569 warnings)`. One error in the parent area: `src/components/parent/ChildPlans.tsx:43` (`react-hooks/set-state-in-effect`). The other 20 are in admin, coach, UI and hook files.
- `bunx tsc --noEmit`: exit 0.
- `bun test tests/unit` (database variables cleared): `123 pass`, `0 fail`, `Ran 123 tests across 10 files` (before the new QA tests were added).
- `bun test tests/component`: `118 pass`, `4 fail`, `Ran 122 tests across 19 files`. The 4 are the known ones from Pass 1.
- Parent integration files, one per run: `parent-portal` 30 pass; `parent-portal-ui` 13; `parent-schedule-api` 18; `parent-skip-action` 8; `parent-move-action` 15; `parent-makeup-action` 12; `parent-entitlements` 26. Total 122 pass, 0 fail.
- New QA tests (they assert the correct behaviour and fail until the defects are fixed): `tests/integration/api/parent-qa-pass2.test.ts` 1 pass, 5 fail; `tests/component/parent-qa-pass2-states.test.ts` 1 pass, 1 fail; `tests/unit/parent-qa-pass2-time.test.ts` 0 pass, 1 fail.

## Checks 1-28

### A. Access control

| # | Result | Evidence |
|---|---|---|
| 1 | Pass | No session: 401 on every GET route. Coach and admin sessions: 403 (`Requires role 'parent'`) on every GET and on skip, move, makeup |
| 2 | Pass, with PAR-QA-12 | Another family's `studentId`: 404 on attendance, packages, plans, reports, schedule, eligible-occurrences; 403 on `students/{id}/videos`. Unknown id: 404. Malformed id: 422. No data, no 500 |
| 3 | Pass, with PAR-QA-05 | Another family's entitlement: 404 on eligible-occurrences, skip, move, makeup, nothing changed. The write routes ignore the `studentId` in the URL |
| 4 | Pass | Another academy: 403. Missing `academyId`: 422. Cross-academy writes covered by `parent-entitlements.test.ts:337` |
| 5 | Pass, with PAR-QA-11 | No `X-CSRF-Token`: 403 `CSRF_INVALID`. No `Idempotency-Key`: 422, also when there is no session (422 before 401) |
| 6 | Pass (server side) | `GET /parent` with no cookie: 200, HTML shell with no child data, `Cache-Control: no-store`. The redirect is client-side (`AuthShell.tsx:136-138`); not seen in a browser |
| 7 | Fail | Attendance returns `notes` (PAR-QA-09). Videos return unpublished rows, `uploadedBy` and `notes` (PAR-QA-06). No payment fields anywhere |

### B. Read endpoints

| # | Result | Evidence |
|---|---|---|
| 8 | Pass | All GET routes 200 for the QA child. Remaining sessions never negative. Dashboard, packages and schedule agree (8 active entitlements) |
| 9 | Fail | FILL-07 confirmed by code and by a failing integration test; not reproducible with the current live data (PAR-QA-07) |
| 10 | Fail | FILL-08 confirmed live: `"startAt":"2026-12-08T15:00:00Z"` for a 15:00 WIB class; the UI shows 22.00 (PAR-QA-01) |
| 11 | Fail | API returns empty lists with 200, but the Indonesian empty message is never shown (PAR-QA-02) |
| 12 | Fail | No LIMIT on children, packages, reports, videos (PAR-QA-10). Bounded: attendance 50, eligible 50, schedule 30, plans 100, dashboard 10 |

### C. Skip, move, makeup

| # | Result | Evidence |
|---|---|---|
| 13 | Rules stated | Skip: one per package, locked 7 days after the session. Move: active entitlement; destination future, planned, same class as the package, active schedule version, free capacity; limit 2 per entitlement here. Makeup: entitlement skipped or awaiting makeup; destination planned, active version, free capacity. Makeup has no future-time or class check (PAR-QA-03, 04) |
| 14 | Pass | Empty body, wrong types, invalid JSON, array body, 501-character reason, malformed id: 422. Unknown destination: 404. Past destination: 409 `past_occurrence`. Other class: 409 `class_mismatch`. Stale occurrence: 409. Makeup on an active entitlement: 409. Oversized body: not covered |
| 15 | Pass (move); makeup not run | One move, 200, `moveCountUsed 1`. Same key and body: same result. Same key, different body: 409 `idempotency_key_reuse`. Schedule, packages and dashboard agree afterwards. No makeup was possible: no skipped entitlement exists and the skip quota is spent |
| 16 | Fail (language) | Second skip refused with 409, but in English (PAR-QA-08) |
| 17 | Pass (code reading) | All three writes run in a serializable transaction with retry; the entitlement is locked `FOR UPDATE` before the checks (`entitlements.ts:53-75, 1002-1337`) |

### D. Login and account

| # | Result | Evidence |
|---|---|---|
| 18 | Pass | Wrong password: 401 `Invalid email or password`, same as for an unknown email |
| 19 | Pass | Session cookie `HttpOnly`, `SameSite=lax`, `Secure` in production only (`session.ts:58-62`). Logout needs CSRF, clears both cookies, and the old session then gets 401 |
| 20 | Code reading only | `requireNotMustChangePassword` (`principal.ts:239-244`); `AuthShell.tsx:141, 181` routes to the change-password view |
| 21 | Pass, with PAR-QA-13 | Admin APIs return 403 to a parent. `GET /admin` returns the admin HTML shell with no data |

### E. Content and language

| # | Result | Evidence |
|---|---|---|
| 22 | Fail | English messages in `SkipActionDialog.tsx:138-153`; raw server messages shown by `ParentPortal.tsx:93, 121` and `useContextFetch.ts`; `HTTP 500` text from `ChildPlans.tsx:38` (PAR-QA-08) |
| 23 | Pass for dates; times fail | No money field in the parent area. `formatDate` is right for date-only values. Times: PAR-QA-01 |
| 24 | Pass, with PAR-QA-06 | Only `youtube.com/watch?v=` and `youtu.be/` ids accepted; iframe on `youtube-nocookie.com`; CSP `frame-src` allows it (`headers.ts:33`) |

### F. States and resilience (code reading)

| # | Result | Evidence |
|---|---|---|
| 25 | Partly | Loading "Memuat…"; error with "Coba lagi"; 401 goes to `/domain`; network failure message is Indonesian. Server messages shown as-is (PAR-QA-08); empty state broken (PAR-QA-02) |
| 26 | Pass | Buttons disabled while submitting; the idempotency key is created once per dialog and reused on retry |

### G. Project health

| # | Result | Evidence |
|---|---|---|
| 27 | Fail | One lint error in the parent area (PAR-QA-14). tsc clean. Tests as above |
| 28 | Gaps | The 122 parent integration tests assert behaviour. No test existed for PAR-QA-01 to 07 or 12. `parent-skip-action-language.test.ts` only reads the source file |

## Defects

### PAR-QA-01: parent sees times 7 hours off (FILL-08)
- Severity: high
- Steps: as the parent, `GET /api/parent/children/<id>/schedule?academyId=…`
- Expected: real UTC (`2026-12-08T08:00:00Z`) or an explicit `+07:00`, so the UI shows 15.00 for a 15:00 WIB class
- Actual: `"startAt":"2026-12-08T15:00:00Z"`; `formatDateTime` shows 22.00. Same for `originalStartAt`, dashboard upcoming `startAt`, attendance `startAt`, eligible-occurrences `startAt` and `endAt`. `isPastSession` (`ChildSchedule.tsx:76`) judges "past" against the wrong instant
- Suspected location: `src/lib/domain/parent-portal.ts:148, 381, 386, 487-488, 626`

### PAR-QA-02: empty messages are never shown
- Severity: medium
- Actual: `FetchStateView` shows `emptyMessage` only when `state.data.length` is a number, but the tabs pass the whole response object (`{attendance: []}`)
- Suspected location: `src/components/parent/FetchStateView.tsx:48`; callers `ChildAttendance.tsx:42-46`, `ChildPackages.tsx:51-56`, `ChildReports.tsx:42-47`, `ChildVideos.tsx:48-53`, `ChildSchedule.tsx:67`

### PAR-QA-03: a parent can book a makeup into a past session
- Severity: high
- Steps: skip an entitlement, then `POST …/makeup` with a past planned occurrence
- Expected: 409 `past_occurrence`, as move does
- Actual: 200 (integration test; not reproducible live)
- Suspected location: `src/lib/domain/entitlements.ts`, `assignMakeupCore` (`:276-375`): no future-start check and no 7-day lock

### PAR-QA-04: a parent can book a makeup into another class
- Severity: high
- Expected: 409 `class_mismatch`, as move does (`entitlements.ts:1107-1112`)
- Actual: 200 (integration test)
- Suspected location: `assignMakeupCore`, same lines

### PAR-QA-05: the `studentId` in the URL is ignored by skip, move and makeup
- Severity: medium (no other family's data is touched; the write applies to the parent's own entitlement under a URL that names another student)
- Expected: 404, as eligible-occurrences does (`parent-portal.ts:468-470`)
- Actual: the request is processed (integration test: 200, assignment changed)
- Suspected location: the three route files, line 18: `const { entitlementId } = await context.params;`

### PAR-QA-06: unpublished videos are returned to the parent
- Severity: high (PRD R-VID-3)
- Actual: `listStudentVideos` has no `is_published` filter; the response also carries `uploadedBy` (a staff user id) and `notes`
- Suspected location: `src/lib/domain/student-videos.ts:195-220`; `src/app/api/parent/students/[id]/videos/route.ts:22`

### PAR-QA-07: dashboard repeats one upcoming session per entitlement (FILL-07)
- Severity: high
- Actual: two entitlements on one future occurrence give two rows, and the limit of 10 is spent on duplicates (integration test)
- Suspected location: `src/lib/domain/parent-portal.ts:147-160`

### PAR-QA-08: English text shown to parents
- Severity: medium
- Actual: "Skip allowance exceeded (1/1 used). A second skip is not allowed.", "Student not found.", "You don't have access to this action.", "Invalid request. Please try again.", "HTTP 500"
- Suspected location: `SkipActionDialog.tsx:138-153`; `ParentPortal.tsx:93, 121`; `useContextFetch.ts` error branch; `ChildPlans.tsx:38`

### PAR-QA-09: attendance notes are shown to the parent
- Severity: medium (needs an owner decision)
- Actual: `ar.notes` is returned (`parent-portal.ts:628`) and rendered (`ChildAttendance.tsx:57`). Whether these notes are meant for parents is not known from the code

### PAR-QA-10: lists without a limit
- Severity: medium
- Suspected location: children `parent-portal.ts:252-282`; packages and entitlements `:536-603`; reports `:651-675`; videos `student-videos.ts:195-220`

### PAR-QA-11: validation runs before authentication on the write routes
- Severity: low
- Actual: no session and no `Idempotency-Key` gives 422, not 401
- Suspected location: the three write route files, `:18-33`

### PAR-QA-12: the videos route reveals that another family's student exists
- Severity: low
- Actual: another family's student gives 403, an unknown id gives 404; eligible-occurrences uses two different 404 messages
- Suspected location: `src/app/api/parent/students/[id]/videos/route.ts`; `parent-portal.ts:470`

### PAR-QA-13: the admin HTML shell is served to a parent
- Severity: low
- Actual: `GET /admin` with a parent cookie returns 200 and the admin shell with no data; the redirect is client-side only (`AuthShell.tsx:136-138, 184-186`)

### PAR-QA-14: lint error in the parent area
- Severity: medium (blocks the pass criteria)
- `src/components/parent/ChildPlans.tsx:43`: `react-hooks/set-state-in-effect`

## Test data created or changed

Dev database, one change: a move for student QA-Siswa Uji
(`8f24724a-97f3-4462-95e2-452d3940437e`), entitlement
`4bd3e559-61a0-4816-b193-fbcc45c5bbe5`, from the Semangat session on
2026-12-08 15:00 WIB to the one on 2026-12-12 15:00 WIB
(`d54f7e71-e5ca-4715-9a5e-73832319cef7`). Move allowance: 1 of 2 used. No
skip and no makeup succeeded. Every refused write was rolled back.

## Not covered and why

- Makeup success live: no skipped entitlement exists and the skip quota is spent. Covered by `parent-makeup-action.test.ts`.
- Oversized request body on the write routes: no parent session was left after the logout check. Code reading: `parseBody` has no size limit.
- Rendering at 360 px, dialogs, the video iframe: no browser.
- The `Secure` cookie flag in production; the forced password change end to end.
- `tests/integration/pg/pg-parent-entitlements-concurrency.test.ts` was not run.

---

# Round 2: FAIL

Date: 2026-12-11. Run by `qa-engineer` against the uncommitted fix round 1
on branch `qa-loop/parent-pages`. Saved by the observer.

Verdict basis: two new findings are open. PAR-QA-15 (high, provisional): a
parent can skip a session that has already started and has attendance.
PAR-QA-16 (medium): the schedule limit of 30 can hide a skipped session.
The round 1 highs (PAR-QA-01, 03, 04, 06, 07) are verified. No test
assertion was weakened. No admin, coach or public behaviour changed outside
what the fix task allows.

## Commands run and results

- Preflight `QA_PREFLIGHT_OK`. One login per role.
- `bunx tsc --noEmit`: exit 0.
- `bunx eslint` on the 34 changed or new files: `✖ 78 problems (0 errors, 78 warnings)`.
- `bun run lint`: `✖ 605 problems (20 errors, 585 warnings)`. All 20 errors are outside the parent area and outside this round's diff (AdminShell 11, PackagesManagement 2, PaymentsManagement 1, RegistrationsManagement 1, ReportsManagement 1, CoachPortal 2, ui/carousel 1, hooks/use-mobile 1).
- `bun test tests/unit`: `147 pass, 0 fail`, 12 files.
- `bun test tests/component`: `125 pass, 4 fail`, 21 files. Exactly the four known failures.
- Integration, one file per run: parent-portal 30/0; parent-portal-ui 13/0; parent-schedule-api 18/0; parent-skip-action 8/0; parent-move-action 15/0; parent-makeup-action 12/0; parent-entitlements 26/0; parent-qa-pass2 6/0; parent-fix-round1 17/0; student-videos 12/0; entitlements 15/0; registration 25/0; public-input-validation 23/0. New `parent-qa-round2` (7 tests): 5 pass, 2 fail on purpose (PAR-QA-15, PAR-QA-16).
- Production build: `NODE_ENV=production bun run build`, exit 0, `✓ Compiled successfully in 7.2s`.
- Live: `/`, `/domain`, `/domain?view=register`, `/domain?view=login`, `/parent`, `/coaches` all 200. CSP with nonce on `/parent`, no HSTS in dev, no duplicate headers.

## A. Round 1 defects

| ID | Status | Evidence |
|---|---|---|
| PAR-QA-01 | VERIFIED | Live: schedule `startAt` `2026-12-12T08:00:00Z` for a 15:00 WIB class; dashboard and eligible-occurrences the same. Attendance, reports and packages asserted in `parent-qa-round2`. `parent-portal.ts:160, 389, 394, 495-496, 559, 635, 675` |
| PAR-QA-02 | VERIFIED | `FetchStateView.tsx:10-23, 59-64`; render tests pass. Browser render not covered |
| PAR-QA-03 | VERIFIED by integration | `entitlements.ts:313-320`; only `parentAssignMakeup` (`:1352`) passes the parent rules. Live not possible (no skipped entitlement) |
| PAR-QA-04 | VERIFIED by integration | `entitlements.ts:317-320` |
| PAR-QA-05 | VERIFIED live | Own entitlement under another family's or an unknown student: 404 on skip, move, makeup; the schedule is byte-identical afterwards |
| PAR-QA-06 | VERIFIED | Live response has no `uploadedBy`. Unpublished filter by test. Admin and coach lists unchanged (live and test) |
| PAR-QA-07 | VERIFIED | `parent-portal.ts:149-166`; two children in one session give two rows (new test) |
| PAR-QA-08 | VERIFIED | `src/lib/parent-ui/messages.ts:34-68`; no raw server text rendered in the parent area (grep) |
| PAR-QA-09 | DEFERRED | Owner decision |
| PAR-QA-10 | VERIFIED (test gap) | Limits at `parent-portal.ts:283, 564, 681`, `student-videos.ts:263`. Only the video cap has a test that would fail without the limit |
| PAR-QA-11 | VERIFIED live | No session: 401 with or without key and with malformed ids. Session without key: 422 |
| PAR-QA-12 | STILL OPEN (low, in part) | Videos route fixed. Eligible-occurrences still has two different 404 messages (`parent-portal.ts:478` and `loadEntitlementInAcademy`) |
| PAR-QA-13 | DEFERRED | Pass 3 |
| PAR-QA-14 | VERIFIED | No lint error in parent files |

## B. Fix-task items 1-21

| Item | Result | Evidence |
|---|---|---|
| 1 Times | PASS | As PAR-QA-01. Admin and coach endpoints untouched |
| 2 Makeup rules | PASS | Parent path only; admin `assignMakeup` keeps the default |
| 3 URL student | PASS | `entitlements.ts:111-113`; live |
| 4 Videos | PASS | `student-videos.ts:255-263` is a new parent-only function; `listStudentVideos` unchanged |
| 5 Dashboard | PASS | `parent-portal.ts:149-166` |
| 6 Limits | PARTLY | Limits present. The schedule's older `LIMIT 30` (`parent-portal.ts:410`) cuts skipped rows first (PAR-QA-16) |
| 7 Write routes | PASS | Session, role, membership and CSRF run before id, key and body checks. No body size limit in the shared `parseBody` (PAR-QA-17) |
| 8 Videos 404 | PASS | Identical bodies for another family's and an unknown student |
| 9 Empty states | PASS | All five tabs |
| 10 No server text | PASS | One mapping. Three dialogs keep their own copy of the network message (PAR-QA-18) |
| 11 `history_locked` | PASS | Move `entitlements.ts:1122-1126`, skip `:1281-1285`; copy uses `HISTORY_LOCK_DAYS`. Makeup needs no lock: it accepts only future destinations |
| 12 Raw values | PARTLY | All enums labelled. Video category is free text in the schema (`migrations/0014`, `category text`) and is shown as entered; owner decision |
| 13 Lint | PASS | |
| 14 Dialogs | PASS (code only) | `formatSessionWhen` (`format.ts:165-180`) in all three; success stays open with "Tutup" |
| 15 Accessibility | PASS (code only) | `role="alert"`, `aria-labelledby`, child name is a button; `DashboardLayout.tsx` aria-labels only |
| 16 Missing-button reason | PARTLY | Reasons shown for started and unscheduled rows. "Skip already used" is not shown: the schedule row has no such field, so the parent taps skip and gets the refusal message |
| 17 Small screens | PASS (code only) | `max-h` classes on the three dialogs; `h-11` controls. The shared dialog close button is not resized |
| 18 Dates | PASS | `ChildPackages.tsx:67`, `ChildReports.tsx:58` |
| 19 Long text | PASS | |
| 20 Session end | PASS (code) | `AuthShell.tsx:203-215, 228-233`. Shared: coach gets both notices; admin gets the logout notice only. Public views unchanged |
| 21 Login copy | PASS | `AuthShell.tsx:367, 432` |

## C. Regression checks

- **Changed existing tests:** every change follows an intended behaviour change and is in the fix report: `parent-portal.test.ts:453` and `student-videos.test.ts:146` (403 to 404, item 8); fixtures at `student-videos.test.ts:121` and `parent-portal-ui.test.ts:275` gain `isPublished: true` (item 4); `public-language-consistency.test.ts:150, 159` (new copy, item 21). The observer's change to `tests/unit/parent-qa-pass2-time.test.ts` (input changed to the real UTC instant, expectation kept) is a legitimate correction, and the API side is asserted with exact strings elsewhere.
- **New tests:** the integration and render tests would fail if the rules were reverted. Unit tests cover the helpers, not their wiring into components. Weak: "packages: the parent list is bounded" (`parent-fix-round1.test.ts:414`) would pass without a limit.
- **Scope:** no file under `src/app/api/admin/` or `src/app/api/coach/` changed; no migration; no dependency change. `attendance-policy.ts` only gains the exported constant. `DashboardLayout.tsx`: aria-labels only.
- **Access control:** the full round 1 matrix re-run live, all as expected.

## New defects (PAR-QA-15 onward)

### PAR-QA-15: a parent can skip a session that has already started and has attendance
- Severity: high (provisional: depends on the intended rule)
- Steps: an active entitlement on a session two days ago, child marked present; `POST …/skip`
- Expected: refused. The UI hides the skip button for a started session and says "Sesi sudah dimulai atau selesai, jadwal tidak bisa diubah."
- Actual: 200, `skipAllowanceRemaining: 0`; the entitlement is released and a makeup into a future session can be booked, so one entitlement gives two sessions
- Suspected location: `src/lib/domain/entitlements.ts:1262-1290` (`parentSkipEntitlement` checks only the 7-day lock)

### PAR-QA-16: a skipped session can disappear from the schedule
- Severity: medium (the limit existed before the fix round)
- Steps: a child with 30 dated entitlements and one skipped entitlement; `GET …/schedule`
- Expected: every skipped entitlement is listed, because it needs the makeup button
- Actual: the query orders `occurrence_date DESC NULLS LAST` with `LIMIT 30`, so rows without an occurrence are cut first
- Suspected location: `src/lib/domain/parent-portal.ts:408-410`

### PAR-QA-17: no request body size limit on the parent write routes
- Severity: low (shared `parseBody`, `src/lib/api/handler.ts:120-146`; every role's routes)
- Actual: a 2 MB body is read in full and rejected only by the field length rule

### PAR-QA-18: three dialogs hardcode the network-error copy
- Severity: low
- `SkipActionDialog.tsx:142`, `MoveActionDialog.tsx:217`, `MakeupActionDialog.tsx:203` instead of the constant in `messages.ts`

### PAR-QA-19: empty-children copy points to a contact the app does not have
- Severity: low (owner copy)
- `ParentPortal.tsx:311`: "Hubungi akademi untuk mendaftarkan anak Anda…"

## Test data created or changed

No successful write in the dev database (about 25 refused POST calls). New
file `tests/integration/api/parent-qa-round2.test.ts` (7 tests, 2 failing
on purpose).

## Not covered and why

- Browser rendering: 360 px, dialogs, tap sizes, focus, announcements, the login notice, the video iframe.
- Live successful skip, move, makeup; live `history_locked`; live unpublished videos; live attendance and report times: no suitable data, covered by integration tests.
- `tests/integration/pg/pg-parent-entitlements-concurrency.test.ts`: skipped without a real Postgres test database.
- Limits for children, packages and reports; the dashboard with more than 10 sessions.

---

# Round 3: PASS

Date: 2026-12-11. Run by `qa-engineer` against the uncommitted fix rounds 1
and 2 on branch `qa-loop/parent-pages`. Saved by the observer.

Verdict basis: PAR-QA-15 and PAR-QA-16 are fixed and no bypass of the
started-session rule was found. All six round 2 items pass. No blocker or
high is open. No assertion was weakened. The six new findings are low or
owner decisions.

## Commands run and results

- Preflight `QA_PREFLIGHT_OK`. One parent login.
- `bunx tsc --noEmit`: exit 0.
- `bunx eslint` on the 38 changed or new files: `✖ 100 problems (0 errors, 100 warnings)`.
- `bun run lint`: `✖ 627 problems (20 errors, 607 warnings)`. All 20 errors are outside the parent area and outside the diff. The rise in warnings is from test files.
- `bun test tests/unit`: `154 pass, 0 fail`, 13 files.
- `bun test tests/component`: `125 pass, 4 fail`, 21 files. Exactly the four known failures.
- Integration, one file per run: parent-entitlements 26/0; parent-fix-round1 18/0; parent-fix-round2 9/0; parent-makeup-action 12/0; parent-move-action 15/0; parent-portal 30/0; parent-portal-ui 13/0; parent-qa-pass2 6/0; parent-qa-round2 7/0; parent-schedule-api 18/0; parent-skip-action 8/0; entitlements 15/0; student-videos 12/0; registration 25/0; public-input-validation 23/0; new `parent-qa-round3` 14/0.
- Production build: `NODE_ENV=production bun run build`, exit 0, `✓ Compiled successfully in 6.2s`.

## A. Fix round 2 items 1-6

| Item | Result | Evidence |
|---|---|---|
| 1 Started session (PAR-QA-15) | PASS | See below. Live: skip and move on a session of 2026-12-05 both answer 409 `past_occurrence`; the schedule is byte-identical afterwards |
| 2 Schedule rows (PAR-QA-16) | PASS | `queryScheduleRows`: rows that need action have no limit, dated rows are limited to 100, the two sets are disjoint, order unchanged. Live: 8 rows, UTC times |
| 3 `skipAvailable` | PASS | Same count, scope and comparison as `skipEntitlementCore`. Live: all 8 rows `false` (the package's one skip is used). The number is not sent |
| 4 One 404 body | PASS by test; live in part | Unknown entitlement live: 404 "Entitlement not found." Another family's id: by test |
| 5 One network message | PASS | The three dialogs use `PARENT_NETWORK_ERROR` (`messages.ts:14`) |
| 6 Limit tests | PASS | `parent-fix-round1.test.ts:412-459`: 105 packages assert 100; 101 reports assert 100 |

Item 1 in detail. Order of checks for skip: guardian and URL student, lock,
idempotency replay, status active, session assigned, 7-day lock
(`history_locked`, `entitlements.ts:1285-1291`), started (`past_occurrence`,
`:1294-1296`), allowance. For move: guardian, lock, replay, stale source,
no-op return, source 7-day lock (`:1121`), source started (`:1130-1132`),
destination in the future (`:1135-1137`), then status, class, version,
capacity and move limit.

| Case | Skip | Move |
|---|---|---|
| Future session | 200 | 200 |
| Started 1 hour ago | 409 `past_occurrence` | 409 `past_occurrence` |
| 2 days ago, attended | 409 `past_occurrence` | 409 `past_occurrence` |
| 10 days ago | 403 `history_locked` | 403 `history_locked` |

Attempts to get round the rule, none of which changed state: a replay with
a key first used before the start (stored result returned, no new event); a
no-op move on a started session (`noOp: true`, nothing changed); a future
destination with a started source (409); a started destination (409); a
start time exactly equal to now (refused). A makeup for a skipped
entitlement still works, and a makeup into a started session is refused.
Admin skip and makeup are unchanged (`entitlements.test.ts` 15/0).

## B. Regression checks

- **Changed tests:** `parent-skip-action-language.test.ts` now asserts the exact text of the shared constant and that the dialog uses it; not weakened, but the dialog copy lost "Coba lagi?" (PAR-QA-25). The engineer's two edits to `parent-qa-round2.test.ts` (missing import, fixture capacity) are legitimate; no assertion changed. `parent-fix-round1.test.ts` limit tests were strengthened. Round 1's changes are as judged in round 2.
- **New tests:** the nine integration tests would fail with the fix reverted. The unit tests cover the helpers, not their wiring into `ChildSchedule.tsx`.
- **Scope:** no change under `src/app/api/admin/`, `src/app/api/coach/`, `src/components/admin/`, `src/components/coach/`, `migrations/`, `scripts/` or `package.json`.
- **Round 1 highs:** still verified, live and by test. Access-control spot check live: as expected.

## New defects (PAR-QA-20 onward)

All low.

### PAR-QA-20: admin and coach logout and login copy changed through the shared login screen
- Owner decision. After logout an admin or coach now sees the login form with "Anda sudah keluar." instead of the public landing page, and the login hint reads "Masukkan email dan kata sandi Anda." (`src/components/auth/AuthShell.tsx`). Allowed by round 1 items 20 and 21

### PAR-QA-21: the query for rows that need action has no limit
- `parent-portal.ts`, `queryScheduleRows`. Required by the fix task; bounded by one child's entitlements

### PAR-QA-22: skipped rows show "—" for date and class, and now come first
- `ChildSchedule.tsx`, `format.ts:29-30`. Needs a browser check and a design decision on what a skipped row shows

### PAR-QA-23: no length limit on the `Idempotency-Key` header
- The three write routes, about `:30-33`

### PAR-QA-24: a no-op move skips the started and lock checks
- `entitlements.ts:1075`. Nothing changes; one idempotency row and one audit row are written per new key

### PAR-QA-25: the dialog network message no longer ends with "Coba lagi?"
- Owner copy. The retry button remains

## Test data created or changed

No successful write in the dev database. New file
`tests/integration/api/parent-qa-round3.test.ts` (14 tests, all pass).

## Not covered and why

- Browser rendering: 360 px, dialogs, focus, tap sizes, the schedule with action rows first.
- Live successful skip, move, makeup, no-op move and replay (refused writes only in this round).
- `ChildSchedule.tsx` button wiring: code reading, no render test.
- `tests/integration/pg/pg-parent-entitlements-concurrency.test.ts`: needs a real Postgres test database.
- Admin and coach login and logout behaviour: code reading only.
