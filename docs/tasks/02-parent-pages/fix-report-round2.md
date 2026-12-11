# Fix report: parent pages, round 2

Written by the observer. The engineer was interrupted before writing this
file; the items below are from its hand-back, and the commands were run by
the observer afterwards. Nothing committed, pushed or deployed. No
migration, no new dependency.

## Items (1-6): done | not done (why) | changed approach (why)

1. Done. A parent skip or move of a session that has started is refused
   with 409 `past_occurrence`. Parent skip: `parentSkipEntitlement` in
   `src/lib/domain/entitlements.ts`, after the history-lock block. Parent
   move: `moveEntitlement`, check on the session being left, after its
   history-lock block. **Check order kept: `history_locked` first, then
   `past_occurrence`**, so a session older than the lock period still
   answers `history_locked`, which the round 1 tests require. A no-op move
   (destination equals the current session) returns before these checks, as
   before, and changes nothing. Admin `skipEntitlement` and `assignMakeup`
   are unchanged; `moveEntitlement` is parent-only already.
2. Done. `src/lib/domain/parent-portal.ts`, `queryScheduleRows`: rows in
   `skipped` or `awaiting_makeup` status are always returned; the other
   rows are limited to 100 (`SCHEDULE_DATED_ROW_LIMIT`); rows that need
   action come first. `ChildSchedule.tsx` copy changed from "Menampilkan 30
   sesi terbaru." to "Menampilkan hingga 100 sesi terbaru, ditambah sesi
   yang menunggu makeup."
3. Done. Each schedule row has a `skipAvailable` boolean, computed from the
   package's skip allowance and the skips already used.
   `src/lib/parent-ui/schedule-actions.ts`: `canSkip`,
   `skipUnavailableReason` ("Lewati sesi untuk paket ini sudah terpakai.").
   `ChildSchedule.tsx` hides "Lewati" and shows the reason; "Pindahkan"
   stays. The field is optional on the UI type; a missing value is treated
   as available.
4. Done. `parent-portal.ts`, `loadEntitlementPackageForStudent`: an unknown
   entitlement and another family's entitlement give the same 404
   "Entitlement not found." The shared loader is unchanged.
5. Done. The three dialogs use `PARENT_NETWORK_ERROR` from `messages.ts`.
   The dialog copy loses the trailing "Coba lagi?"; the retry button
   remains.
6. Done. `tests/integration/api/parent-fix-round1.test.ts`: the packages
   test now creates 105 rows and asserts 100; a new reports test creates
   101 and asserts 100.

Also changed: the `past_occurrence` message in `messages.ts` is now "Sesi
sudah dimulai atau selesai, jadwal tidak bisa diubah.", used for skip, move
and makeup destinations.

## Files changed (in addition to round 1)

`src/lib/domain/entitlements.ts`, `src/lib/domain/parent-portal.ts`,
`src/lib/parent-ui/schedule-actions.ts`, `src/lib/parent-ui/messages.ts`,
`src/components/parent/ChildSchedule.tsx`, `SkipActionDialog.tsx`,
`MoveActionDialog.tsx`, `MakeupActionDialog.tsx`, and the tests below.

## Tests added or changed

Added:
- `tests/integration/api/parent-fix-round2.test.ts` (9): started skip
  refused; started move refused; nothing changed afterwards; old session
  gives `history_locked`; future skip and move still work; admin skip of a
  started session unchanged; `skipAvailable` true and false; 105 dated plus
  2 skipped rows return 102 with action rows first; identical 404 body on
  eligible-occurrences.
- `tests/unit/parent-fix-round2.test.ts` (7): skip availability rule,
  reason line, `past_occurrence` copy, network constant.

Changed:
- `tests/integration/api/parent-qa-round2.test.ts` (QA's file): added the
  missing `CSRF_HEADER` import (the test threw a ReferenceError) and one
  fixture line raising a session's capacity to 40 so the fixture rows fit.
  No assertion changed.
- `tests/component/parent-skip-action-language.test.ts`: the first
  assertion checked the literal "…Coba lagi?" in the dialog source; it now
  asserts the exact text of `PARENT_NETWORK_ERROR` and that the dialog uses
  the constant (item 5 removed the literal).
- `tests/integration/api/parent-fix-round1.test.ts`: the weak packages test
  was replaced (item 6).

## Commands run and results

Run by the observer, database variables cleared, no `supabase.com` in any
output.

- `bunx tsc --noEmit`: exit 0.
- `NODE_ENV=production bun run build`: exit 0, `✓ Compiled successfully in 9.2s`.
- Integration, one file per run: parent-portal 30 pass, 0 fail;
  parent-portal-ui 13/0; parent-qa-pass2 6/0; parent-schedule-api 18/0;
  parent-skip-action 8/0; parent-qa-round2 7/0; parent-fix-round1 18/0;
  parent-fix-round2 9/0; entitlements 15/0; student-videos 12/0.

Reported by the engineer (not re-run by the observer):

- `bunx eslint` on the 14 touched files: `✖ 44 problems (0 errors, 44 warnings)`.
- `bun test tests/unit`: `154 pass`, `0 fail`, 13 files.
- `bun test tests/component`: `125 pass`, `4 fail` (the known four).
- parent-entitlements 26/0; parent-makeup-action 12/0; parent-move-action 15/0.

## Things QA should look at closely

1. Item 1: can any parent request still change a started session (skip,
   move, makeup, a no-op move, an idempotent replay)?
2. The check order: a session older than the lock period answers
   `history_locked`, a started one within the period answers
   `past_occurrence`.
3. Item 2: the order of schedule rows and whether `ChildSchedule.tsx`
   depends on it.
4. Item 3: is `skipAvailable` the same rule the skip itself enforces?
5. The admin test asserts today's admin behaviour (an admin can skip a
   started session). That is unchanged, and is for the owner to decide.
