# Pass 1 fix task: landing and public pages (round 1)

Read `docs/tasks/README.md` first. Sources, with the details and `file:line`
for every item below:

- `docs/qa/public-pages.md` (ids `PUB-QA-nn`)
- `docs/design/reviews/public-pages.md` (ids `PUB-UX-nn`)

Work through the groups in order. Each group is one coherent change; run
`bunx tsc --noEmit` after each. Before touching Next.js APIs (proxy,
`not-found`, metadata, router), read the matching guide in
`node_modules/next/dist/docs/`; this is Next 16 and differs from older
versions.

## Scope limits

- Touch only public-area files: `src/components/public/*`, the public parts
  of `src/components/auth/AuthShell.tsx`, `src/app/page.tsx`,
  `src/app/domain/`, `src/app/coaches/`, `src/app/layout.tsx`,
  `src/app/api/public/*`, `src/config/public-site.ts`, `src/proxy.ts`,
  `next.config.ts`, the public registration domain code, `scripts/qa-*.ts`
  and `scripts/provision-qa-accounts.ts` (type errors only), and `tests/`.
- No database migration in this round.
- Do not invent academy content. Where content is missing, hide the section.
- All visitor-facing text is Bahasa Indonesia.

## Group 1: public API input handling (PUB-QA-01, 02, 03, 04, 17)

1. `/api/public/landing`: validate `academyId` as a UUID. Missing or
   malformed gives 422, unknown gives 404. Never 500.
2. `/api/public/register`: malformed `academyId` gives 422 (today 502
   "Database error"); unknown academy gives 404 (today 409).
3. Parent phone: accept Indonesian numbers only (`08…`, `628…`, `+628…`,
   9 to 13 digits after the prefix, spaces and dashes stripped). Reject
   anything else with 422 on that field.
4. Every validation and error message a parent can see from these three
   routes is in Bahasa Indonesia. Keep the machine `code` values unchanged.
5. Reject request bodies over 32 KB on register with 413, and require
   `content-type: application/json` (415 otherwise).
6. `/api/public/application`: same UUID validation and Indonesian messages.

Tests: add integration tests for each case above next to the existing
registration tests.

## Group 2: registration form behaviour (PUB-QA-16, PUB-UX-10, PUB-UX-09)

7. Generate a new idempotency key whenever the form data changes after a
   failed or conflicting submit, so a corrected form is never stuck on 409.
8. Inputs: `type="tel"` with `inputMode="tel"` and `autoComplete="tel"` for
   phone, `type="email"` with `autoComplete="email"`, `autoComplete="name"`
   for the parent name, `type="date"` for birth date. Each error message is
   linked with `aria-describedby` and the input has `aria-invalid`. A submit
   error is announced (`role="alert"`).
9. Step titles are real headings. Client-side phone and email validation
   matches the server rules from Group 1, with the same Indonesian messages.
10. Tap targets in the public pages are at least 44 px high. Replace any
    `<Link>` that wraps a `<Button>` with `<Button asChild>`.

Leave the field list as it is (removing fields is an owner decision).

## Group 3: flow and navigation (PUB-UX-04, 05, 06)

11. Header: "Daftar" is visible at every width, including below 640 px. Add
    "Cek Status" to the nav and the mobile menu.
12. The public view lives in the URL: `?view=register` and `?view=status`
    (and `?ref=<id>` on the status view). Use router navigation so the
    browser back button returns to the landing view, and a refresh keeps the
    visitor on the same view. Keep typed form data in `sessionStorage` so a
    refresh does not wipe it; clear it after a successful submit.
13. Success screen: show the reference with a "Salin" copy button, a "Cek
    Status Pendaftaran" button that opens the status view with the reference
    filled in, and one sentence saying the academy will review it. Do not
    promise a turnaround time (remove "1-2 hari kerja"; needs owner).
14. Status screen: when the application is approved, show a "Masuk" button
    to the parent login. Show the WhatsApp contact button only when a number
    is configured.

## Group 4: empty content must not look broken (PUB-UX-01, 02, 07, 15; PUB-QA-06, 07)

15. A section whose content is missing is not rendered at all: no
    "menyusul", "akan diperbarui", "segera hadir", no placeholder image
    boxes, no disabled play button. This covers hero image and video, about
    image, program images, gallery, videos, schedule, address and map,
    contact and social links.
16. `/coaches` with no coaches: do not show "0 pelatih" or placeholder
    profiles. Show one short neutral line and the registration CTA, and
    remove the coaches link from the nav while the list is empty.
17. Any sentence that tells the parent to contact the academy is shown only
    when a contact channel is configured.
18. One source of truth for fallback copy: the fallback in
    `src/app/api/public/landing/route.ts` must take every string from
    `src/config/public-site.ts`, with no second hardcoded hero text. Remove
    the English "Match Preparation" wording and the unconfirmed claim
    "Pelatih Berpengalaman". Leave the class names (owner to confirm).
19. When the landing request fails, show a short Indonesian message with a
    "Coba lagi" button instead of silently showing config copy.

## Group 5: brand consistency and copy (PUB-UX-11, 14; PUB-QA-05, 08)

20. The registration and status views use the public header and footer
    (`PublicSiteChrome`), not the admin-style header stacked above them.
21. The submit button meets WCAG AA (4.5:1). Use the same primary button
    style as the landing page CTA.
22. Status page dates use the existing Indonesian date helper. Remove
    internal wording ("pratinjau", "diumumkan oleh admin") and the
    duplicated eyebrow/heading. "Pelajari" must scroll to the programs
    section, not About.
23. Add `src/app/not-found.tsx`: Indonesian text and a link back to `/`,
    styled like the public pages, with no inline `style` attributes.
24. `src/app/layout.tsx`: remove the third-party favicon URL
    (`z-cdn.chatglm.cn`) and add a local `src/app/icon.svg` (simple lime
    ball mark on dark green). Remove the template `keywords`. Confirm
    `<html lang="id">`.

## Group 6: security headers (PUB-QA-11, 12, 13)

25. In `src/proxy.ts`:
    - add `'unsafe-eval'` to `script-src` only when
      `process.env.NODE_ENV !== "production"`;
    - add `style-src-attr 'unsafe-inline'` so style attributes set by UI
      libraries work, while `<style>` elements still need the nonce;
    - send `Strict-Transport-Security` only in production.
26. Headers are set in one place. Remove the duplicates from
    `next.config.ts` if `proxy.ts` covers every route; otherwise keep
    `next.config.ts` for the static ones and say so in a comment.

Tests: a unit test for the CSP builder (extract it as a pure function) for
production and development.

## Group 7: cleanup and project gate (PUB-UX-12 partly, PUB-UX-13 partly, PUB-QA-18, 19)

27. `src/components/public/PublicLandingPage.tsx`: confirm with Grep that
    nothing imports the component. If so, delete it, moving any type or
    helper that is still used. Remove the Unsplash helper.
28. Fix the 3 failing component tests. If the test expectation is stale,
    update the test; if the code is wrong, fix the code. Say which.
29. Fix the 10 `tsc` errors in `scripts/provision-qa-accounts.ts` and
    `scripts/qa-preflight.ts` without changing behaviour.
30. Lint: no errors in any file you touched. The existing lint errors in
    admin, coach, and parent files are handled in their own passes.

## Not in this round (do not start)

| Item | Reason |
|---|---|
| Consent checkbox and privacy page (PUB-UX-08) | Needs a migration and owner wording; planned V1 task |
| Server-rendered, cached landing page (PUB-QA-10) | Planned V1 task in `docs/v1-gap-checklist.md` |
| `next/image` (PUB-QA-09, PUB-UX-13) | No images exist yet |
| Brand tokens refactor (PUB-UX-12) | Separate design task; do not add new one-off hex values |
| Hero clipping at 360 px (PUB-UX-03) | Needs a browser check first |
| Rate limit on status lookup, no-key duplicate (PUB-QA-14, 15) | Low; later |
| Academy content (PUB-QA-06, "Needs owner" list) | Owner supplies |

## Done when

- `bunx tsc --noEmit` passes with no errors.
- `bun run lint` shows no errors in files you touched.
- Unit, component, and the registration and CMS integration tests pass,
  run with the database variables cleared (see README).
- `docs/tasks/01-public-pages/fix-report.md` exists:

```
# Fix report: public pages, round 1
## Items (1-30): done | not done (why) | changed approach (why)
## Files changed
## Tests added or changed
## Commands run and results (quote the summary lines)
## Things QA should look at closely
```
