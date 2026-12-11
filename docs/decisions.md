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

### D-05: Registration becomes multi-child with a trial date (V1)
- Decision: one parent can register more than one child in a single
  registration. Remove the preferred-communication choice and the class
  choice. Class is determined by the child's date of birth. The parent picks
  training days from three options only (Tuesday, Saturday, Tuesday +
  Saturday) and a trial date from the upcoming available Tuesdays and
  Saturdays. A trial child appears in the list of children attending the
  session on the chosen day.
- Full note, current state, proposed design, and the open questions that
  must be answered before work starts:
  `docs/tasks/05-registration-multi-child/note.md`.
- Answered by the owner the same day:
  - Semangat is ages 2 to 6, Membara 6 to 12. Advance is by coach selection
    and is not open for registration.
  - A child outside the age range is still registered, for admin review.
  - Training preference and trial date are separate choices. The trial is
    one calendar date; only Tuesdays and Saturdays can be picked.
  - One training preference and one trial date for all siblings.
  - A trial child enters the session roster immediately on registration.
  - Trial is free; the form may say so.
  - At most 6 children per registration.
  - A required Terms and Conditions checkbox, with standard legal text.
- Further details proposed by the assistant and approved by the owner:
  under 6 goes to Semangat, 6 up to but not including 13 goes to Membara,
  age counted on the trial date; the trial calendar shows 4 weeks ahead
  starting tomorrow; no trial capacity limit in V1; a trial child shows as
  "Trial" in that one session only; after the trial the admin approves, the
  child becomes an active student, and payment follows D-03; all classes
  train on Tuesday and Saturday only.

## 2026-12-11

Decided by the owner after Pass 2 (parent pages).

### D-06: No limit on skips and moves
- Decision: a parent may skip and move sessions as often as they want. The
  one-skip-per-package rule and the two-moves-per-session rule are removed.
- Built on 2026-12-11: the two checks were removed from
  `src/lib/domain/entitlements.ts`. The same code serves the admin skip, so
  admins are no longer limited either.
- Not changed: the `skip_allowance` column and the
  `NORMAL_MOVE_LIMIT_PER_ENTITLEMENT` setting still exist but are not
  enforced. Every skip still creates a makeup right, and capacity, class and
  date rules still apply.
- Not verified: two concurrency tests that need a real PostgreSQL (T8, T14)
  asserted the old limits. They are skipped and need a rewrite.

### D-07: Logout landing by role
- Decision: a parent goes to the public landing page after logout. Admins
  and coaches stay on their login form with the notice "Anda sudah keluar."
- Built on 2026-12-11 in `src/components/auth/AuthShell.tsx`. Not checked in
  a browser.

### D-08: A parent cannot skip or move a started session
- Decision: confirmed. Once a session has started, a parent cannot skip or
  move it. An admin still can.
- Built in Pass 2 fix round 2.

### D-09: Parents see attendance notes and video notes
- Decision: confirmed. Both are meant for parents. No change needed.
- Consequence: coaches and admins must write these notes knowing parents
  read them. The admin and coach screens do not say so yet (Pass 3 and 4).

### D-10: Video categories are managed by the admin
- Decision: video categories become a list the admin can create, edit and
  delete, instead of free text. The owner gives the first list later.
- Not built. Planned for Pass 3 (admin pages), because the category is
  chosen when a video is uploaded.

## Still open (no decision yet)

| Topic | Where it came from |
|---|---|
| Admin screen to create a coach account | `00-content-fill/fix-report.md` |
| Academy name in the database ("Futsal Academy Default") and a way to rename it | FILL-09 |
| Terms and Conditions text: draft to be written and reviewed by the owner (checkbox itself decided in D-05) | `docs/design/reviews/public-pages.md`, PUB-UX-08 |
| Real content: contact, address, photos, videos, coach profiles, prices | PRD section 9, design review "Needs owner" |
