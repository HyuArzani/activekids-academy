# QA public pages: FAIL

Run date: 2026-12-04. Branch qa-loop/public-pages. Dev server on port 3001 against the Supabase dev database (stopped at the end). Test runs used `DATABASE_URL= TEST_DATABASE_URL=`; no `supabase.com` mention in any test output.

Defect count: 0 blocker, 0 high in the public area, 11 medium (PUB-QA-01 to 11), 6 low (PUB-QA-12 to 17). Project-gate failures outside the public area: 1 high (PUB-QA-19) and 1 medium (PUB-QA-18).

## Commands run and results

| Command | Result |
|---|---|
| `bun run dev` (background) | Ready; GET /domain 200 |
| `bun run --bun scripts/qa-preflight.ts` | `QA_PREFLIGHT_OK` (academyId 00000000-0000-0000-0000-000000000001) |
| `bun run lint` | exit 1. 21 errors, 566 warnings. All 21 errors are in admin, coach, parent and ui files (`react-hooks/set-state-in-effect`, e.g. `src/components/admin/AdminShell.tsx:522`, `:1028`, `:1047`, `:1241`, `:1269`, `:1346`, `:1650`, `:1813`, `:1863`, `:1925`; `src/components/coach/CoachPortal.tsx:115`; `src/components/parent/ChildPlans.tsx`; `src/components/ui/carousel.tsx`). No error in a public file. |
| `bunx tsc --noEmit` | exit 2, 10 errors, all in scripts (not in public scope): `scripts/qa-preflight.ts(30,16)`, `(44,17)`, `(54,19)`, `(55,17)`, `(62,3)` TS1375 top-level await in a non-module file; `scripts/provision-qa-accounts.ts(55,11)`, `(65,23)`, `(163,25)`, `(166,35)`, `(166,77)` TS7034/TS7005/TS2532. |
| `DATABASE_URL= TEST_DATABASE_URL= bun test tests/unit` | 63 pass, 0 fail (4 files) |
| `... bun test tests/component` | 101 pass, 3 fail, 104 run. Failures: `tests/component/layout-language.test.ts:47` (expects `title: "Futsal Academy Management System"`, layout has "ActiveKids Academy"); `tests/component/public-language-consistency.test.ts:209` (expects `scripts/provision-admin.ts` in AuthShell.tsx); `tests/component/public-pages.test.ts:30` (expects `name: "Coach 01"` in public-site.ts, which now has `profiles: []`). |
| `... bun test tests/integration/api/registration.test.ts tests/integration/api/registration-ip-trust.test.ts tests/integration/api/cms.test.ts` | 56 pass, 0 fail |
| `... bun test tests/integration` (whole folder) | Did not finish. Output stopped after `tests/integration/migrations.test.ts:38` (`Expected: 16, Received: 18`, "all migrations apply to a fresh PgLite and record 16 rows") and `tests/integration/api/admin-attendance.test.ts:553` (`Expected 200, Received 403`, out of scope). The process stalled after the attendance file; I stopped the stalled processes. |
| Full `bun test` (single process, two attempts) | Neither attempt printed a summary. Attempt 1 hit my 500 s timeout (exit 124). Attempt 2 stalled. Totals for the whole suite are therefore not covered. |

Note: `bunx tsc --noEmit` rewrote `tsconfig.tsbuildinfo`; I restored it with `git checkout`.

## Checks 1-18

**A. Routes and responses**

1. **PASS for the four routes.** Each returned 200 directly, with no redirect (curl -D on each): `/` 200, `/domain` 200, `/coaches` 200, `/domain?view=register` 200. A made-up path `/this-does-not-exist` returns 404, but the page is the default Next.js English 404, see PUB-QA-05.
2. **PASS with defect.** No raw error codes or stack traces in the HTML. The `error`/`undefined` grep hits are Next's built-in global-error script. Each page server-renders the shell with no loading or error text in the HTML. The landing content loads on the client (see PUB-QA-10), so first paint shows the shell only.

**B. Landing data**

3. **PASS (evidence).** `GET /api/public/landing?academyId=00000000-0000-0000-0000-000000000001` returns 200 with `"versionNumber":0` and `publishedAt` 1970-01-01. It is the hardcoded fallback in `src/app/api/public/landing/route.ts:34-60` (`isNotFound && academyId === DEFAULT_ACADEMY_ID`). Nothing is published in the CMS for the default academy.
4. **FAIL (malformed id).** No academyId: 422 `VALIDATION_FAILED` "academyId query parameter is required". Empty: 422, same. Unknown UUID `11111111-2222-3333-4444-555555555555`: 404 `NOT_FOUND` "Belum ada halaman publik untuk akademi ini." Malformed `not-a-uuid` and `%27%3B%20DROP`: **500** `UPSTREAM_ERROR` "Gagal memuat halaman publik.". See PUB-QA-01. No stack trace in any case.
5. **PASS.** Success response: `Cache-Control: public, s-maxage=300, stale-while-revalidate=86400` (`route.ts:28`, and the fallback at `route.ts:59`).

**C. Registration form and API**

6. **FAIL (partly).** Fields (`src/app/api/public/register/route.ts:29-44`, `PublicRegistrationForm.tsx:25-37`): academyId, parentFullName (max 200), parentPhone (max 50), parentEmail (optional email), preferredContact (enum), childFullName (max 200), childDateOfBirth (ISO date), classPreference, preferredDay, notes (max 2000), idempotencyKey; `.strict()` rejects unknown keys.
   - Empty body: 422 "Invalid JSON body".
   - `{}`: 422, field detail in English ("academyId: Invalid input: expected string, received undefined; ...").
   - Missing required fields: 422.
   - Invalid email `bukan-email`: 422 "parentEmail: Invalid email address".
   - Wrong types (number, boolean, array): 422.
   - Empty strings: 422 "parentFullName: Parent full name is required; ...".
   - Unknown field `status`: 422 "Unrecognized key".
   - 5,000-char name: 422 "parentFullName: Too big: expected string to have <=200 characters".
   - Bad DOB `04/12/2015`: 422 "childDateOfBirth: Invalid ISO date".
   - Bad enum `fax`: 422.
   - Invalid phone `abc-not-phone`: **201 Created**. See PUB-QA-03.
   - Malformed academyId `xyz`: **502** "Database error". Unknown academy UUID: **409** "Referenced record does not exist.". See PUB-QA-02.
   - English messages appear throughout. See PUB-QA-04.
7. **PASS.** Valid `QA-` submission with idempotency key: 201, `{"applicationId":"888d1a77-ac95-4980-bb5c-9701adf166d9","replayed":false}`. The form calls the returned id a "Nomor Referensi" (`PublicRegistrationForm.tsx:~200`).
8. **PASS with note.** Same key, same body: 200 `replayed:true`, same id (`register/route.ts:~70`, `registration.ts:139-149`). Same key, changed body: 409 "Idempotency key was already used with different request data." (English, see PUB-QA-04). Same data with no key: a second row was created (`bce21268-d51d-42eb-b0ba-8879f58113fb`). See PUB-QA-15.
9. **PASS.** `GET /api/public/application?id=` returns status, childFullName, submittedAt, reviewedAt, rejectionReason only (`application/route.ts:52-63`). Valid id: 200. Unknown valid UUID `9f0c2d4e-1a2b-4c3d-8e5f-6a7b8c9d0e1f`: 404 "Application not found. Please check your reference ID.". Malformed, missing, SQL-like, phone and email values as `id`: 422 "Invalid application ID format". The lookup takes only the UUID, so a phone or email cannot reveal whether it is registered. Note: anyone holding the UUID sees the child's name (by design, low).
10. **FAIL (no abuse protection on status lookup).** Register: `registration.ts:154-203` and `src/lib/auth/rateLimit.ts:154-156,188` set 5 submissions per IP per 15 min, and 10 per 15 min in a global bucket when no trusted IP is present. Replays skip the limit. **Not confirmed live:** I made about 7 counted submissions from this host and got no 429, so the limit was not reached and I stopped at the 15-request cap. Status lookup has no rate limit (`application/route.ts` header comment says so). See PUB-QA-14.

**D. Security headers** (on `/`, `/coaches`, `/api/public/landing`)

11. **PASS.** Every page has (`src/proxy.ts:6-30`):
    - `Content-Security-Policy: default-src 'self'; script-src 'self' 'nonce-<n>' 'strict-dynamic'; style-src 'self' 'nonce-<n>'; img-src 'self' data: blob: https:; media-src 'self' https:; frame-src https://www.youtube-nocookie.com https://www.youtube.com; connect-src 'self'; font-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'self'; form-action 'self'`
    - `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
    - Same nonce in the header and in the HTML of one response (checked on `/`).
    - `/api/public/landing` gets the same headers from `next.config.ts:9-18`. The CSP does not apply to JSON, which is harmless.
12. **Verdict: style-src and script-src are as written (no `'unsafe-inline'` in style-src, no `'unsafe-eval'` in script-src).** Findings:
    - Live public components have no `style={{...}}` in the code path the public routes render (`AuthShell` → `AcademyLandingPage`, `PublicSiteChrome`, `CoachesPage`, `PublicRegistrationForm`, `PublicApplicationStatus`). The only `style={{` in `src/components/public` are in `PublicLandingPage.tsx:184` and `:312`. That file is **not imported anywhere** (dead code), so the suspicion of a high-severity block on the live landing is **rejected**. If it is ever wired up, those two gradients would be blocked.
    - The SSR HTML of every public page contains one inline style attribute, `style="pointer-events:none"` on the Radix toast viewport (`role="region" aria-label="Notifications (F8)"`, from `src/components/ui/toaster.tsx`). A nonce does not apply to style attributes, so the browser blocks it. Effect unknown until a browser checks it (PUB-QA-11).
    - The default Next 404 page renders inline `style` attributes (in the RSC payload and DOM), which the same CSP blocks. Its layout may break in a browser (PUB-QA-11).
    - Dev mode: `node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md:42` says `'unsafe-eval'` is required in development. The policy has none, so dev-only console violations and a possible broken dev overlay are expected. Production is not affected per the same doc (PUB-QA-12).
    - **Browser check still needed** to confirm: no broken layout on `/` and `/domain?view=register` and the 404 page, no blocked hydration, and no click-blocking by the toast region.
13. **FAIL (low).** HSTS is sent on plain-HTTP localhost, both in `src/proxy.ts:30` and `next.config.ts:18`. Browsers ignore HSTS over HTTP so it is harmless, but it should be production-only. PUB-QA-13.

**E. Content and language**

14. **FAIL.** English or placeholder strings in public scope:
    - `src/config/public-site.ts:24-25` "PLAY. LEARN." / "GROW." (config hero; not displayed, see PUB-QA-07).
    - `src/config/public-site.ts:56` "ADVANCE" (program name, rendered on `/`, `id="programs"`).
    - `src/config/public-site.ts:174` "Match Preparation" (rendered twice on `/coaches`, verified in HTML).
    - `src/config/public-site.ts:33` "Pelatih Berpengalaman" (a claim, see PUB-QA-06).
    - `src/components/public/PublicApplicationStatus.tsx:120` placeholder "e.g. a9e0c865-…" (should be Indonesian, e.g. "mis.").
    - `src/components/public/PublicRegistrationForm.tsx:341` option label "Email", `PublicSiteChrome.tsx` "WhatsApp" (acceptable as brand/channel names).
    - Metadata `src/app/layout.tsx:19` keywords include "Next.js", "TypeScript", "PostgreSQL", "PgLite" (exposes the stack to the public, low).
    - Placeholders visible on live pages, which the README says are "needs owner" (not defects): `CoachesPage.tsx:62` "Pengalaman pelatih akan diperbarui.", `:188` "Foto pelatih akan diperbarui", `:244` "Foto latihan akan diperbarui", `PublicSiteChrome.tsx:201` "Informasi kontak akan segera diperbarui.", `PublicSiteChrome.tsx:311` "Video latihan segera hadir". Coach profiles are empty (`public-site.ts:105` `profiles: []`), and the schedule section says "Jadwal latihan akan diumumkan oleh admin." (`AcademyLandingPage.tsx:290`).
    - The API hardcodes the Indonesian-sounding hero "MAIN. BELAJAR." in `src/app/api/public/landing/route.ts:39` and `AcademyLandingPage.tsx:118-119`. It is not in the config (see PUB-QA-06, PUB-QA-07).
15. **PASS with defects.** Links on `/`: `/#top`, `/#programs`, `/#schedule`, `/#about`, `/coaches`, `/#contact`, `/domain?view=register`, `/domain#top`. All section ids exist on `/` (`id="top"`, `programs`, `schedule`, `about`, `contact`). `/coaches` links to `/#...`, `/coaches#training`, `/domain?view=register` and `/admin`. Phone, email, WhatsApp and social links are guarded by `if` (`PublicSiteChrome.tsx:188-205`), so none render empty today. Register and Login buttons call view state handlers from `AuthShell.tsx:246-250` (no URL change). No `href="#"` or empty `href` in the rendered HTML. The footer Kontak column falls back to the placeholder text (see 14).
16. **FAIL.** Images: no `<img>` in any server-rendered page (0 found in `/`, `/domain`, `/coaches`). Images go through `PhotoPlaceholder` (`PublicSiteChrome.tsx:233-272`), which renders a raw `<img>` at `:255` when `src` is non-empty, and a placeholder otherwise. Every image URL is empty because `src/config/public-site.ts:1` defines `unsplash = () => ""`. Alt texts are present (`AcademyLandingPage.tsx:146,199,229,310,330`; `CoachesPage.tsx:155,185,241`; decorative ones `alt=""` with aria-hidden). See PUB-QA-09.

**F. Cost and performance**

17. **FAIL (cost).** The landing page is client-rendered: `AcademyLandingPage.tsx:1` is `"use client"` and fetches `/api/public/landing` in a `useEffect` (`:66-80`), so the content waits for JS hydration and an extra request. Per first paint on `/` (dev build): one HTML document (uncacheable, `Cache-Control: no-store` on every public page), one CSS file, many JS chunks (41 `<script>` tags in dev, production count not measured), and one landing API request. Only the landing API is cacheable (`s-maxage=300`). The HTML is not cacheable because the proxy adds a per-request nonce (`src/proxy.ts:5-30`). See PUB-QA-10.

**G. Project health**

18. **FAIL.** `bun run lint` (exit 1, 21 errors, none in public files), `bunx tsc --noEmit` (exit 2, 10 errors, all in scripts), `bun test` (see Commands table: component 3 failures, integration did not finish, full run not covered). Quoted failure text is in the Commands table. See PUB-QA-18 and PUB-QA-19.

## Defects

### PUB-QA-01: Malformed academyId on the landing API returns 500
- Severity: medium
- Steps: `GET /api/public/landing?academyId=not-a-uuid`
- Expected: 4xx (422 or 400) with an Indonesian message, consistent with the empty-id case (422)
- Actual: `500 {"error":{"code":"UPSTREAM_ERROR","message":"Gagal memuat halaman publik."}}`. The DB error is caught by the generic catch and mapped to 500.
- Evidence: curl run, see Checks 3-4
- Suspected location: `src/app/api/public/landing/route.ts:62` (`const status = isNotFound ? 404 : 500`); the id is not checked as a UUID before the query (`route.ts:19-26`)

### PUB-QA-02: Register API returns 502 "Database error" for a malformed academyId and 409 for an unknown academy
- Severity: medium
- Steps: POST `/api/public/register` with `academyId: "xyz"`; then with `academyId: "11111111-2222-3333-4444-555555555555"` (valid body otherwise)
- Expected: 422 for a malformed id (field-level message, Indonesian); 404 or 422 for an unknown academy, Indonesian message
- Actual: malformed → `502 {"error":{"code":"UPSTREAM_ERROR","message":"Database error"}}`. Unknown → `409 {"error":{"code":"CONFLICT","message":"Referenced record does not exist."}}`. Both messages are English and both status codes are wrong.
- Evidence: POST results in Check 6
- Suspected location: `src/app/api/public/register/route.ts:30-31` (academyId is only `z.string().min(1)`, not a UUID); `src/lib/db/pg-errors.ts:90` and `:98` (English messages mapped from FK and generic DB errors)

### PUB-QA-03: Parent phone is not validated
- Severity: medium
- Steps: POST `/api/public/register` with a valid body and `parentPhone: "abc-not-phone"`, `idempotencyKey` set
- Expected: 422 with "Nomor telepon tidak valid" (or a similar field-level message). Format: digits, optional leading +, realistic length.
- Actual: `201 {"applicationId":"cb8b39fa-f593-43bc-8b07-34a0281bcfa7","replayed":false}`. The row is stored.
- Evidence: POST run, Check 6. The form (`PublicRegistrationForm.tsx:validateStep1`) only checks that phone is non-empty.
- Suspected location: `src/app/api/public/register/route.ts:31` (`parentPhone: z.string().min(1).max(50)`); `src/components/public/PublicRegistrationForm.tsx` (validateStep1, phone check)

### PUB-QA-04: English validation and error text is shown to parents
- Severity: medium
- Steps: On the registration form, enter a child name of 201 characters (the form has no `maxLength`), go through step 3, submit.
- Expected: Indonesian message, e.g. "Nama anak maksimal 200 karakter"
- Actual: the form shows the server `detail`: `childFullName: Too big: expected string to have <=200 characters` (`PublicRegistrationForm.tsx:147` shows `errData.error?.detail`). Other English strings reachable by the API: "Invalid input", "Invalid JSON body", "Unrecognized key", "Referenced record does not exist.", "Database error", "Idempotency key was already used with different request data.", "Invalid application ID format" (the status page shows the message at `PublicApplicationStatus.tsx:128`).
- Evidence: API responses in Check 6 and 8
- Suspected location: `src/app/api/public/register/route.ts:50-58` (detail built from Zod issues), `src/components/public/PublicRegistrationForm.tsx:147,151`; `src/app/api/public/application/route.ts` (messages), `src/lib/db/pg-errors.ts:90,98`

### PUB-QA-05: The 404 page is Next.js default English text
- Severity: medium
- Steps: `GET /this-does-not-exist`
- Expected: a branded Indonesian not-found page with a link back to the landing page
- Actual: 404 with `<title>404: This page could not be found.</title>` and body "This page could not be found." No `src/app/not-found.tsx` exists. The default page also uses inline styles that the CSP blocks (PUB-QA-11).
- Evidence: curl output; `ls src/app/not-found.tsx` returns no such file
- Suspected location: missing `src/app/not-found.tsx`

### PUB-QA-06: Copy that is not confirmed by the owner (invented or unverified)
- Severity: medium
- Steps: Read the success text after a registration; read the hero and the highlights.
- Expected: only academy facts the owner has confirmed. Response-time promises, experience claims and hero lines need owner approval (README rule: never invent academy facts).
- Actual:
  - "Tim kami akan meninjau pendaftaran dan menghubungi Anda dalam 1–2 hari kerja" (response-time promise) at `src/components/public/PublicRegistrationForm.tsx:192` and "menghubungi Anda dalam 1–2 hari kerja" at `src/components/public/PublicApplicationStatus.tsx:223`.
  - "Pelatih Berpengalaman" (trained, experienced coaches) at `src/config/public-site.ts:33`, rendered on the landing.
  - Hero "MAIN. BELAJAR. BERKEMBANG." at `src/components/public/AcademyLandingPage.tsx:118-119` and the API fallback at `src/app/api/public/landing/route.ts:39`. Neither is in the config. The fallback title also differs from the config title (PUB-QA-07).
- Suspected location: as listed

### PUB-QA-07: Config and rendered copy disagree; English words reach the public pages
- Severity: medium
- Steps: Compare `publicSiteConfig.landing.hero.title` with the hero on `/`; look at `/coaches`.
- Expected: one source of truth for the hero; no English words on Indonesian pages.
- Actual: config hero "PLAY. LEARN. GROW." (`src/config/public-site.ts:24-25`) is not shown; the page shows "MAIN. BELAJAR. BERKEMBANG." from a hardcoded fallback. `/coaches` shows "Match Preparation" (2 times, `public-site.ts:174`). "ADVANCE" (`public-site.ts:56`) is shown as a program name on `/`. These are owner decisions.
- Evidence: rendered HTML of `/` and `/coaches` (grep counts above)
- Suspected location: `src/config/public-site.ts:24-25,56,174`; `AcademyLandingPage.tsx:118-119`; `src/app/api/public/landing/route.ts:39`

### PUB-QA-08: Favicon and metadata depend on a third-party host
- Severity: medium
- Steps: `GET /` and read `<link rel="icon">`
- Expected: favicon and brand asset from the academy, served from the same origin or a controlled CDN
- Actual: `https://z-cdn.chatglm.cn/z-ai/static/logo.svg` on every page. Every visit makes a third-party request, and the logo is not the academy's. Metadata title is "ActiveKids Academy" on every route (no per-page titles).
- Evidence: `src/app/layout.tsx:21-22`; grep of `/` HTML shows `href="https://z-cdn.chatglm.cn/z-ai/static/logo.svg"`
- Suspected location: `src/app/layout.tsx:21-22`; `:19` keywords

### PUB-QA-09: Images use raw `<img>` and every image source is empty
- Severity: medium
- Steps: Read `PhotoPlaceholder` and the image sources in `public-site.ts`
- Expected: `next/image` for all public images (cost rule), with real sources
- Actual: `PublicSiteChrome.tsx:255` renders a raw `<img>` (not `next/image`). The `unsplash()` helper returns `""` (`public-site.ts:1`), so every image is empty and the placeholder shows. Once owner photos are added, they go through the raw tag with no optimisation. Note: `PublicLandingPage.tsx:438` also uses a raw `<img>` but that file is dead code.
- Evidence: grep for `<img` and `next/image` in `src/components/public`; 0 `<img>` in server HTML
- Suspected location: `src/components/public/PublicSiteChrome.tsx:255`; `src/config/public-site.ts:1`

### PUB-QA-10: Public pages are uncacheable and the landing content loads after JavaScript
- Severity: medium
- Steps: `curl -I /` and `/domain`; open `/` and watch the network tab
- Expected: public HTML cacheable at the CDN (or at least the content rendered on the server); landing content available on first paint
- Actual: `Cache-Control: no-store` on every public page (the per-request nonce in `src/proxy.ts:5-30` makes each page dynamic). The landing content is fetched in `AcademyLandingPage.tsx:66-80` after hydration, so the first paint has no content and needs one more request. The landing API itself is cacheable (`s-maxage=300`).
- Evidence: headers in Check 11; `AcademyLandingPage.tsx` `"use client"` and `useEffect`
- Suspected location: `src/proxy.ts:5-30`; `src/components/public/AcademyLandingPage.tsx:1,66-80`

### PUB-QA-11: CSP style-src blocks inline style attributes in SSR markup (browser check needed)
- Severity: medium (needs a browser to confirm; the suspected high severity is not confirmed for the live landing)
- Steps: Load `/` and `/this-does-not-exist` in a browser with the CSP header; check the console for "Refused to apply inline style"; check the toast region and the 404 layout.
- Expected: no CSP violations on public pages; 404 page centred
- Actual (from the SSR HTML, not browser-verified): the toast viewport `<div role="region" aria-label="Notifications (F8)" style="pointer-events:none">` (`src/components/ui/toaster.tsx`) and the Next 404 layout use `style` attributes. The browser blocks them because style-src has no `'unsafe-inline'` and the nonce does not cover attributes. Dead-code `PublicLandingPage.tsx:184,312` would also be blocked if wired up. The live landing has no `style={{}}`.
- Evidence: SSR HTML grep; `src/proxy.ts:8`
- Suspected location: `src/proxy.ts:8`; `src/components/ui/toaster.tsx`

### PUB-QA-12: Dev-mode CSP has no 'unsafe-eval' (low, dev only)
- Severity: low
- Steps: Run `bun run dev` and open any public page in a browser.
- Expected: no CSP violations in dev
- Actual: `script-src` has no `'unsafe-eval'`. Next's own doc says dev needs it (`node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md:42`, `:52`). Expect console violations in dev; production is unaffected per the doc. Browser check needed.
- Evidence: `src/proxy.ts:7`
- Suspected location: `src/proxy.ts:7`

### PUB-QA-13: HSTS sent on plain HTTP and in dev
- Severity: low
- Steps: `curl -I http://localhost:3001/`
- Expected: HSTS only in production
- Actual: `strict-transport-security: max-age=31536000; includeSubDomains` on localhost. Browsers ignore it over HTTP, so no harm today, but it should be production-only.
- Suspected location: `src/proxy.ts:30`; `next.config.ts:18`

### PUB-QA-14: No abuse protection on the status lookup; registration limit not observed
- Severity: low
- Steps: Look at the status route; send registrations until a 429 (the no-trusted-IP global cap is 10 per 15 min per `rateLimit.ts:188`)
- Expected: a rate limit on `GET /api/public/application` (UUID guessing is hard, but a limit is cheap), and a visible 429 on register
- Actual: no limit on the status lookup (the route header says so). Register limit exists in code (`rateLimit.ts:154-156,188`). I did not reach the limit (about 7 counted submissions) and stopped at the 15-request cap, so the 429 is not confirmed.
- Suspected location: `src/app/api/public/application/route.ts` (no limiter); `src/lib/auth/rateLimit.ts:154-156,188`

### PUB-QA-15: A submission without an idempotency key creates a duplicate
- Severity: low (the form always sends a key)
- Steps: POST `/api/public/register` twice with identical data and no `idempotencyKey`
- Expected: second request rejected or flagged as a likely duplicate
- Actual: two rows created (`888d1a77…` was with a key; `bce21268-d51d-42eb-b0ba-8879f58113fb` was the no-key duplicate, both 201)
- Suspected location: `src/app/api/public/register/route.ts:30-44` (key is optional); `src/lib/domain/registration.ts:138`

### PUB-QA-16: The form reuses one idempotency key after a changed submission
- Severity: low
- Steps: The first request reaches the server, but the response is lost (network error). Edit a field and submit again.
- Expected: a new submission
- Actual: the same key is sent with changed data, so the server returns 409 "Pendaftaran dengan data ini mungkin sudah ada. Silakan hubungi akademi." on every retry in that form instance. The key is only generated once per mount (`idempotencyKeyRef`).
- Suspected location: `src/components/public/PublicRegistrationForm.tsx:113-121` and `:147-149`

### PUB-QA-17: Request body is not size-capped and the content type is ignored
- Severity: low
- Steps: POST a 3 MB JSON body; POST a JSON body with `Content-Type: text/plain`
- Expected: a size cap (e.g. 16 KB) returning 413; a JSON content-type check
- Actual: the 3 MB body is read fully and rejected by Zod in about 18 ms (422 "Too big" on `parentFullName`). `text/plain` with a JSON body is parsed and validated normally.
- Suspected location: `src/app/api/public/register/route.ts:~27` (`request.json()` with no limit or content-type check)

### PUB-QA-18: Existing component tests fail against the current code
- Severity: medium
- Steps: `DATABASE_URL= TEST_DATABASE_URL= bun test tests/component`
- Expected: pass (README pass criteria)
- Actual: 3 of 104 fail:
  - `tests/component/layout-language.test.ts:47` expects `title: "Futsal Academy Management System"`, layout has "ActiveKids Academy".
  - `tests/component/public-language-consistency.test.ts:209` expects `scripts/provision-admin.ts` in `src/components/auth/AuthShell.tsx`.
  - `tests/component/public-pages.test.ts:30` expects `name: "Coach 01"` in `src/config/public-site.ts`, which now has `profiles: []`.
  The tests are stale or the code regressed. The owner must decide which is right.
- Suspected location: the three test files above

### PUB-QA-19: Lint and type check fail (project gate; outside the public area)
- Severity: high (blocks the pass criteria; the cause is not in the public pages)
- Steps: `bun run lint`; `bunx tsc --noEmit`
- Expected: exit 0
- Actual: lint exit 1, 21 errors (`react-hooks/set-state-in-effect` in `src/components/admin/AdminShell.tsx` lines 522, 1028, 1047, 1241, 1269, 1346, 1650, 1813, 1863, 1925 and others in `src/components/coach/CoachPortal.tsx:115`, `src/components/parent/ChildPlans.tsx`, `src/components/admin/PackagesManagement.tsx:325`, `src/components/ui/carousel.tsx`, `src/hooks/use-mobile.ts`). tsc exit 2, 10 errors: top-level `await` in `scripts/qa-preflight.ts:30,44,54,55,62` (needs `export {}` or a function wrapper) and implicit `any`/possibly-undefined in `scripts/provision-qa-accounts.ts:55,65,163,166`.
- Suspected location: as listed

## Test data created

Dev database (Supabase dev), all `QA-` names, `qa+pub1@example.com` email on the first one. All rows are `pending`. The API has no delete for public applications, so these stay until an admin rejects them or a person removes them.

| applicationId | Contents | Why |
|---|---|---|
| `888d1a77-ac95-4980-bb5c-9701adf166d9` | QA-Orang Tua Uji / QA-Anak Uji, email qa+pub1@example.com, phone 0800000002, idempotency key `QA-idem-<timestamp>` | valid submission (Check 7) and replay (Check 8) |
| `bce21268-d51d-42eb-b0ba-8879f58113fb` | same data, no key | duplicate without key (Check 8) |
| `cb8b39fa-f593-43bc-8b07-34a0281bcfa7` | QA-Orang Tua Uji, phone `abc-not-phone` | invalid phone accepted (PUB-QA-03) |
| 3 rows (ids not captured) | QA-Rate 1 to 3, phone 0800000004 | rate limit probe (PUB-QA-14) |

Rejected requests (422, 409, 502) created no rows. Total created: 6 pending applications.

## Not covered and why

- **Browser behaviour** (no browser in this environment): layout at 360 px, horizontal scroll, the CSP blocking in a real browser (PUB-QA-11), dev-mode console violations (PUB-QA-12), loading and error states as rendered, the registration form's step flow, and keyboard and label behaviour. Needs a browser check.
- **Rate limit 429** (Check 10): not reached without flooding. The 15-request cap was reached.
- **Production bundle and request count** (Check 17): measured on the dev server only.
- **Full `bun test` run**: did not finish in a single process. Component (101/104), unit (63/63) and the registration and CMS integration files (56/56) were run separately. The rest of `tests/integration` was not completed (`migrations.test.ts:38` and `admin-attendance.test.ts:553` failed; the rest was not reached). Pass 1 is not the owner of those.
- **Coach and CMS publishing** (no published CMS snapshot exists for the default academy, so the published-content branch of `/api/public/landing` was not exercised).
- **Unsplash and external images** (no images exist in the config).
- **Tests added:** none. This report documents failures that already exist in the repo, and I did not add tests under `tests/` in this pass.
- **Accessibility audit** (axe, contrast): not run.
