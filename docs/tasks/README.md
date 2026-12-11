# Work loop: page-by-page QA, design review, and fix rounds

One pass per area, in this order. The loop stops after each pass for the
owner to review before the next one starts.

| Pass | Area | Folder | Status |
|---|---|---|---|
| 1 | Landing and public pages | `01-public-pages/` | QA passed (round 3); owner review. See `01-public-pages/summary.md` |
| 2 | Parent pages | `02-parent-pages/` | QA passed (round 3); owner decisions D-06 to D-10 applied. See `02-parent-pages/summary.md` |
| 3 | Admin pages | `03-admin-pages/` | not started |
| 4 | Coach pages | `04-coach-pages/` | not started |

## Steps inside one pass

1. **Initial check, in parallel**
   - `qa-engineer` follows `qa-task.md`, writes `docs/qa/<area>.md`
   - `ui-ux-designer` follows `ux-task.md`, writes
     `docs/design/reviews/<area>.md`
2. **Observer** (main session) reads both reports, removes duplicates and
   wrong findings, and writes `fix-task.md` with a numbered, prioritised list.
3. **Fix round**: `fullstack-engineer` follows `fix-task.md`, adds tests,
   writes `fix-report.md`.
4. **QA round 2**: `qa-engineer` re-tests every item in `fix-task.md` and
   appends a "Round 2" section to `docs/qa/<area>.md`.
5. Repeat 3 and 4 at most once more if blocker or high items remain.
6. Observer writes `summary.md` and stops.

## Pass criteria

- No open blocker or high finding in the area.
- Medium findings are fixed, or listed in `summary.md` with a reason
  (usually: needs owner content or a decision).
- `bunx tsc --noEmit` passes. `bun run lint` has no errors in the files of
  the area under test (the 21 existing lint errors sit in admin, coach, and
  parent files and are cleared in those passes). Tests for the area pass.

## Rules for every agent

- The app runs locally against the Supabase **dev** database in `.env`.
  Never read `.env` except the `QA_` lines. Never run `db:seed`, `db:reset`,
  or `db:migrate`.
- Tests must not touch Supabase. In PowerShell:
  `$env:DATABASE_URL = ''; $env:TEST_DATABASE_URL = ''; bun test`
  In Bash: `DATABASE_URL= TEST_DATABASE_URL= bun test`
  If the output mentions a `supabase.com` host, stop the run.
- Test data is recognisable: names start with `QA-`, emails are
  `qa+<something>@example.com`, phones start with `0800000`.
- Do not commit, push, or deploy. The observer commits.
- A check that was not performed is "not covered", never "pass".
- Missing V1 features (see `docs/v1-gap-checklist.md`) are not defects of
  this loop. Note them once and move on.
- Never invent academy facts: names, prices, addresses, coach profiles,
  testimonials. Missing content is reported as "needs owner".
