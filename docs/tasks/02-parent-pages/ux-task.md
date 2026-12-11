# Pass 2 design review task: parent pages

Read `docs/tasks/README.md` first (rules for every agent).

You are judging the design and the flow of what is built, not writing a new
spec. You have no browser, so review from the code: read the JSX, the
Tailwind classes, and the theme.

## Scope

| Screen | File |
|---|---|
| Login as a parent, forced password change | `src/components/auth/AuthShell.tsx` (login and password views) |
| Parent portal shell, child picker, tabs, dashboard | `src/app/parent/page.tsx`, `src/components/parent/ParentPortal.tsx` |
| Schedule | `src/components/parent/ChildSchedule.tsx` |
| Packages and remaining sessions | `src/components/parent/ChildPackages.tsx` |
| Attendance | `src/components/parent/ChildAttendance.tsx` |
| Reports | `src/components/parent/ChildReports.tsx` |
| Training plans | `src/components/parent/ChildPlans.tsx` |
| Videos | `src/components/parent/ChildVideos.tsx` |
| Skip, move, makeup dialogs | `SkipActionDialog.tsx`, `MoveActionDialog.tsx`, `MakeupActionDialog.tsx` |
| Loading, empty, error | `src/components/parent/FetchStateView.tsx` |
| Formatting | `src/lib/parent-ui/format.ts` |
| Theme | `src/app/globals.css`, `src/components/ui/*` |

Reference: the parent described in `docs/PRD.md` (on a phone, wants the
child's schedule, remaining quota, attendance, reports, videos, and to move
or skip a session), requirements R-UX-1 and R-UX-2, and the public pages
(`src/components/public/*`) for the brand: dark green, lime accent, bold
display headings. The design review of the public pages is
`docs/design/reviews/public-pages.md`; do not repeat its findings.

## What to judge

**1. Flow** (most important)
- Trace the parent's main jobs and count taps from a cold login for each:
  see the next session; see how many sessions are left and when the package
  ends; skip the next session; move a session to another day; book a makeup;
  see attendance history; read the latest report; watch the latest video.
  Number the steps and name what blocks or confuses each one.
- A parent with two or more children: how do they switch child, and is it
  always clear whose data is on screen?
- After a skip, move or makeup: does the parent see what changed, what it
  cost (quota), and whether it can be undone? Are the rules (deadline,
  quota) explained before they tap, in plain Indonesian?
- When an action is not allowed: is the reason shown, or is the button just
  missing or disabled?
- First login with a temporary password: is the forced change clear?
- Logout and session expiry: what does the parent see?

**2. Layout at 360 px, then 768 px**
- Tables, tab bars, dialogs and long names that are likely to overflow or
  need horizontal scroll at 360 px. Dialog height on a small phone with the
  keyboard open. Tap targets under 44 px. Sticky elements that eat the
  viewport.

**3. Visual consistency**
- Does the portal look like the same product as the public pages? One-off
  hex values instead of theme tokens, mixed button styles, inconsistent
  heading sizes, spacing and radius between tabs and dialogs.
- Hierarchy of the dashboard: is the most useful fact (next session,
  sessions left) the most visible thing?

**4. Dialogs and forms**
- Labels, input types, inline error text in Bahasa Indonesia, disabled and
  loading state on the confirm button, focus handling, a way to cancel,
  confirmation wording for an action that uses quota.

**5. States**: loading, empty, and error for every tab and dialog. An empty
tab must explain itself in one friendly sentence, not look broken.

**6. Accessibility**: contrast, visible focus, heading order, accessible
names on icon buttons, tabs and dialogs usable by keyboard and screen
reader (roles, `aria-selected`, focus trap), status colours not relying on
colour alone.

**7. Copy**: every string in Bahasa Indonesia, warm and parent-facing,
consistent terms for the same thing (session, package, quota, skip, move,
makeup). List English strings, raw enums, raw ISO dates and developer
wording with `file:line`. Propose final Indonesian wording for labels,
buttons and messages. Do not invent academy facts or rules.

**8. Dates, times and money**: shown in a form a parent reads at a glance
(day name, date, time with WIB, Rupiah). Known defect FILL-08: the parent
API returns Jakarta time with a literal `Z`; say where the UI would show a
wrong time because of how it formats that value.

## Output

Write `docs/design/reviews/parent-pages.md`:

```
# Design review: parent pages
## Verdict (2-3 sentences: is this good enough to give to parents?)
## Flow walk-through (one numbered walk-through per job, with friction points)
## Findings
### PAR-UX-01: <title>
- Severity: high (a parent cannot finish a job, or is shown something
  wrong) | medium (confusing or inconsistent) | low (polish)
- Where: file:line
- Problem
- Recommended change (concrete: classes, component, final Indonesian copy)
## What already works (keep)
## Needs owner (content or decisions)
## Not covered and why (anything that needs a real browser)
```

Keep it to the 15 most important findings, ordered by severity. Every
finding must point to a `file:line` and give a change the engineer can make
without asking you again. You write only under `docs/design/`.
