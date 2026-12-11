# Pass 2 QA task: parent pages

Read `docs/tasks/README.md` first (rules for every agent), then
`docs/HANDOFF.md`, section "Things that are easy to get wrong".

## Scope

| Route | Component or code |
|---|---|
| `/domain?view=login` (as a parent), forced password change, logout | `src/components/auth/AuthShell.tsx` |
| `/parent` | `src/app/parent/page.tsx`, `src/components/parent/ParentPortal.tsx` |
| Child tabs | `ChildSchedule.tsx`, `ChildPackages.tsx`, `ChildAttendance.tsx`, `ChildReports.tsx`, `ChildPlans.tsx`, `ChildVideos.tsx`, `FetchStateView.tsx` |
| Actions | `SkipActionDialog.tsx`, `MoveActionDialog.tsx`, `MakeupActionDialog.tsx` |
| APIs | everything under `src/app/api/parent/` (12 routes) |
| Domain | `src/lib/domain/parent-portal.ts`, `src/lib/parent-ui/*`, the entitlement skip, move and makeup code the routes call |

Out of scope: `/admin`, `/coach` and their APIs, and the public pages
(Pass 1, closed). Admin or coach calls are allowed only to prove that a
parent cannot use them.

## Setup

1. `bun run dev` in the background; wait until http://localhost:3001
   answers (the first request to each route can take 30 seconds or more).
2. `bun run --bun scripts/qa-preflight.ts` must print `QA_PREFLIGHT_OK`.
   Run it once. The default academy id is
   `00000000-0000-0000-0000-000000000001`.
3. Log in **once** as the QA parent (`QA_PARENT_EMAIL`, `QA_PARENT_PASSWORD`
   from the `QA_` lines of `.env`) and reuse the cookie jar for the whole
   run. Login is limited to 5 attempts per email per 15 minutes, successful
   ones included. If you need an admin or coach session for a negative
   check, also log in once per role. Never print a password or a session
   cookie in the report.
4. Role routes need `?academyId=`. Writes need `X-CSRF-Token`. Parent skip,
   move and makeup also need `Idempotency-Key`. Read the route handler to
   learn how the CSRF token is obtained.
5. You have no browser. Test over HTTP with `curl` or a small Bun script
   kept in the scratchpad folder outside the repository, and by reading the
   component code. Mark anything that needs real rendering "not covered:
   needs browser".
6. Stop the dev server when you finish and confirm port 3001 is free.

## Checks

Each check needs evidence: the command and the status or body excerpt, or a
`file:line`.

**A. Access control** (most important)
1. Every route under `/api/parent/` without a session: 401. With the coach
   session and with the admin session: 403 (or say what happens and whether
   it is intended).
2. With the parent session: a `studentId` that belongs to another guardian
   (take a real one from an admin list call), an unknown id, and a
   malformed id, on every `children/[studentId]/…` route and on
   `students/[id]/videos`. Expected 403 or 404, never data and never 500.
3. An `entitlementId` that belongs to a different child, on
   `eligible-occurrences`, `skip`, `move`, `makeup`. Expected 403 or 404.
4. Another academy's id or a missing `academyId` on each route.
5. Writes (`skip`, `move`, `makeup`) without `X-CSRF-Token`: 403. Without
   `Idempotency-Key`: say what happens.
6. `GET /parent` without a session: where does the visitor end up? Does the
   HTML of `/parent` leak any data before the client checks the session?
7. Does a response ever contain another family's data, internal notes,
   coach-only fields, payment amounts of other students, or password or
   session material? Read each route's SELECT and response mapping.

**B. Read endpoints**
8. Call each GET route for each of the QA parent's children. Record status,
   shape, and whether the data is plausible: dates in the future for
   "upcoming", remaining sessions not negative, totals consistent between
   `dashboard/summary`, `packages` and `schedule`.
9. Known defect FILL-07: the dashboard repeats the same upcoming session
   once per entitlement. Confirm with the live response and count rows
   against distinct sessions.
10. Known defect FILL-08: parent endpoints return Jakarta wall-clock time
    with a literal `Z`. List every parent field that does this, with the
    value, and how each component formats it (`src/lib/parent-ui/format.ts`):
    is the time a parent sees correct or 7 hours off?
11. Empty states: a child with no attendance, no reports, no videos, no
    plans. Does the API return an empty list with 200, and does the
    component show an Indonesian empty message (code reading)?
12. Pagination or limits: is any list unbounded?

**C. Skip, move, makeup** (these change data; keep it minimal)
13. Read the three routes and the domain code first. State the rules: who
    may act, deadlines, quota per package, what counts as eligible.
14. Input handling on each write without causing a successful change:
    empty body, wrong types, unknown occurrence id, an occurrence of
    another class, a past occurrence, a body over the size limit. Expected
    4xx with an Indonesian message, never 500.
15. At most **one** successful move and **one** successful makeup in this
    run (a skip was already used in an earlier run and the quota is 1). For
    each: replay with the same `Idempotency-Key` (same result, no second
    change), then the same key with a different body (expected conflict).
    Then check that `schedule`, `packages` and `dashboard/summary` agree
    with the change.
16. Quota: try a second skip where the quota is used up. Expected a clear
    refusal in Indonesian.
17. Race: is the quota check and the write in one transaction? Code
    reading; cite the lines.

**D. Login and account** (parent role only)
18. Login with a wrong password once: message, status, no hint whether the
    email exists. Do not repeat it (rate limit).
19. Session cookie flags (`HttpOnly`, `SameSite`, `Secure` in production
    only), and what logout does to the session (cookie cleared, a later API
    call gives 401).
20. Forced password change: code reading only. Do not change the QA
    password.
21. Is there any way for a parent to reach `/admin` or `/coach` screens or
    data? What does the role switch in `AuthShell` do for a parent?

**E. Content and language**
22. Every visible English string, raw enum, raw ISO date, raw id, or
    developer wording in the parent components, with `file:line`.
23. Money and dates: formatted with the helpers in
    `src/lib/parent-ui/format.ts` (Rupiah, Asia/Jakarta)?
24. Videos: only `youtube.com` or `youtu.be` embeds, no raw URL injected
    into `src` without a check; a parent sees only published videos of
    their own child. Does the CSP allow the embed?

**F. States and resilience** (code reading)
25. Loading, empty and error state for each tab and each dialog. What does
    the parent see when an API call returns 401 (session expired), 403,
    429, 500, or the network fails?
26. Double submit on a dialog button: is it disabled while the request is
    running?

**G. Project health**
27. `bunx tsc --noEmit` (then `git checkout tsconfig.tsbuildinfo`);
    `bun run lint` and list the errors in parent files only
    (`src/components/parent/ChildPlans.tsx` is known to have
    `react-hooks/set-state-in-effect`); with the database variables
    cleared: `bun test tests/unit`, `bun test tests/component`, and each of
    `tests/integration/api/parent-*.test.ts` one file per run. Quote the
    summary lines. Four component failures are known and not part of this
    pass (`admin-student-class-language.test.ts:54`,
    `dashboard-overview-language.test.ts:22`,
    `public-language-consistency.test.ts:168` and `:184`); report any other
    failure.
28. Test quality: do the parent tests assert behaviour, or only that a
    string exists in a source file? Name the access-control cases from
    section A that have no test.

## Output

Write `docs/qa/parent-pages.md` (if you cannot write the file, put the
complete report in your final message instead):

```
# QA parent pages: PASS | FAIL
## Commands run and results
## Checks 1-28 (pass / fail / not covered, with evidence)
## Defects
### PAR-QA-01: <title>
- Severity: blocker | high | medium | low
- Steps / Expected / Actual / Evidence / Suspected location (file:line)
## Test data created or changed
## Not covered and why
```

Severity guide: blocker is one family seeing or changing another family's
data, or a change without authentication; high is wrong data shown to a
parent (times, quota, money) or a 500 on a normal action; medium is
confusing or inconsistent behaviour; low is polish.

Missing V1 features are not defects (see `docs/v1-gap-checklist.md`); note
them once. You may add tests under `tests/`. Do not edit `src/`,
`migrations/`, `scripts/`, or `docs/qa/findings.md`.
