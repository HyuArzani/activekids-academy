# Pass 2 fix task, round 2: parent pages

Read `docs/tasks/README.md` first. Source for every item: the "Round 2"
section of `docs/qa/parent-pages.md` (ids `PAR-QA-15` to `PAR-QA-19`).

QA round 2 failed on two findings (PAR-QA-15, PAR-QA-16). QA left
`tests/integration/api/parent-qa-round2.test.ts` with two tests that fail
today. They must pass when you finish; do not change their assertions.

## Scope limits

Same as round 1 (`fix-task.md`, "Scope limits"): the parent area and
`tests/` only. Admin and coach behaviour must not change. No migration, no
new dependency. Do not commit, push or deploy.

## Items

### 1. A parent cannot skip or move a session that has started (PAR-QA-15, high)

The UI already treats a started session as unchangeable: `canSkipOrMove`
(`src/lib/parent-ui/schedule-actions.ts:18-20`) hides the buttons and
`noActionReason` says "Sesi sudah dimulai atau selesai, jadwal tidak bisa
diubah." The server does not enforce it: `parentSkipEntitlement`
(`src/lib/domain/entitlements.ts:1262-1290`) checks only the 7-day lock, so
a direct request can skip a session the child attended and then book a
makeup, getting two sessions from one entitlement. The parent move path has
the same gap on the **source** session: it checks that the destination is
in the future (`:1099-1101`) but only the 7-day lock on the session being
left (`:1095-1097`).

- Parent skip: refuse with 409 `past_occurrence` when the currently
  assigned session has started (`start_at <= now`).
- Parent move: refuse with 409 `past_occurrence` when the session being
  left has started.
- Order of checks: the started check comes first, so a session older than
  the lock period also answers `past_occurrence`. If an existing test
  expects `history_locked` for a parent skip or move of an old session,
  keep `history_locked` for that case instead (old session: locked; started
  but within the lock period: `past_occurrence`) and say which order you
  kept. Either way, no started session can be skipped or moved by a parent.
- Parent paths only. Admin skip, move and correction flows are unchanged.
- The message mapping in `src/lib/parent-ui/messages.ts` already has
  `past_occurrence`; check its wording fits a skip as well as a move
  ("Sesi sudah dimulai atau selesai, jadwal tidak bisa diubah.").

Tests (integration, against the test database): a started session with
attendance cannot be skipped; a started session cannot be moved; nothing
changed afterwards (status, assignment, skip allowance, move count); a
future session can still be skipped and moved; the admin path still
behaves as before.

This rule is taken from what the parent UI already offers. It is recorded
for the owner to confirm in the pass summary.

### 2. Skipped sessions never drop off the schedule (PAR-QA-16, medium)

`src/lib/domain/parent-portal.ts:408-410` orders
`occurrence_date DESC NULLS LAST` with `LIMIT 30`, so rows without a
session (skipped, awaiting makeup) are the first to be cut, and those are
the rows that need the makeup button.

- Every entitlement in `skipped` or `awaiting_makeup` status is always
  returned, whatever the limit.
- The remaining rows keep today's order and are limited to 100.
- The UI order stays sensible: the rows that need action first, then dated
  rows as today. Check `ChildSchedule.tsx` does not rely on the old order.

Tests: the QA reproduction passes; a child with more than 100 dated
entitlements plus skipped ones still gets every skipped row.

### 3. The schedule row says whether a skip is still available (round 1 item 16, part)

Today a parent whose package has used its skip still sees the skip button,
taps it, and only then gets the refusal. Add one boolean to each parent
schedule row, computed on the server from the same rule
`skipEntitlementCore` enforces (the package's skip allowance and the skips
already used; `entitlements.ts:146-234`), for example `skipAvailable`. The
UI hides the skip button when it is false and shows the reason line "Lewati
sesi untuk paket ini sudah terpakai." Move stays available on that row when
it is otherwise allowed. Do not send or show the numeric allowance.

Tests: integration for the field (allowance unused, allowance used), unit
for the reason line and button rule.

### 4. Same 404 for another family's entitlement and an unknown one (PAR-QA-12 remainder, low)

On `eligible-occurrences`, "Entitlement not found for this student."
(`parent-portal.ts:478`) and "Entitlement not found in this academy" (from
`loadEntitlementInAcademy`) differ. Return one identical 404 body for both
on the parent path. Do not change the shared loader's message for admin
callers.

### 5. One network-error message (PAR-QA-18, low)

`SkipActionDialog.tsx:142`, `MoveActionDialog.tsx:217` and
`MakeupActionDialog.tsx:203` use the constant from `messages.ts`.

### 6. Make the weak limit test real (round 2, C)

`tests/integration/api/parent-fix-round1.test.ts:414` ("packages: the
parent list is bounded") would pass with no limit. Make it create more rows
than the limit and assert the count, or replace it with one that does. Add
the same kind of test for reports. This strengthens an assertion; it is not
a weakening.

## Not in this round (do not start)

| Item | Reason |
|---|---|
| PAR-QA-17: body size limit in the shared `parseBody` | Shared by every role's routes; Pass 3 |
| PAR-QA-19: "Hubungi akademi" in the empty-children state | Owner copy; needs a contact channel |
| Video category labels (item 12) | Free text in the schema; owner decision |
| Everything in round 1's "Not in this round" table | Unchanged |

## Done when

- `bunx tsc --noEmit` passes (then `git checkout tsconfig.tsbuildinfo`).
- `bunx eslint <files you touched>` shows no errors.
- `NODE_ENV=production bun run build` succeeds (revert `next-env.d.ts` if
  the build changes it).
- With the database variables cleared: `bun test tests/unit` 0 fail;
  `bun test tests/component` exactly the 4 known failures; every
  `tests/integration/api/parent-*.test.ts` passes, one file per run,
  including `parent-qa-round2.test.ts`; `entitlements.test.ts` and
  `student-videos.test.ts` still pass.
- `docs/tasks/02-parent-pages/fix-report-round2.md` exists:

```
# Fix report: parent pages, round 2
## Items (1-6): done | not done (why) | changed approach (why)
## Files changed
## Tests added or changed (and every existing assertion that changed, with the reason)
## Commands run and results (quote the summary lines)
## Things QA should look at closely
```
