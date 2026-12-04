# Owner decisions

Decisions made by the product owner. Agents treat these as requirements.
Newest first. Nothing here is implemented until a task says so.

## 2026-12-04

### D-01: Admin may backdate an enrolment start
- Decision: **yes.**
- An admin can set the start date of a student's enrolment to a date before
  the approval date, so earlier sessions accept that student.
- Source: `docs/tasks/00-content-fill/report-round2.md`, FILL-05.
- Open details for the design spec (not yet decided): how far back, and
  whether a reason is required. Audit event is required either way.

### D-02: Admin may add a missing attendance record on a locked session
- Decision: **yes.**
- Sessions older than seven days stay locked for coaches. An admin can
  create a new attendance record on a locked session, not only correct an
  existing one.
- Source: FILL-05.
- Open details: whether a reason is required (the existing correction flow
  is the model to follow).

### D-03: Recording a payment saves the payment only
- Decision: recording a payment creates **only the payment record**. It no
  longer creates a package. The package is added by hand.
- After the payment is saved, the screen redirects the admin to that
  student's package page to add the package.
- Source: FILL-10. Confirmed by the owner when asked to choose between
  three options.
- Consequences the engineer must handle: `recordPayment` currently always
  calls the package purchase; the WhatsApp payment message lists the
  package sessions, so it needs a version for a payment with no package
  yet; reports that join payments to packages must still add up.
- Open detail: whether a payment is later linked to the package it paid
  for. Not decided; ask before building a link.

### D-04: Add a class-to-coach table
- Decision: **do the migration.** The fullstack engineer adds a
  `coach_class_assignments` table so a coach is assigned to a class itself,
  including a class with no students yet, and students who join later get
  the class's coaches.
- Source: `docs/tasks/00-content-fill/fix-report.md`, item 2 limitation.
- The per-student rows in `coach_student_assignments` stay, derived from
  the class assignment. Migration must run on PgLite as well (no
  extensions), as a new numbered file.

## Still open (no decision yet)

| Topic | Where it came from |
|---|---|
| Admin screen to create a coach account | `00-content-fill/fix-report.md` |
| Academy name in the database ("Futsal Academy Default") and a way to rename it | FILL-09 |
| Consent checkbox wording and privacy page | `docs/design/reviews/public-pages.md`, PUB-UX-08 |
| Real content: contact, address, photos, videos, coach profiles, prices | PRD section 9, design review "Needs owner" |
