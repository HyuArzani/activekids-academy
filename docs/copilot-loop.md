# Copilot: content fill and the QA / fix loop

Three prompts for GitHub Copilot's agent mode. Each one is a separate Copilot
session; they share state only through files in the repository.

| Prompt file | Role | Writes to |
|---|---|---|
| `.github/prompts/landing-content.prompt.md` | Content writer | `src/config/public-site.ts`, `docs/content/cms-entry.md` |
| `.github/prompts/qa-local.prompt.md` | QA | `docs/qa/findings.md` only |
| `.github/prompts/fix-qa.prompt.md` | Fullstack fixer | Code, tests, and the Status and Fix notes lines in the ledger |

`.github/copilot-instructions.md` is loaded by Copilot automatically and
carries the project conventions.

In VS Code, type `/qa-local`, `/fix-qa`, or `/landing-content` in Copilot
Chat with agent mode selected. If your version does not list them, open the
prompt file and paste its body into a new agent chat; the prompts are plain
text and work in the Copilot CLI the same way. (Older VS Code versions expect
`mode: agent` instead of `agent: agent` in the first lines of each file.)

## One-time setup

1. **Dedicated Supabase project for QA.** See "Database safety" below.
2. `.env` has that project's session pooler URL in `DATABASE_URL`; migrations
   and seed applied; admin provisioned (README steps 4 to 6).
3. Add the test accounts to `.env` (ignored by git), on lines starting with
   `QA_`. The QA agent reads only those lines:
   ```dotenv
   QA_ADMIN_EMAIL=
   QA_ADMIN_PASSWORD=
   QA_COACH_EMAIL=
   QA_COACH_PASSWORD=
   QA_PARENT_EMAIL=
   QA_PARENT_PASSWORD=
   ```
   To create all three accounts and write these lines automatically, run
   `bun run --bun scripts/provision-qa-accounts.ts` (re-running rotates the
   passwords). With `bun run dev` running, `bun run --bun
   scripts/qa-preflight.ts` confirms the three logins work; the QA prompt
   runs it at the start of every pass. Only the admin pair is required. Coach and parent can be left out; the QA
   agent will create `QA-` accounts through the product. The app ignores
   these variables. This is fine while everything is local; before the
   database holds real data, move them out of `.env` and use an admin
   account made only for QA.
4. Optional but strongly recommended: give Copilot a browser by adding the
   Playwright MCP server in VS Code. Without a browser the QA agent can only
   test at HTTP level and will mark all visual checks "NOT COVERED".

## Database safety

QA creates real rows: registrations, students, payments, attendance. There is
no cleanup script.

- Point `.env` at a Supabase project used **only** for development and QA.
  Never run this loop against the project that will hold real families' data.
- Everything QA creates is prefixed `QA-` (names) or `qa+...@example.com`
  (emails), so it can be found later.
- To start clean, create a fresh Supabase project (the free plan allows two)
  and rerun migrate, seed, and provision-admin.
- **Tests must not touch Supabase.** `bun test` uses PgLite only when
  `DATABASE_URL` is empty, and Bun loads `.env` automatically. The fixer
  prompt clears the variable before running tests:
  `$env:DATABASE_URL = ''; $env:TEST_DATABASE_URL = ''; bun test`.
  I have not run this to confirm the override works on your machine. The
  first time, watch the output; if it mentions a `supabase.com` host, stop it.

## Content fill (run once, before QA)

1. Fill in `docs/content/landing-content-brief.md` and put photos in
   `public/images/`.
2. Run `/landing-content`.
3. Review the diff of `src/config/public-site.ts`.
4. Open Admin, Website, paste from `docs/content/cms-entry.md`, publish.

The content agent is told never to invent names, prices, addresses, or
testimonials. Whatever the brief leaves blank comes back as a "Missing from
brief" list.

## The loop

```
        +--------------------+
        |  /qa-local         |  new Copilot session
        |  tests the site    |
        |  writes findings   |
        +---------+----------+
                  |
        docs/qa/findings.md
        OPEN / REOPENED items?
           |             |
          yes            no --> done: review, commit
           |
        +--v-----------------+
        |  /fix-qa           |  new Copilot session
        |  fixes, adds tests |
        |  marks FIXED       |
        +---------+----------+
                  |
        you: review the diff, commit
                  |
                  +--> back to /qa-local (re-tests FIXED, then full pass)
```

Run it by hand:

1. New agent chat, `/qa-local`. Confirm when it asks whether the database is
   the QA project. Wait for the summary.
2. Read `docs/qa/findings.md`. Delete or downgrade anything you disagree with
   before spending a fix round on it.
3. New agent chat, `/fix-qa`. To limit the round, add for example
   "only blocker and high" or "only QA-003, QA-007".
4. Review the diff and commit on a branch. If the fixer added a migration,
   run `bun run db:migrate` yourself.
5. New agent chat, `/qa-local` again.
6. Repeat from step 2.

Always start a **new** chat for each step. A QA session that has watched the
fixer work tends to agree with it.

### Status values

| Status | Set by | Meaning |
|---|---|---|
| `OPEN` | QA | New defect |
| `FIXED` | Fixer | Changed, waiting for re-test |
| `VERIFIED` | QA | Re-tested and working |
| `REOPENED` | QA | Re-tested and still broken; `Rounds` goes up by one |
| `NEEDS OWNER` | Fixer | Needs your content or decision |
| `CANNOT REPRODUCE` | Fixer | Could not reproduce or find a cause |

### When to stop

- No `OPEN` or `REOPENED` findings of severity blocker, high, or medium.
- Or three full rounds have run. After that the remaining items are usually
  missing features or decisions, not bugs.
- A finding with `Rounds` of 2 is skipped by the fixer and handed to you.

### What the loop will not fix

Missing V1 features are not defects. The QA agent will report, for example,
that there is no payment proof upload; the fixer is told to mark those
`NEEDS OWNER` and point to `docs/v1-gap-checklist.md`. Build those as planned
tasks, not through this loop.

## Relation to the Claude agents

`.claude/agents/` and `docs/team-workflow.md` describe the same roles for
Claude Code. They are unused if you run everything through Copilot and can be
deleted, or kept for the larger V1 build tasks.
