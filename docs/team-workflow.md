# Agent Team Workflow

Status: defined, **not executed**. No agent has been run and no task has been
started. This document says how the team is meant to work once you approve
the PRD and the checklist.

## 1. The team

Defined in `.claude/agents/`. Claude Code loads them at session start, so
restart the session after pulling these files.

| Agent | File | Model | Can edit | Produces |
|---|---|---|---|---|
| UI/UX designer and artist | `ui-ux-designer.md` | Haiku | `docs/design/` only | Design specs, UI reviews |
| Fullstack engineer | `fullstack-engineer.md` | Haiku | Everything except `.env*` | Code, migrations, tests, a change report |
| QA engineer | `qa-engineer.md` | Haiku | `tests/`, `docs/qa/` | Pass or fail report, extra tests |

All three use Haiku, the cheapest model, as requested.

One caution. The cheapest model is fine for design specs, QA checklists, and
contained UI work. For tasks that touch money, entitlements, authentication,
or migrations, a mistake costs more than the tokens saved. For those tasks
(flagged in the checklist) either change the engineer's `model:` line to
`sonnet` for that run, or review the diff yourself before merging. That is the
only place I would spend more.

The main Claude Code session acts as the lead: it picks the task, starts the
agents, and reports to you. It does not write feature code itself.

## 2. Life of one task

```
checklist item (V1-xx)
      |
      v
[1] DESIGN   ui-ux-designer   -> docs/design/V1-xx-<slug>.md
      |          skipped for tasks with no UI
      v
   OWNER GATE  you approve the spec (only for tasks tagged OWNER or with new screens)
      |
      v
[2] BUILD    fullstack-engineer, on branch task/V1-xx-<slug>
      |          -> code + tests + change report
      v
[3] VERIFY   qa-engineer      -> docs/qa/V1-xx.md  PASS or FAIL
      |  \
      |   FAIL -> back to [2] with the defect list, at most 2 rounds,
      |           then it comes to you
      v
[4] UI REVIEW ui-ux-designer  -> docs/design/reviews/V1-xx.md
      |          only for tasks with UI
      v
   OWNER GATE  you review the branch and merge
```

Rules:
- One task, one branch, one pull request. Agents never commit to `main`,
  never push, never deploy. You merge.
- An agent that hits a product question stops and lists it. It does not
  guess.
- QA is independent: it gets the requirement, the spec, and the diff, not the
  engineer's opinion of whether it works.
- Every handoff is a file in the repository, so the next agent (which starts
  with no memory) reads it instead of being told.

## 3. Handoff files

| File | Written by | Read by |
|---|---|---|
| `docs/PRD.md`, `docs/technical-design.md`, `docs/v1-gap-checklist.md` | Lead, approved by you | Everyone |
| `docs/design/V1-xx-<slug>.md` | Designer | Engineer, QA |
| Change report in the pull request description | Engineer | QA, you |
| `docs/qa/V1-xx.md` | QA | Engineer, you |
| `docs/design/reviews/V1-xx.md` | Designer | Engineer, you |

## 4. Order of work

The waves are in section D of the [checklist](./v1-gap-checklist.md).
Within a wave:

- Design specs can all be written in parallel; they do not touch code.
- Engineering tasks run in parallel only when they touch different files.
  V1-01 (storage) and V1-13 (CI) can run together. V1-10 and V1-11 both
  touch shared UI components and run one after the other.
- Parallel engineering tasks each use their own git worktree so they cannot
  overwrite each other.
- A task whose dependency has not been merged does not start.

## 5. How a task is started (for later)

Once approved, you say for example "run V1-01". The lead then:

1. Reads the checklist row and the linked requirements.
2. If the task has UI: starts `ui-ux-designer` with the task id and waits for
   your approval of the spec where required.
3. Starts `fullstack-engineer` with the task id, the spec path, and the
   branch name.
4. Starts `qa-engineer` with the task id and the branch.
5. On FAIL, sends the defect list back to the engineer. On PASS, starts the
   designer's review if there is UI.
6. Reports to you: what changed, the QA result, open questions, and what you
   need to look at.

To run a whole wave unattended, this sequence can be turned into a Claude
Code workflow script. That is deliberately not written yet: it should be
built after one or two tasks have gone through by hand and the handoffs are
known to work.

## 6. Keeping agent cost down

- Haiku for all three agents, with the exception described in section 1.
- Agents read the specific files named in their brief instead of exploring
  the repository. The agent files list what to read first.
- One task per agent run. Small, well-scoped briefs cost less than one large
  run that loses track.
- The design step is skipped for backend-only tasks.
- At most two fix rounds between engineer and QA before a human looks.
- Repository cleanup (V1-12) goes first: 640 KB of `worklog.md` and the
  `tool-results/` folder are noise that agents would otherwise search
  through and pay for.

## 7. What stays with you

- Approving the PRD, the checklist priorities, and the V2 order.
- The decisions in PRD section 9.
- Brand assets and consent wording.
- Creating the Supabase, Vercel, and VPS accounts and entering secrets.
  Agents never see production credentials.
- Merging pull requests and deploying.
