# Pass 1 design review task: landing and public pages

Read `docs/tasks/README.md` first (rules for every agent).

You are judging the design and the flow of what is built, not writing a new
spec. You have no browser, so review from the code: read the JSX, the
Tailwind classes, and the theme.

## Scope

| Screen | File |
|---|---|
| Landing (`/`, `/domain`) | `src/components/public/PublicLandingPage.tsx`, `AcademyLandingPage.tsx` |
| Header, nav, footer | `src/components/public/PublicSiteChrome.tsx` |
| Coaches (`/coaches`) | `src/components/public/CoachesPage.tsx` |
| Registration | `src/components/public/PublicRegistrationForm.tsx` |
| Application status | `src/components/public/PublicApplicationStatus.tsx` |
| How views switch | `src/components/auth/AuthShell.tsx` (public mode only) |
| Content source | `src/config/public-site.ts` |
| Theme | `src/app/globals.css`, `src/components/ui/*` |

Reference: `inspect/mockup.png` if it exists (dark green, lime accent, bold
italic display headings), and the users described in `docs/PRD.md`. The
visitor is a parent on a phone deciding whether to register a child.

## What to judge

**1. Flow** (most important)
- Trace the visitor journey: land, understand the offer, see programs and
  schedule, trust (coaches, photos, video), register, get confirmation,
  check application status later. Number each step and name what blocks or
  confuses it.
- How many taps from landing to a submitted registration? Is the primary
  CTA visible without scrolling at 360 px and repeated at sensible points?
- After submitting: does the parent know what happens next, how to check
  status, and who to contact (WhatsApp)?
- Can a returning parent find "check status" and "login" easily?
- Back navigation: views are switched by state and query string. Does the
  browser back button behave?

**2. Layout at 360 px, then 768 px, then 1280 px**
- Fixed widths, large paddings, long unbroken words, grids that do not
  collapse, text over images without an overlay: anything likely to cause
  horizontal scroll or unreadable text at 360 px.
- Tap targets under 44 px. Sticky headers that eat the viewport.

**3. Visual consistency**
- Does it match the approved direction? One-off hex values instead of theme
  tokens? Inconsistent heading sizes, spacing, radius, button styles
  between the landing page, coaches page, and the registration form?
- Section order and hierarchy: is there one clear message per section?

**4. Forms**
- Labels on every input, input types (`tel`, `email`, `date`), autocomplete
  attributes, inline error text in Bahasa Indonesia, disabled and loading
  state on submit, success state.
- Number of fields: is anything asked that is not needed for a first
  registration?

**5. States**: loading, empty (no coaches, no schedule, no video, no
gallery), and error for each screen. An empty section must not look broken
or show placeholder text to visitors; it should be hidden or explained.

**6. Accessibility**: contrast of lime on dark green and of muted text,
visible focus, alt text, heading order, accessible names on icon buttons,
`lang="id"`.

**7. Copy**: every string in Bahasa Indonesia, consistent tone (warm,
parent-facing), consistent naming ("ActiveKids Academy"). List English or
placeholder strings with `file:line`. Do not write replacement facts about
the academy; propose wording only for labels, buttons, and messages.

**8. Images and cost**: aspect ratios declared, `next/image` used, nothing
loaded from third-party hosts.

## Output

Write `docs/design/reviews/public-pages.md`:

```
# Design review: public pages
## Verdict (2-3 sentences: is this good enough to show parents?)
## Flow walk-through (numbered steps, with friction points)
## Findings
### PUB-UX-01: <title>
- Severity: high (blocks or loses a registration) | medium (confusing or
  inconsistent) | low (polish)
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
