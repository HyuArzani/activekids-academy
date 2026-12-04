# QA Findings

Last QA run: 2026-12-04 20:05 | Round: 5
Summary: 1 open, 0 fixed awaiting re-test, 8 verified, 0 reopened

## Coverage
| Area | Result | Note |
|---|---|---|
| A. Public site | PARTIAL | `/` serves 200 directly; landing API and CMS snapshot are available. Remaining placeholder and English copy is recorded under QA-002. |
| B. Authentication | PASS | Admin, coach, and parent QA logins authenticated successfully. Admin and parent dashboard data now load. |
| C. Admin | PASS | Admin login succeeds and the dashboard summary renders at 360 px without horizontal overflow. |
| D. Coach | PASS | Coach login succeeds, schedule area renders, and the empty state is shown without horizontal overflow at 360 px. |
| E. Parent | PASS | Parent login succeeds and the child dashboard renders at 360 px without horizontal overflow. |
| F. Access control | PASS | Logged-out `/api/admin/dashboard/summary` now returns 401 `UNAUTHORIZED`. |
| G. Language and formatting | FAIL | Some English and placeholder copy remains on the landing page, including `MAIN. BELAJAR.` and `Informasi kontak akan segera diperbarui`. |

## Findings

### QA-001: Landing route redirects instead of serving `/`
- Status: VERIFIED
- Severity: medium
- Area: public
- Viewport: both
- Rounds: 1
- Steps: 1. Opened `http://localhost:3001/` at 360 px and 1280 px.
- Expected: `/` serves the public landing page with no redirect.
- Actual: `/` now returns HTTP 200 and serves the landing page directly.
- Evidence: Round 4 `curl.exe -I http://localhost:3001/` returned HTTP 200 with no redirect.
- Suspected location: routing/config for `/`; unknown
- Fix notes:

### QA-002: Public landing page shows placeholder, stock-looking, and English copy
- Status: OPEN
- Severity: medium
- Area: content
- Viewport: both
- Rounds: 2
- Steps: 1. Opened `/domain` at 360 px and 1280 px. 2. Read the visible headings and footer.
- Expected: Bahasa Indonesia copy with published academy content and no placeholder labels.
- Actual: Round 5 no longer shows the old `FUTSAL ACADEMY` or the original stock-English section labels. It still shows `MAIN. BELAJAR.` and placeholders "Video latihan segera hadir" and "Informasi kontak akan segera diperbarui".
- Evidence: Round 5 browser body text at 360 px showed `scrollWidth: 345`, `innerWidth: 360`, and retained the English and placeholder copy above.
- Suspected location: public-site configuration and rendering components; unknown
- Fix notes:

### QA-003: External hero image request is blocked
- Status: VERIFIED
- Severity: medium
- Area: public
- Viewport: 360
- Rounds: 1
- Steps: 1. Loaded `/domain` at 360 px. 2. Watched failed network requests.
- Expected: Academy hero image loads successfully.
- Actual: No external Unsplash image source remained in the landing page.
- Evidence: Round 4 browser check at `/domain` found `unsplash: []` and no blocked Unsplash request.
- Suspected location: public landing image configuration; unknown
- Fix notes:

### QA-004: Logged-out admin endpoints return 422 before authentication
- Status: VERIFIED
- Severity: high
- Area: auth
- Viewport: n/a
- Rounds: 1
- Steps: 1. Requested several `/api/admin/*` endpoints without a session.
- Expected: Logged-out admin requests return 401 for missing authentication.
- Actual: `/api/admin/dashboard/summary` now returns HTTP 401 before admin data validation.
- Evidence: Round 4 `curl.exe -i` returned HTTP 401 and JSON code `UNAUTHORIZED`.
- Suspected location: [src/lib/api/handler.ts](../../src/lib/api/handler.ts) or individual admin route validation order
- Fix notes:

### QA-005: Security CSP is non-nonce-based and HSTS is absent
- Status: VERIFIED
- Severity: medium
- Area: public
- Viewport: n/a
- Rounds: 1
- Steps: 1. Requested `/`, `/domain`, `/coaches`, `/domain?view=register`, and `/api/admin/classes` and inspected response headers.
- Expected: Production CSP uses nonce-based script policy and HSTS is enabled in production.
- Actual: CSP uses a nonce and `Strict-Transport-Security: max-age=31536000; includeSubDomains` is present.
- Evidence: Round 5 `curl.exe -I http://localhost:3001/` and `/domain` showed the nonce-based CSP and HSTS header.
- Suspected location: [next.config.ts](../../next.config.ts)
- Fix notes:

### QA-006: Coaches page exposes placeholder profiles and content
- Status: VERIFIED
- Severity: medium
- Area: content
- Viewport: both
- Rounds: 1
- Steps: 1. Opened `/coaches` at 360 px and 1280 px. 2. Read the team and footer content.
- Expected: Only real, owner-approved coach names, roles, photos, and biographies are shown.
- Actual: The page now labels itself ActiveKids Academy and renders `0 PELATIH`; no Coach 01-03 placeholder profiles remain.
- Evidence: Round 4 browser snapshot at 360 px had `scrollWidth: 345`, `innerWidth: 360`, and no placeholder coach profiles.
- Suspected location: coaches public-site configuration; unknown
- Fix notes:

### QA-007: Public landing API returns 404 for the default academy
- Status: VERIFIED
- Severity: high
- Area: public
- Viewport: n/a
- Rounds: 1
- Steps: 1. Loaded `/domain`. 2. Observed the landing data request in the browser network log.
- Expected: The published landing snapshot loads for the default academy.
- Actual: `/api/public/landing?academyId=00000000-0000-0000-0000-000000000001` now returns HTTP 200 with the ActiveKids Academy published snapshot.
- Evidence: Round 4 API response contained `academyName: "ActiveKids Academy"` and 200 status.
- Suspected location: public landing API or missing default academy CMS publication; unknown
- Fix notes:

### QA-008: Admin dashboard remains in loading state
- Status: VERIFIED
- Severity: high
- Area: admin
- Viewport: 360
- Rounds: 2
- Steps: 1. Signed in with the QA admin account. 2. Waited on `/admin` for dashboard data.
- Expected: Dashboard summary loads or shows a clear error/empty state.
- Actual: The dashboard rendered its summary, including `Hari ini`, registered student totals, and admin navigation.
- Evidence: Round 4 browser snapshot at 360 px showed `scrollWidth: 345`, `innerWidth: 360`, and the dashboard summary loaded successfully.
- Suspected location: admin dashboard data request or dashboard client state; unknown
- Fix notes:

### QA-009: Parent dashboard remains in loading state
- Status: VERIFIED
- Severity: high
- Area: parent
- Viewport: 360
- Rounds: 2
- Steps: 1. Signed in with the QA parent account. 2. Waited on `/parent` for dashboard data.
- Expected: Parent dashboard loads or shows a clear error/empty state.
- Actual: The parent dashboard rendered "Anak Saya" and the active `QA-Siswa Uji` child card.
- Evidence: Round 4 browser snapshot at 360 px showed `scrollWidth: 360`, `innerWidth: 360`, and the child card loaded.
- Suspected location: parent dashboard data request or parent client state; unknown
- Fix notes:
