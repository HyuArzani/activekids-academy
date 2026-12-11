# Pass 2 summary: parent pages

Status: **QA passed (round 3, 2026-12-11). Waiting for owner review.**
Nothing in the pass has been checked in a real browser. The changes are
uncommitted on branch `qa-loop/parent-pages`.

## What happened

| Step | Result | Document |
|---|---|---|
| QA round 1 | FAIL: 5 high, 7 medium, 2 low. Access control held | `docs/qa/parent-pages.md` |
| Design review | 6 high, 9 medium | `docs/design/reviews/parent-pages.md` |
| Fix round 1 (21 items) | 19 done, 2 partly | `fix-task.md`, `fix-report.md` |
| QA round 2 | FAIL: 1 new high, 1 new medium | `docs/qa/parent-pages.md`, "Round 2" |
| Fix round 2 (6 items) | Done | `fix-task-round2.md`, `fix-report-round2.md` |
| QA round 3 | PASS | `docs/qa/parent-pages.md`, "Round 3" |

## What changed for parents

- Session times are correct (they were shown 7 hours late). This also
  closes FILL-08 for the parent endpoints; the admin endpoints still have
  it (Pass 3).
- The dashboard lists each upcoming session once (FILL-07).
- A makeup can only be booked into a future session of the package's class.
- A session that has started can no longer be skipped or moved by a parent.
- Only published videos are shown; the uploader's id is no longer sent.
- Every refusal and error is in Indonesian, with the reason.
- Empty tabs explain themselves; skipped sessions are always listed.
- Dialogs show the session date and time, stay open after success, and fit
  a small screen (by code; not seen on a phone).
- After logout or session expiry the login form appears with a notice.

## Pass criteria

| Criterion | State |
|---|---|
| No open blocker or high finding | Met |
| Medium findings fixed or listed here with a reason | Met; see the tables below |
| `bunx tsc --noEmit` passes | Met |
| No lint errors in parent-area files | Met (20 remain in admin, coach and shared UI files) |
| Tests for the area pass | Met: unit 154 pass; 12 parent integration files pass; the component folder has only the 4 failures left from Pass 1 |
| Production build | Succeeds |

## Rule assumed by the observer, for the owner to confirm

**A parent cannot skip or move a session once it has started.** The parent
screen already hid those buttons; the server now refuses the request too.
Before this, a direct request could skip an attended session and then book
a makeup. If parents should be able to skip retroactively within the 7-day
window, say so and the rule will be changed. Admins can still skip a
started session.

## Open, needs the owner

| Id | What | Decision needed |
|---|---|---|
| PAR-QA-09 | Attendance notes and video notes are shown to parents | Are these notes meant for parents? |
| PAR-QA-20 | After logout, admins and coaches now see the login form with "Anda sudah keluar." instead of the public landing page | Keep for all roles, or parents only? |
| Item 12 | Video category is free text and is shown as entered | A fixed list of categories with Indonesian labels? |
| PAR-QA-19 | "Hubungi akademi untuk mendaftarkan anak Anda…" when a parent has no children, but no contact channel is configured | Contact channel, or different wording |
| PAR-QA-25 | The network error in dialogs no longer ends with "Coba lagi?" | Confirm the wording |
| PAR-UX "Needs owner" | Package end date for parents; whether parents see skip and move limits as numbers; whether skip, move and makeup can be undone; the brand name in the portal ("Futsal Academy" in the dashboard layout) | See `docs/design/reviews/parent-pages.md` |

## Open, low, no decision needed (not fixed in this pass)

| Id | What |
|---|---|
| PAR-QA-13 | The admin HTML shell (no data) is served to a parent; the redirect is client-side |
| PAR-QA-17 | No request body size limit in the shared `parseBody` (all roles) |
| PAR-QA-21 | The query for schedule rows that need action has no limit |
| PAR-QA-22 | Skipped rows show "—" for date and class and now come first |
| PAR-QA-23 | No length limit on the `Idempotency-Key` header |
| PAR-QA-24 | A no-op move writes an idempotency and an audit row without the started check (nothing changes) |
| Test gaps | No render test for the schedule buttons; unit tests cover helpers, not their wiring |

## Deferred to planned work

| Id | What | Where |
|---|---|---|
| PAR-UX-07 | Tab strip on small screens | Needs a browser check first |
| PAR-UX-08 | Per-child summary cards on the dashboard | Design task |
| PAR-UX-14 | Brand name and tokens in the portal | Owner decision; PUB-UX-12 |
| PAR-UX-15 | Click-to-load video embeds | Later |
| PAR-UX-13 | "Lupa kata sandi" help line | Needs a contact channel; V1-09 |
| FILL-08 on admin endpoints | Jakarta time labelled `Z` | Pass 3 |

## Not covered

- Any real-browser behaviour: layout at 360 px, dialogs, tap sizes, focus,
  screen-reader announcements, the login notice, the video player.
- A successful makeup on the dev server (no skipped entitlement exists);
  covered by integration tests.
- The concurrency tests that need a real Postgres test database.

## Changes in the dev database

One move on the QA child's schedule (the 2026-12-08 session moved to
2026-12-12; 1 of 2 moves used). Everything else was refused requests.

## Owner decisions after the pass (2026-12-11)

Recorded as D-06 to D-10 in `docs/decisions.md`. Applied after QA round 3,
so QA did not re-test these two code changes:

| Decision | Change | Checked by |
|---|---|---|
| D-06 no skip or move limit | Limit checks removed; schedule rows always send `skipAvailable: true`; the dialogs no longer show a remaining count | Type check, build, the affected integration files |
| D-07 parent logout goes to the landing page | Parent only; admin and coach keep the login form with a notice | Type check and build only |

Tests that asserted the old limits now assert the new rule
(`parent-entitlements`, `parent-move-action`, `parent-skip-action`,
`parent-schedule-api`, `parent-fix-round2`, `parent-qa-round3`,
`domain-entitlements`). Two real-PostgreSQL concurrency tests (T8, T14)
are skipped and need a rewrite.

The dev database line above ("1 of 2 moves used") describes the old rule.
