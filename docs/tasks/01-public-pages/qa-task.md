# Pass 1 QA task: landing and public pages

Read `docs/tasks/README.md` first (rules for every agent).

## Scope

| Route | Component |
|---|---|
| `/` and `/domain` | `src/components/public/PublicLandingPage.tsx`, `AcademyLandingPage.tsx`, `PublicSiteChrome.tsx` |
| `/coaches` | `src/components/public/CoachesPage.tsx` |
| `/domain?view=register` | `src/components/public/PublicRegistrationForm.tsx` |
| Application status | `src/components/public/PublicApplicationStatus.tsx` |
| APIs | `/api/public/landing`, `/api/public/register`, `/api/public/application` |
| Cross-cutting | `src/proxy.ts`, `next.config.ts`, `src/config/public-site.ts`, `src/app/layout.tsx` |

Out of scope: `/admin`, `/coach`, `/parent` and their APIs.

## Setup

1. `bun run dev` in the background; wait until http://localhost:3001 answers.
2. `bun run --bun scripts/qa-preflight.ts` must print `QA_PREFLIGHT_OK`.
   The default academy id is `00000000-0000-0000-0000-000000000001`.
3. You have no browser. Test over HTTP with `curl` or a small Bun script
   kept outside the repository, and by reading the component code. Mark
   anything that needs real rendering "not covered: needs browser".
4. Stop the dev server when you finish.

## Checks

Each check needs evidence: the command and the status or body excerpt, or a
`file:line`.

**A. Routes and responses**
1. `/`, `/domain`, `/coaches`, `/domain?view=register` return 200 with no
   redirect chain. A made-up path returns a 404 page.
2. The HTML of each page contains real content or a clear loading state; no
   error text and no raw error codes.

**B. Landing data**
3. `/api/public/landing?academyId=<id>`: 200, and say whether the response is
   a published CMS snapshot or the hardcoded fallback in
   `src/app/api/public/landing/route.ts` (fallback has `versionNumber: 0`).
4. Same route without `academyId`, with a malformed id, and with an unknown
   UUID: sensible 4xx, Indonesian message, no stack trace.
5. `Cache-Control` is set on the success response.

**C. Registration form and API** (creates data; follow the test-data rules)
6. Read `PublicRegistrationForm.tsx` and the `/api/public/register` route to
   learn the fields, then POST: empty body, missing required fields, invalid
   phone, invalid email, a 5,000-character name, wrong types. Expect 4xx with
   field-level messages, never 500.
7. One valid submission with `QA-` data. Record the returned reference.
8. The same valid submission again: is the duplicate handled (idempotency
   key or a clear message)?
9. Application status lookup with the reference from step 7, with a wrong
   reference, and with another applicant's details. It must not reveal
   whether an arbitrary phone or email is registered.
10. Is there rate limiting or any abuse protection on register and status
    lookup? Report what exists; do not flood the endpoint (max 15 requests).

**D. Security headers** (on `/`, `/coaches`, `/api/public/landing`)
11. CSP, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`,
    `Permissions-Policy` present. Quote the CSP.
12. The CSP has `style-src 'self' 'nonce-…'` with no `'unsafe-inline'`, and
    `script-src` with no `'unsafe-eval'`. Find every inline `style={{…}}`
    and every third-party component that injects styles in the public pages
    and report which would be blocked. Check whether Next.js dev mode needs
    `'unsafe-eval'` (see `node_modules/next/dist/docs/`, search "nonce").
    This is a suspected high-severity regression; give a clear verdict or
    say exactly what a browser check must confirm.
13. HSTS is sent on plain-HTTP localhost. Should it be production-only?

**E. Content and language**
14. List every visible English string and every placeholder ("menyusul",
    "akan diperbarui", "segera hadir", "Coach 01", "Futsal Academy") with
    `file:line`. Check `src/config/public-site.ts`, the four public
    components, and metadata in `src/app/layout.tsx` (also the favicon URL).
15. Every link and button target: nav, footer, WhatsApp, social, CTA. Report
    empty `href`, `#`, and dead handlers.
16. Images: source, whether `next/image` is used, alt text.

**F. Cost and performance**
17. Is the landing page server-rendered or fetched on the client after load?
    How many requests does first paint need? Is anything cached?

**G. Project health**
18. `bun run lint`, `bunx tsc --noEmit`, `bun test` (with the database
    variables cleared, see README). Quote failures.

## Output

Write `docs/qa/public-pages.md`:

```
# QA public pages: PASS | FAIL
## Commands run and results
## Checks 1-18 (pass / fail / not covered, with evidence)
## Defects
### PUB-QA-01: <title>
- Severity: blocker | high | medium | low
- Steps / Expected / Actual / Evidence / Suspected location (file:line)
## Test data created
## Not covered and why
```

You may add tests under `tests/`. Do not edit `src/`, `migrations/`,
`scripts/`, or `docs/qa/findings.md` (that ledger belongs to the Copilot
loop).
