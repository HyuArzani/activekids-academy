# Pass 1 summary: landing and public pages

Status: **QA passed (round 3, 2026-12-11). Waiting for owner review.**
Nothing in the pass has been checked in a real browser.

## What happened

| Step | Result | Document |
|---|---|---|
| QA round 1 and design review | 19 QA and 15 design findings | `docs/qa/public-pages.md`, `docs/design/reviews/public-pages.md` |
| Fix round 1 (30 items) | Merged to `main` in PR #1 | `fix-task.md`, `fix-report.md` |
| QA round 2 | FAIL: item 16 partly done, one test weakened | `docs/qa/public-pages.md`, "Round 2" |
| Fix round 2 (6 items) | Done, uncommitted on `qa-loop/public-pages-round2` | `fix-task-round2.md`, `fix-report-round2.md` |
| QA round 3 | PASS | `docs/qa/public-pages.md`, "Round 3" |

## Pass criteria

| Criterion | State |
|---|---|
| No open blocker or high finding | Met |
| Medium findings fixed or listed here with a reason | Met; one medium is listed below (PUB-QA-21) |
| `bunx tsc --noEmit` passes | Met |
| No lint errors in public-area files | Met (the 21 remaining errors are in admin, coach, parent and UI files) |
| Tests for the area pass | Met: unit 123 pass; registration, CMS and public-input integration files pass. The component folder has 4 failures that need an owner answer (below) |
| Production build | Succeeds |

## Open, needs the owner

| Id | Severity | What | Decision needed |
|---|---|---|---|
| PUB-QA-21 | medium | Landing footer shows "Futsal Academy Default" from the database (FILL-09) | Rename the database row, or have the footer use the brand name from config |
| PUB-QA-23 | low | One phone number can be stored as `0812…`, `62812…` or `+62812…` | Which single stored form (`628…` suits WhatsApp links); fits V1-03 |
| PUB-QA-24 | low | Approved status says "Anda akan menerima petunjuk login sebentar lagi" | Confirm or remove the promise |
| 4 component tests | — | They expect "Dasbor", "Akademi", "Tervalidasi", and no "Authenticated", from before the "fix style" commit | Which wording is intended |
| PUB-QA-06, 07 | — | Hero copy, "ADVANCE" and other class names, real content | Owner content |

## Open, low, no decision needed (not fixed in this pass)

| Id | What |
|---|---|
| PUB-QA-29 | Browser Back to the success URL shows the old reference again |
| PUB-QA-30 | Logo and the register "Kembali" button drop `?academyId=` |
| PUB-QA-31 | A malformed `?academyId=` is not replaced by the default; the page shows the load-failed state |
| PUB-QA-32 | One new unit test would pass with the feature broken (`registration-return.test.ts:22-26`) |
| PUB-QA-33 | Coaches nav rule counts config profiles that the coaches page does not render (no effect while the list is empty) |

## Deferred to planned work

| Id | What | Where |
|---|---|---|
| PUB-UX-08 | Consent checkbox and Terms page | D-05, V1-08 |
| PUB-QA-10 | Server-rendered, cached landing page | V1-04 |
| PUB-QA-09, PUB-UX-13 | `next/image` | When images exist |
| PUB-UX-12 | Brand tokens | Separate design task |
| PUB-UX-03 | Hero clipping at 360 px | Needs a browser check |
| PUB-QA-14, 15 | Rate limit on status lookup; duplicate without a key | Later; V1-20 |

## Not covered

- Any real-browser behaviour: layout at 360 px, tap target sizes, focus, console CSP errors, the nav links appearing after the landing data loads, the registration draft and success screen after a refresh.
- `next start` in production mode (only the build was run).
- The whole `tests/integration` folder in one run.

## Test data left in the dev database

Eleven pending `QA-` registrations from the three QA rounds (ids in each
round's "Test data created" section). The public API cannot delete them.
