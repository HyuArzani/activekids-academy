# Fix report: parent pages, round 1

Branch qa-loop/parent-pages. Nothing committed, pushed or deployed. No migration, no new dependency.

## Items (1-21): done | not done (why) | changed approach (why)

Group 1
1. DONE. Parent endpoints now emit true UTC instants: `to_char(... AT TIME ZONE 'UTC', ...)` at src/lib/domain/parent-portal.ts:160, 389, 394, 495-496, 559, 635, 675. Admin and coach endpoints untouched. Tests: tests/integration/api/parent-fix-round1.test.ts ("times: ..."), tests/unit/parent-fix-round1.test.ts ("times shown to parents"). CONFLICT, see Things QA should look at: tests/unit/parent-qa-pass2-time.test.ts PAR-QA-01 still asserts the old wall-clock input and now fails. Not edited (QA test, must not change).
2. DONE. `assignMakeupCore(..., parentRules = false)` at src/lib/domain/entitlements.ts:289, checks at :313-320 (past_occurrence, class_mismatch against pkg.class_id_at_purchase). `parentAssignMakeup` passes `true`. Admin callers keep the default (no new checks). Tests: parent-fix-round1 integration ("makeup: ...", 3 tests including a future same-class control that succeeds).
3. DONE. Routes validate studentId with idSchema; `verifyGuardianAccessForEntitlement` at src/lib/domain/entitlements.ts:112 throws Err.notFound("Entitlement not found.") when the entitlement belongs to another student (same message as unknown). Tests: parent-fix-round1 integration ("skip: a linked child who does not own...", "makeup: the URL student must own...", "malformed studentId ... 422").
4. DONE. Parent list filters `stv.is_published = true` (src/lib/domain/student-videos.ts:261), returns ParentStudentVideoRow without uploadedBy, uses idSchema (src/app/api/parent/students/[id]/videos/route.ts). Admin/coach `listStudentVideos` unchanged. Test: parent-fix-round1 integration ("videos: the parent response has no uploadedBy...").
5. DONE. Upcoming sessions are one row per child and session via CTE (src/lib/domain/parent-portal.ts:149-166), LIMIT 10 counts sessions. Tests: parent-fix-round1 integration ("dashboard: upcoming sessions are distinct..."), plus existing parent-qa-pass2 integration.

Group 2
6. DONE for children (parent-portal.ts:283), packages with entitlements (:564, ORDER BY purchased_at DESC kept), reports (:681), videos (student-videos.ts:263, newest first). Test: parent-fix-round1 integration ("videos: at most 100...", "packages: the parent list is bounded...").
7. DONE. Skip, move and makeup routes call handleApiRequest first; idSchema, Idempotency-Key and parseBody run inside the callback (src/app/api/parent/children/[studentId]/entitlements/[entitlementId]/{skip,move,makeup}/route.ts). Tests: parent-fix-round1 integration ("write routes: no session gives 401...", "with a session but no Idempotency-Key ... 422").
8. DONE. Videos route returns 404 for a student not linked to the parent, with the same message as an unknown id (student-videos.ts, listPublishedStudentVideosForParent guardian check). Tests: parent-fix-round1 integration ("a student the parent is not linked to and an unknown student get the same 404"); existing student-videos.test.ts and parent-portal.test.ts assertions changed 403 to 404 (see Tests section).

Group 3
9. DONE. `isEmptyListResponse` in src/components/parent/FetchStateView.tsx:10 handles null, [] and objects whose list fields are all empty. Tests: tests/component/parent-fix-round1-states.test.ts (render), tests/unit/parent-fix-round1.test.ts ("empty state check").
10. DONE. One mapping in src/lib/parent-ui/messages.ts (parentErrorMessage :34, parentErrorFromResponse :56). Used in ParentPortal.tsx:93, :121, useContextFetch.ts, ChildPlans.tsx:47, SkipActionDialog, MoveActionDialog, MakeupActionDialog, AuthShell.tsx. Covers 401, 403 (CSRF and generic), 404, 422, 429, 5xx, network, and every listed detail code; unknown codes give "Terjadi kesalahan. Silakan coba lagi.". Tests: tests/unit/parent-fix-round1.test.ts ("one mapping from API failures...", 8 tests).
11. DONE. Lock 403 carries detail `history_locked` at src/lib/domain/entitlements.ts:1125 (move) and :1284 (skip). messages.ts maps it to the lock copy using HISTORY_LOCK_DAYS (attendance-policy.ts:8). Makeup: no history lock exists on the makeup path in code (skipped entitlements have no assigned occurrence), so no makeup detail was added. Tests: parent-fix-round1 integration ("move/skip: a session in the locked history returns 403 with detail history_locked"); unit ("history lock says so").
12. PARTLY DONE. Labels via format.ts: attendanceLabel :87, entitlementStatusLabel :103, moveTypeLabel :57, packageStatusLabel :148, UNKNOWN_LABEL :8 ("Tidak diketahui"). "Terlambat" uses the secondary variant (format.ts attendance map). Video category: NOT mapped. The DB has no enum, so free text is shown as entered (ChildVideos.tsx). Owner decision needed. Tests: unit ("label helpers never show a raw value").
13. DONE. ChildPlans.tsx has a keyed result state; the synchronous setState in the effect is gone (no set-state-in-effect error in parent files). Unused imports removed from ChildPlans.tsx and ParentPortal.tsx. Remaining parent-area warnings are non-null assertions (ChildSchedule.tsx:188) and tests; not changed.
14. DONE. formatSessionWhen (format.ts:165) gives "Rabu, 16 Juni 2027 pukul 15.00 WIB"; shown before confirm in SkipActionDialog, MoveActionDialog, MakeupActionDialog. After success the dialog stays open with role="status" text and a "Tutup" button. Remaining allowance shown only from fields the API already sends (skipAllowanceRemaining, moveCountRemaining). Tests: parent-fix-round1 unit (formatSessionWhen); dialog literals kept for existing tests/component/parent-skip-action-language.test.ts.
15. DONE. role="alert" on dialog errors (SkipActionDialog.tsx:199, MoveActionDialog.tsx:272/348, MakeupActionDialog.tsx:263/345) and login/password errors (AuthShell.tsx:404, :469). RadioGroups have aria-labelledby (MoveActionDialog.tsx:291, MakeupActionDialog.tsx:282). Child name is a button (ParentPortal.tsx:329). DashboardLayout.tsx: aria-labels only at lines 40, 88, 138, 146, 160 (Navigasi, Tutup navigasi, Buka navigasi).
16. PARTLY DONE. Reason lines in src/lib/parent-ui/schedule-actions.ts (noActionReason :27), rendered in ChildSchedule.tsx. Covered: session started or finished; not yet scheduled; other states. NOT DONE: "skip for this package already used". The schedule row does not carry skipUsed, and the task forbids inventing a field. Waiting-for-makeup rows show the makeup button, so no reason line. Tests: unit ("schedule row actions and the reason...").
17. DONE. DialogContent classes "sm:max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto" (SkipActionDialog.tsx:160, Move :236, Makeup :223). Skip dialog onOpenAutoFocus preventDefault (SkipActionDialog.tsx:161). Buttons and inputs h-11 or min-h-11 in parent area and login/password forms. Shared dialog close X in src/components/ui/dialog.tsx not resized (shared component, not in scope).

Group 4 (items 18-19 are in the Group 4 block of the task)
18. DONE. Purchase date ChildPackages.tsx:67 and publication date ChildReports.tsx:58 use formatDateTime (Asia/Jakarta). formatDate kept for date-only values. Test: unit ("timestamps are formatted in Jakarta").
19. DONE. break-words on report text (ChildReports.tsx:65) and plan text (ChildPlans.tsx:121).

Group 5
20. DONE. AuthShell.tsx: session end and logout set sessionNotice and show the login form (no router.replace to /domain). Notices: "Sesi Anda sudah berakhir. Silakan masuk kembali." (AuthShell.tsx:23) and "Anda sudah keluar." (:24), shown with role="status" (:371). SHARED: AuthShell serves admin and coach too, so they get the same behaviour. Stated here as required.
21. DONE. AuthShell.tsx:367 "Masukkan email dan kata sandi Anda."; :432 "Buat kata sandi baru". No contact sentence (grep finds none). tests/component/public-language-consistency.test.ts lines 150 and 159 updated to the new copy.

## Rules shown to parents and where each comes from (file:line)

- Session time: WIB display from UTC instants, src/lib/parent-ui/format.ts:29 and :165, Asia/Jakarta.
- Skip, move, makeup eligibility (status active, assigned, future): src/lib/parent-ui/schedule-actions.ts:18-24, matches src/lib/domain/entitlements.ts (move :1131 past_occurrence, :1142 class_mismatch; makeup :315, :319).
- History lock length: 7 days, src/lib/domain/attendance-policy.ts:8 (HISTORY_LOCK_DAYS), boundary :31.
- Makeup must be future and same class: src/lib/domain/entitlements.ts:313-320.
- Dashboard upcoming limit 10: src/lib/domain/parent-portal.ts:166.
- List limits 100: parent-portal.ts:283, :564, :681; student-videos.ts:263.
- Videos published only: src/lib/domain/student-videos.ts:261.
- Login copy: src/components/auth/AuthShell.tsx:23-24, :367, :432.

## Files changed

Modified (tracked):
- src/lib/domain/parent-portal.ts
- src/lib/domain/entitlements.ts
- src/lib/domain/attendance-policy.ts (export HISTORY_LOCK_DAYS)
- src/lib/domain/student-videos.ts (listPublishedStudentVideosForParent; listStudentVideos untouched)
- src/app/api/parent/children/[studentId]/entitlements/[entitlementId]/skip/route.ts
- src/app/api/parent/children/[studentId]/entitlements/[entitlementId]/move/route.ts
- src/app/api/parent/children/[studentId]/entitlements/[entitlementId]/makeup/route.ts
- src/app/api/parent/students/[id]/videos/route.ts
- src/lib/parent-ui/format.ts
- src/lib/parent-ui/useContextFetch.ts
- src/components/parent/ChildPackages.tsx, ChildPlans.tsx, ChildReports.tsx, ChildSchedule.tsx, ChildVideos.tsx, FetchStateView.tsx, MakeupActionDialog.tsx, MoveActionDialog.tsx, ParentPortal.tsx, SkipActionDialog.tsx
- src/components/auth/AuthShell.tsx (shared; login, password and logout parts only)
- src/components/dashboard/DashboardLayout.tsx (aria-labels only)
- tests/component/public-language-consistency.test.ts
- tests/integration/api/parent-portal.test.ts
- tests/integration/api/parent-portal-ui.test.ts
- tests/integration/api/student-videos.test.ts

Added:
- src/lib/parent-ui/messages.ts
- src/lib/parent-ui/schedule-actions.ts
- tests/unit/parent-fix-round1.test.ts
- tests/component/parent-fix-round1-states.test.ts
- tests/integration/api/parent-fix-round1.test.ts
- docs/tasks/02-parent-pages/fix-report.md

Not changed on purpose: src/lib/domain/entitlements.ts admin callers, src/components/ui/dialog.tsx, button.tsx, input.tsx, ChildAttendance.tsx, tests/unit/parent-qa-pass2-time.test.ts, tests/integration/api/parent-qa-pass2.test.ts, tests/component/parent-qa-pass2-states.test.ts, tests/integration/api/parent-qa-pass2.test.ts.

## Tests added or changed (and every existing assertion that changed, with the reason)

Added (46 tests):
- tests/integration/api/parent-fix-round1.test.ts: 17 tests (times, dashboard distinct, makeup past/class/control, URL student, history_locked, auth before validation, videos published/404/422/100 limit, packages limit).
- tests/unit/parent-fix-round1.test.ts: 24 tests (times, labels, error mapping, empty-state check, schedule row rules, Jakarta timestamp).
- tests/component/parent-fix-round1-states.test.ts: 5 render tests (empty messages, loading, error with 44px retry, non-empty list).

Changed existing assertions:
1. tests/integration/api/parent-portal.test.ts:453 (in "Parent video access"): `toBe(403)` changed to `toBe(404)`. Reason: item 8, unlinked student videos return 404 like an unknown id.
2. tests/integration/api/student-videos.test.ts:146: `toBe(403)` changed to `toBe(404)`, and the test title "(403)" renamed to "(404, fix round 1 item 8)". Reason: item 8. Same cause as 1.
3. tests/integration/api/student-videos.test.ts:121: the admin fixture POST body gained `isPublished: true`. Reason: item 4, the parent list is published-only, and admin create defaults to false (student-videos.ts:178). The assertions (length 1, title "For Parent") are unchanged.
4. tests/integration/api/parent-portal-ui.test.ts (~268): admin video fixture gained `isPublished: true` for the same reason as 3. Assertions unchanged.
5. tests/component/public-language-consistency.test.ts:150 and :159: the expected copy changed to "Masukkan email dan kata sandi Anda." and "Buat kata sandi baru". Reason: item 21, the wording changed on purpose. Comment lines removed so the known failures stay at :168 and :184.

No assertion was deleted or weakened otherwise. The known failing tests were not edited.

## Commands run and results (quote the summary lines)

All test commands run with `DATABASE_URL= TEST_DATABASE_URL=`. No output mentioned supabase.com.

- `bunx tsc --noEmit`: exit 0, no output. Run twice (second after import cleanup). tsconfig.tsbuildinfo restored with git checkout.
- `bunx eslint` on touched parent, shared and test files (first run): "✖ 7 problems (0 errors, 7 warnings)". Final run on the last-changed files: "✖ 18 problems (0 errors, 18 warnings)".
- `bun run lint`: "✖ 605 problems (20 errors, 585 warnings)". All 20 errors are outside the parent area: src/components/admin/AdminShell.tsx (11), PackagesManagement.tsx (2), PaymentsManagement.tsx (1), RegistrationsManagement.tsx (1), ReportsManagement.tsx (1), src/components/coach/CoachPortal.tsx (2), src/components/ui/carousel.tsx (1), src/hooks/use-mobile.ts (1). All are react-hooks/set-state-in-effect in files I did not touch. Zero errors in src/components/parent/, src/lib/parent-ui/, src/app/api/parent/.
- `NODE_ENV=production bun run build`: exit 0, "✓ Compiled successfully in 15.4s". next-env.d.ts restored (no change in git status).
- `bun test tests/unit` (DB vars cleared): "146 pass, 1 fail, Ran 147 tests across 12 files". The one failure: PAR-QA-01 in tests/unit/parent-qa-pass2-time.test.ts. See below.
- `bun test tests/component`: "125 pass, 4 fail, Ran 129 tests across 21 files". The 4 failures are the known ones: admin-student-class-language.test.ts:54, dashboard-overview-language.test.ts:22, public-language-consistency.test.ts:168 and :184.
- `bun test tests/component/parent-qa-pass2-states.test.ts tests/component/parent-fix-round1-states.test.ts`: "7 pass, 0 fail".
- Integration, one file per run:
  - parent-portal.test.ts: 30 pass, 0 fail
  - parent-portal-ui.test.ts: 13 pass, 0 fail
  - parent-schedule-api.test.ts: 18 pass, 0 fail
  - parent-skip-action.test.ts: 8 pass, 0 fail
  - parent-move-action.test.ts: 15 pass, 0 fail
  - parent-makeup-action.test.ts: 12 pass, 0 fail
  - parent-entitlements.test.ts: 26 pass, 0 fail
  - parent-qa-pass2.test.ts: 6 pass, 0 fail
  - parent-fix-round1.test.ts: 17 pass, 0 fail
  - entitlements.test.ts (admin/coach): 15 pass, 0 fail
  - student-videos.test.ts (admin/coach): 12 pass, 0 fail (after the fixture and 404 changes above; before them 2 failed)

Migration: none added, so no migration run (db:migrate not run, as instructed).

## Things QA should look at closely

- CONFLICT, needs owner decision: `bun test tests/unit` is not at 0 fail. tests/unit/parent-qa-pass2-time.test.ts PAR-QA-01 asserts `formatDateTime("2027-06-16T15:00:00Z")` gives "15.00". That input is the old wall-clock-with-Z value, which item 1 removes; the fixed server returns "2027-06-16T08:00:00Z" and the UI shows 15.00 WIB. Changing that assertion was not allowed (QA test, no weakening). Either the QA test input should become "2027-06-16T08:00:00Z", or the owner accepts the failure.
- AuthShell is shared: the session-ended and logged-out notices and the no-redirect-to-/domain behaviour apply to admin and coach too (item 20 allows it, stated here).
- Video category is free text (no DB enum); shown as entered. Not mapped to labels.
- Skip "already used" reason for schedule rows is not implemented (no field in the row). Item 16 partly done.
- Makeup has no history_locked path in code; the detail exists only on move and skip.
- The dialog close X in src/components/ui/dialog.tsx is not resized (shared component).
- Dialog remaining-allowance lines show only when the API sends skipAllowanceRemaining or moveCountRemaining. Check these fields are present in the live responses.
- No browser check was run (dev server not started per instructions). Layout, the 44 px sizing and the dialog scroll are verified by code only.
- tests/integration/pg/pg-parent-entitlements-concurrency.test.ts was not run (not in the task's file list).
- The parent-skip-action language test checks source strings; the new SkipActionDialog keeps those strings, so it passes, but it is a weak test (existing, not changed).
- Remaining parent-area lint warnings: non-null assertions (ChildSchedule.tsx:188, entitlements.ts:1088, 1119-1120) and unused EntitlementRow (entitlements.ts:44). Warnings only; not in scope to change.
