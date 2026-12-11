# Handoff: state of the project for the next session

Written 2026-12-04. Read this first, then `docs/decisions.md`.

## Where things are

- `main` contains everything up to PR #1 (merged): PRD, technical design,
  agent definitions, Copilot prompts, the public-pages fix round, shared id
  validation, coach assignment, and the production build fix.
- Vercel deploys `main` automatically. There is no CI: no tests or lint run
  before a deploy. Netlify was dropped from the repository (`netlify.toml`
  removed); the owner still has to unlink the Netlify site on their side.
- The app runs locally with `bun run dev` (port 3001, `--webpack`) against a
  Supabase **dev** database that will be thrown away. A new database will be
  created for production.

## Documents, by purpose

| Read | For |
|---|---|
| `docs/decisions.md` | Owner decisions D-01 to D-05. Treat as requirements |
| `docs/tasks/README.md` | The page-by-page loop, pass criteria, rules for every agent |
| `docs/tasks/05-registration-multi-child/note.md` | Next feature: multi-child registration with trial. All decisions complete (in Bahasa Indonesia) |
| `docs/tasks/00-content-fill/report-round2.md` | Defects FILL-05 to FILL-10 and what data exists in the dev database |
| `docs/tasks/01-public-pages/` | Pass 1 task, fix task, fix report, and the unrun QA round 2 brief |
| `docs/qa/public-pages.md`, `docs/design/reviews/public-pages.md` | QA and design findings for the public pages |
| `docs/PRD.md`, `docs/technical-design.md`, `docs/v1-gap-checklist.md` | Product and architecture baseline |

## Work loop status

| Pass | Area | Status |
|---|---|---|
| 1 | Public pages | Initial QA and design review done, fix round done. **QA round 2 not run** (owner stopped it). Brief is ready: `01-public-pages/qa-round2-task.md` |
| 2 | Parent pages | Not started |
| 3 | Admin pages | Not started |
| 4 | Coach pages | Not started |

The owner wants the loop to stop after each pass for review.

## Decided but not built

- D-01: admin may backdate an enrolment start.
- D-02: admin may add a missing attendance record on a locked session.
- D-03: recording a payment saves only the payment, no package; then
  redirect to the student's package page. `recordPayment` currently always
  creates a package.
- D-04: add a `coach_class_assignments` table by migration.
- D-05: multi-child registration with trial date (see the note).

## Known defects, not fixed

- FILL-06: WhatsApp payment message shows `Rp 1000000.00` and UTC times.
- FILL-08: admin and parent endpoints return Jakarta time labelled `Z`;
  the coach endpoint returns real UTC.
- FILL-07: parent dashboard repeats upcoming sessions (one per entitlement).
- FILL-09: academy is named "Futsal Academy Default" in the database; no
  screen to rename it.
- No admin screen to create a coach account.
- Rate limiting reads a Netlify-only client IP header
  (`x-nf-client-connection-ip`). On Vercel all visitors share one bucket.
  Must be fixed before real traffic.
- 4 component tests fail on `main` because the owner's "fix style" commit
  changed wording ("Dasbor", "Akademi", "Tervalidasi") and added the
  identifier `isAuthenticatedDashboard`. The expectations are stale; ask
  which wording is intended before editing them.
- 3 tests in `tests/integration/api/admin-attendance.test.ts` fail with 403
  (same cause as FILL-05; resolved by D-01 and D-02).
- Lint: 21 errors, all `react-hooks/set-state-in-effect` in admin, coach,
  parent, and shared UI files.

## Things that are easy to get wrong

- **Next.js 16.** APIs differ from older versions. Read
  `node_modules/next/dist/docs/` first. Middleware is `src/proxy.ts`.
- **Pages are rendered per request** (`await connection()` in
  `src/app/layout.tsx`) because the CSP uses a per-request nonce. Do not
  remove it, and do not add static generation, without changing the CSP.
- **`useSearchParams` needs a Suspense boundary.** `AuthShell` uses it; a
  page that renders `AuthShell` without `<Suspense>` breaks the production
  build while `dev` still works. Run `NODE_ENV=production bun run build`
  before pushing UI changes; the local `.env` sets `NODE_ENV=development`,
  which makes `next build` fail in a misleading way.
- **Ids:** validate with `idSchema` from `src/lib/validation/ids.ts`, never
  `z.string().uuid()`. Seeded ids are not RFC UUIDs.
- **Tests must not touch Supabase.** Run as
  `DATABASE_URL= TEST_DATABASE_URL= bun test <path>`, folder by folder. The
  whole `tests/integration` folder in one run does not finish cleanly.
- **Login rate limit:** 5 attempts per email per 15 minutes, successful
  ones included. Scripts must log in once per role and reuse the cookies.
- **API calls:** role routes need `?academyId=`; writes need `X-CSRF-Token`;
  parent skip, move, and makeup also need `Idempotency-Key`.
- **`.env`:** read only the `QA_` lines. QA logins are created by
  `scripts/provision-qa-accounts.ts` and checked by `scripts/qa-preflight.ts`
  (the preflight uses one login per role).
- **Agents:** the `qa-engineer`, `ui-ux-designer`, and `fullstack-engineer`
  definitions use the cheapest model. The QA and design agents have no
  browser; nothing in this project has been checked in a real browser yet.
  General-purpose subagents could not write files in the repository, so the
  observer saved their reports.
- **Owner preferences:** commit, push, or open a PR only when asked. Do not
  invent academy facts; sample data uses `Contoh …` names and `QA-` prefixes.
  When a decision is unclear, ask before writing it down. The owner writes
  in English and Bahasa Indonesia.

## Dev database contents

Three classes (Semangat, Membara, Advance), 34 sessions from 2026-11-20 to
2027-01-02, five students with packages and payments, two expenses, three
training plans, one student video, landing content published as version 2.
No attendance records. Sample schedules are not yet Tuesday and Saturday
only, which D-05 requires. Record ids are in the content-fill reports.
