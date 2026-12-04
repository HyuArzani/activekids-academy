# Pass 1 QA task, round 2: re-test the public pages fix round

Read `docs/tasks/README.md` first. Then read, in this order:

1. `docs/tasks/01-public-pages/fix-task.md` (the 30 items that were ordered)
2. `docs/tasks/01-public-pages/fix-report.md` (what the engineer says was done)
3. `docs/qa/public-pages.md` (your round 1 report)
4. `git diff` and `git status` (the actual change; nothing is committed yet)

The engineer reports 30 of 30 done. Your job is to find out whether that is
true. Trust the diff and the running server, not the report.

## Setup

Same as round 1 (`qa-task.md`, section Setup): dev server on port 3001,
preflight must print `QA_PREFLIGHT_OK`, HTTP and code review only, stop the
server at the end.

## A. Re-test every round 1 defect

For each of `PUB-QA-01` to `PUB-QA-19`, repeat the original steps and give
one of: `VERIFIED` (fixed, with evidence), `STILL OPEN` (with what you saw),
`DEFERRED` (listed under "Not in this round" in the fix task), or
`NOT COVERED` (needs a browser).

## B. Verify each fix-task item 1 to 30

One line each: pass, fail, or not covered, with the command and result or
the `file:line`. Specifically:

- **Items 1 to 6**: over HTTP against the running server. Landing, register,
  and application with a missing, malformed, and unknown `academyId` or
  reference. Phones: `081234567890`, `6281234567890`, `+6281234567890`,
  `0812-3456-7890` accepted; `abc-not-phone`, `12345`, `0712345678`,
  `08123` rejected with 422. A 40 KB body gives 413. `text/plain` gives 415.
  Every message is Indonesian. Error `code` values did not change.
- **Item 7**: read the form code and say exactly when the idempotency key
  changes.
- **Items 11 to 14**: the URL really changes (`?view=register`,
  `?view=status`, `?ref=`), `GET /?view=status&ref=<id>` returns 200, and
  the code uses router navigation, not only state. Check what is stored in
  `sessionStorage` and that it is cleared after success. No personal data
  may be written to `localStorage`.
- **Items 15 to 19**: fetch `/`, `/domain`, `/coaches` and search the HTML
  and the components for "menyusul", "akan diperbarui", "segera hadir",
  "pratinjau", "0 pelatih", "Coach 0", "Futsal Academy", "1-2 hari kerja",
  "Match Preparation", "Pelatih Berpengalaman". None may reach a visitor.
- **Items 20 to 24**: `/this-path-does-not-exist` returns status 404 with
  Indonesian text. `/icon.svg` returns 200. No `chatglm` anywhere in `src/`.
  `<html lang="id">` in the response.
- **Items 25 to 26**: quote the CSP from the dev server. Then check the
  production values through the unit test or by calling the builder with
  `isProduction: true`: no `'unsafe-eval'`, HSTS present. In dev: HSTS
  absent. Are any headers set twice?
- **Items 27 to 30**: nothing imports the deleted file; `bunx tsc --noEmit`
  is clean; lint errors are only in files this round did not touch.

## C. Regression checks (the part the engineer cannot grade themselves)

1. **Changed tests.** The round edited eight existing test files. For each
   one, read `git diff <file>` and say whether an assertion was updated for
   an intended change or was weakened or removed to make a failure go away.
   List every removed or loosened assertion.
2. **New tests.** Do the new tests assert real behaviour, or only that a
   string exists in a source file? Name any that would still pass if the
   feature were broken.
3. **Registration still works end to end**: one valid `QA-` submission,
   replay with the same key, status lookup by reference. Compare with round
   1 results.
4. **Phone normalisation**: is the phone stored in one canonical form? Does
   the stricter rule reject any format that the admin-side student or
   guardian forms still accept (which would let data diverge)?
5. **Scope**: did the round change any file outside the scope limits in the
   fix task? `src/lib/domain/registration.ts` was changed; say whether the
   change is limited to public input handling.
6. Run the same test commands as round 1 with the database variables
   cleared, and quote the summary lines.

## Output

Append to `docs/qa/public-pages.md` (do not rewrite round 1):

```
# Round 2: PASS | FAIL
## Commands run and results
## A. Round 1 defects (table: id, status, evidence)
## B. Fix-task items 1-30 (table: item, result, evidence)
## C. Regression checks
## New defects (PUB-QA-20 onward, same format as round 1)
## Test data created
## Not covered and why
```

The verdict is PASS only if no blocker or high defect is open, no test was
weakened, and every medium item is `VERIFIED`, `DEFERRED`, or
`NOT COVERED` for lack of a browser. You may add tests under `tests/`. Do
not edit `src/`, `migrations/`, or `scripts/`.
