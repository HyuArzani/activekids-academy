# Content fill report

Written by the observer from the content-fill agent's hand-back (the agent
could not write files). FILL-01, 02, and 03 were re-checked by the observer
against the code; the rest is as the agent reported.

## Result per step

| # | Step | Result | What exists now |
|---|---|---|---|
| 1 | Landing content published | done | Publication version 1: hero, about, 3 programs, 2 sample coaches. Schedules and contact empty (no facts supplied) |
| 2 | Classes | done | 3 classes: Semangat, Membara (seeded), Advance (new) |
| 3 | Schedules and sessions | partly | Advance only: 1 slot (Sat 18:00-19:30, sample), 4 sessions. Seeded classes blocked by FILL-01 |
| 4 | Package plans | partly | 2 seeded plans exist but cannot be used (FILL-02) |
| 5 | Public registrations | done | 6 `Contoh` families |
| 6 | Approve / reject | done | 4 approved, 1 rejected, 1 pending |
| 7 | Enrolment | done | Happened automatically on approval: 2 in Advance, 1 Semangat, 1 Membara |
| 8 | Packages and payments | blocked | FILL-02, and no amounts supplied |
| 9 | Coach assignment | blocked | FILL-03 |
| 10 | Attendance by coach | blocked | depends on 9 |
| 11 | Training plan by coach | blocked | depends on 9 (403 "not assigned") |
| 12 | Expenses | not attempted | no amounts supplied; none invented |
| 13 | Gallery and videos | not attempted | needs images or YouTube links |
| 14 | Parent read-through | partly | All endpoints for `QA-Siswa Uji` return 200 but are empty: the child is in Semangat, which has no sessions |

## Blockers for the fullstack engineer

### FILL-01: Seeded class ids are rejected as invalid UUIDs
- Step: 3, and any explicit enrolment into a seeded class
- Request: any admin route with a seeded class id, for example
  `POST /api/admin/classes/00000000-0000-0000-0000-000000000010/schedule-versions`
- Response: 422 "Invalid class ID" / "classId: Invalid UUID"
- Cause (confirmed): `z.string().uuid()` in Zod 4 enforces the RFC version
  and variant bits; the seed ids have version 0. `z.guid()` accepts them.
  `.uuid()` is used 61 times under `src/`.
- Why this blocks: an admin cannot add a schedule, generate sessions, or
  open the roster for the two classes that ship with the seed. Note that
  the default academy id `…0001` has the same shape; check why it passes
  where it does.
- Suspected location: `src/app/api/admin/classes/[id]/route.ts:10`,
  `…/schedule-versions/route.ts:10`, `…/generate-occurrences/route.ts:7`,
  `…/roster/route.ts:7`, `src/app/api/admin/students/[id]/enrollments/route.ts:13`
- Fix direction: one shared id schema (for example `z.guid()`) used
  everywhere, or reseed with valid v4 ids. Not both.

### FILL-02: Seeded package plan ids are rejected the same way
- Step: 4, 8
- Response: 422 on `POST /api/admin/students/<id>/packages` with plan id
  `…0020` or `…0021`
- Why this blocks: no student can be given a package, so no payment,
  entitlement, quota, skip, move, or makeup flow can be exercised.
- Suspected location: `src/app/api/admin/students/[id]/packages/route.ts:8`
- Same fix as FILL-01.

### FILL-03: No way to assign a coach to a class or student
- Step: 9, and therefore 10, 11, and the coach half of 14
- Confirmed: `coach_student_assignments` is read in
  `src/lib/domain/attendance.ts`, `coach-attendance.ts`,
  `student-videos.ts`, `training-plans.ts`, but no code under `src/` inserts
  or updates it. Only `scripts/provision-qa-accounts.ts` writes it.
- Why this blocks: a coach account created in production can never see a
  session, mark attendance, write a plan, or add a video. The coach portal
  is unusable without direct database access. There is also no admin UI to
  create a coach account; check that too.
- Fix direction: this is a missing feature, not a bug. Needs an admin API
  and screen (assign coach to class, which covers its students), with a
  short design spec first.

### FILL-04 (owner content, not a code defect): no amounts available
- Package plans have no price field; payments and expenses take an amount
  typed per record. Nothing was recorded because no prices were supplied.
- Decision needed: give sample amounts for the dev database, or the real
  price list.

## Friction

- Login is limited to 5 attempts per email per 15 minutes, including
  successful ones. A script that logs in per step locks itself out (the
  agent waited about 30 minutes). QA scripts must log in once and reuse the
  session. Worth checking whether successful logins should count.
- Approving a registration silently enrols the child in the preferred class.
  Convenient, but the admin is not told.
- `GET /api/admin/students` returns snake_case fields; other endpoints use
  camelCase.
- `GET` payments and expenses fail with 422 unless a student id or date
  range is given, instead of defaulting to the current month.

## Records created

- Landing: page `8e99f993-5434-4564-b6f7-5b2af8686058`, publication
  `2ba411a7-4195-47e7-8fc1-4df70133dc95` (version 1)
- Class Advance `34c19bcf-35c8-41bb-8ce6-1ff673740387`; schedule version
  `db48561a-1f51-4999-8306-a218017dd838`; slot
  `89fc70d0-5f1d-455f-bdac-798d65d435cb`; 4 sessions, first
  `d6222083-d21a-4fab-90ab-24ed7e895d77`
- Registrations: approved `1260cc69-1503-4023-bda4-7ea3ad68c46b`,
  `9b24ff78-43b7-409c-a605-abdd4dfd00e3`,
  `0220b3b1-0610-499e-ba24-9a4a911815fd`,
  `ed684d39-a6bc-456b-9b04-a6fc9fdf7eaf`; rejected
  `77c7bebe-d28c-4ae4-ade6-80d8c400e16d`; pending
  `8c38c807-d365-4c1e-b97b-d3a1253fccb3`
- Students: Contoh Rafi Santoso `87dee2f1-ae78-4283-88ea-6c6c85d91949`,
  Contoh Dimas Rahayu `de856cda-004a-40b9-b4b8-e56e4154cbb9`,
  Contoh Keisha Wijaya `30070c74-4b61-4b96-afe4-b049f92daaf8`,
  Contoh Galih Lestari `7bdcd953-fc71-4b3b-8455-e231a23991e5`
  (guardian accounts were created with them; ids not recorded)
- Nothing else: no packages, payments, expenses, attendance, plans,
  gallery, or videos.

## Not attempted and why

- Payments and expenses: no amounts supplied.
- Gallery and videos: no images or YouTube links supplied.
- Landing schedules, address, and contact: academy facts, brief is blank.
- Parent checks for the `Contoh` children: they are not linked to the QA
  parent account.
