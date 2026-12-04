# Fix report: content-fill blockers

Written by the observer from the engineer's hand-back. The observer re-ran
the type-check result and the attendance test; other test results are the
engineer's.

## Item 1: seeded ids rejected (FILL-01, FILL-02): done

- New `src/lib/validation/ids.ts`: `idSchema = z.guid()`, `isIdShape()`.
- All 61 `z.string().uuid()` uses under `src/` replaced (46 files). Error
  messages kept.
- `public-validation.ts` and the class-preference check in
  `registration.ts` now use the shared check.
- Not changed: local `z.string().min(1)` id schemas in the gallery, videos,
  and resolve-guardian routes, and a local regex in parent routes. They
  accept any shape and may return 500 for a malformed id. For QA in the
  admin and parent passes.

## Item 2: coach assignment (FILL-03): done, with one limitation

- `src/lib/domain/coach-assignments.ts`: list coaches, list class coaches,
  assign, remove, and hooks that keep assignments in step with enrolment,
  transfer, end of enrolment, and registration approval.
- `GET | POST | DELETE /api/admin/classes/[id]/coaches`, admin only, CSRF on
  writes.
- "Pelatih" section in the class detail of `AdminShell.tsx`.
- **Limitation:** there is no class-to-coach table. The link exists only as
  rows per student, so assigning a coach to a class with no active students
  stores nothing, and a student who joins later gets no coach unless a
  classmate already has one. A proper fix needs a `coach_class_assignments`
  table (migration). Not added; needs a decision.
- **An admin cannot create a coach account.** No code path creates a coach
  membership; only `scripts/provision-qa-accounts.ts` does. Missing V1
  feature.

## Commands and results

| Command | Result |
|---|---|
| `bunx tsc --noEmit` | clean |
| `bun test tests/unit` | 96 pass, 0 fail |
| `bun test tests/component` | 122 pass, 0 fail |
| `admin-coach-assignments.test.ts` (new) | 14 pass, 0 fail |
| `admin-classes`, `admin-payments`, `admin-reports` | 18, 11, 14 pass, 0 fail |
| `admin-attendance.test.ts` | 19 pass, **3 fail** |
| `bun run lint` | 21 errors, all existing, none in new code |

The three attendance failures: an admin recording, duplicating, and
updating attendance gets 403 instead of 201, 409, and 200. The round 1 QA
run saw the same 403 before this change, so it is not caused by this round,
but it has not been diagnosed. It may be a real defect in admin attendance.
Carried to the admin pass.

The rest of `tests/integration` was not run.

## For the content fill to retry

Steps 3 (seeded classes), 4, 8, 9, 10, 11, 12, and 14. Assign the coach
after students are enrolled, because of the limitation above.
