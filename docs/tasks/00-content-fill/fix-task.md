# Fix task: unblock the content fill (FILL-01, 02, 03)

Read `docs/tasks/README.md` first, then
`docs/tasks/00-content-fill/report.md` for the evidence behind each item.

The working tree already holds uncommitted fixes for the public pages. Do
not revert or rework them.

## Item 1: seeded ids are rejected as invalid UUIDs (FILL-01, FILL-02)

`z.string().uuid()` in Zod 4 enforces RFC version and variant bits. The seed
uses ids such as `00000000-0000-0000-0000-000000000010`, which PostgreSQL
accepts and Zod rejects. `z.guid()` accepts any 8-4-4-4-12 hex string.

1. Add one shared schema, for example `idSchema` in a small module under
   `src/lib/` (look for an existing validation helper first and extend it).
   It must accept any 8-4-4-4-12 hex id and reject everything else.
2. Replace every `.uuid()` used for a database id under `src/` (about 61
   places: route params, query params, body fields) with the shared schema.
   Keep each existing error message. Do not change ids in the seed or in
   migrations.
3. The public routes changed in the last round validate `academyId` and
   application references; make them use the same shared schema.
4. Tests: a unit test for the schema (seed-style id accepted, v4 accepted,
   malformed rejected), and one integration test that performs an admin
   action on a seed-style class id and on a seed-style package plan id.

## Item 2: no way to assign a coach (FILL-03)

`coach_student_assignments` is read by the coach attendance, training plan,
and student video code, but nothing under `src/` writes it. Read
`migrations/0002_students_and_classes.sql` and the readers in
`src/lib/domain/` first so the write matches what they expect.

Build the smallest complete version:

1. Domain functions in `src/lib/domain/` (new file is fine): list coaches of
   the academy; list assignments for a class; assign a coach to a class,
   which creates or reactivates an assignment row for every actively
   enrolled student of that class; remove a coach from a class, which
   deactivates those rows. All in a transaction, scoped by `academy_id`,
   with an audit event, following the pattern of the nearest existing
   domain module.
2. Keep assignments in step with enrolment: when a student is enrolled in,
   transferred to, or leaves a class, the assignments for that class's
   coaches are created or deactivated accordingly. Find the enrolment and
   transfer functions and hook in there. If the schema makes this
   impossible without a migration, stop and report instead of adding one.
3. Admin API under `/api/admin/classes/[id]/coaches`: `GET` (list), `POST`
   (assign, body `coachUserId`), `DELETE` (remove). Through
   `handleApiRequest` with role admin, CSRF on writes, Zod bodies.
4. Admin UI: in the existing class detail or class management screen, a
   "Pelatih" section listing assigned coaches with an "Tambah Pelatih"
   select and a remove button. Bahasa Indonesia, existing `ui` components,
   loading, empty, and error states. Keep it plain.
5. Check whether an admin can create a coach **account** anywhere in the
   product. Do not build it in this task; report what you find.
6. Tests: integration tests for assign, remove, wrong role (403), a coach
   from another academy (rejected), and that an assigned coach then sees
   the class's sessions through `/api/coach/occurrences`.

No new migration unless truly unavoidable; if you believe one is needed,
stop that item and explain in the report.

## Done when

- `bunx tsc --noEmit` is clean; lint has no errors in files you touched.
- The new tests and the existing unit, component, and affected integration
  tests pass, run with the database variables cleared.
- `docs/tasks/00-content-fill/fix-report.md` exists: items done or not done
  with reasons, files changed, tests added, summary lines of each command,
  the answer to item 2.5, and what the content-fill agent should retry.
