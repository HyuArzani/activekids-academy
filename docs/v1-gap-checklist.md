# V1 Gap Checklist

Status: 2026-12-04, from reading the repository at commit `a23810e`. Nothing
was run; items marked "verify" need a check before work starts.

Legend: `[x]` done, `[~]` partly done, `[ ]` not done.
Owner tags: **UX** designer, **ENG** engineer, **QA** QA, **OWNER** needs you.
Requirement ids refer to the [PRD](./PRD.md). Design detail is in the
[technical design](./technical-design.md).

## A. What is already in place

- [x] Own authentication, sessions, CSRF, login rate limit, forced password change
- [x] Roles: admin, coach, parent, with academy isolation
- [x] Public landing page, coaches page, CMS with draft, publish, revert
- [x] Public registration and application status; admin approve, reject, guardian resolution
- [x] Students, guardians, classes, enrolments, transfers
- [x] Schedule versions, slots, generated occurrences
- [x] Package plans, purchases, entitlements, makeup, move, skip
- [x] Attendance by admin and coach, corrections, status policy
- [x] Manual payment recording: amount, method, date, reference, notes, idempotent
- [x] WhatsApp payment confirmation text (copy only)
- [x] Quota reminder texts on the dashboard
- [x] Student videos by pasted YouTube link; parent viewing
- [x] Expenses, refunds, finance, attendance, and student reports
- [x] Training plans, coach portal, parent portal
- [x] Audit trail, about 70 test files
- [x] Dockerfile, compose with PostgreSQL, Supabase connection with TLS detection
- [x] Baseline security headers

## B. V1 tasks

### P0: blocks launch

| | Id | Task | Who | Req | Notes |
|---|---|---|---|---|---|
| [ ] | V1-01 | S3-compatible storage driver with local-folder fallback | ENG, QA | R-SEC-2 | Tech design 5.1. No storage exists today |
| [ ] | V1-02 | Payment proof: compress, signed upload, attach, view | UX, ENG, QA | R-PAY-1..6 | Depends on V1-01. The payments screen has no upload control today, although an earlier report says it does |
| [ ] | V1-02b | Amount input that accepts `150.000` and `150rb`, with preview | UX, ENG, QA | R-PAY-3 | |
| [ ] | V1-03 | "Buka WhatsApp" on every generated message; phone normalisation; contact log | UX, ENG, QA | R-WA-1..5 | Text generators exist. Guardian phone is `guardian_student_links.contact_phone` |
| [ ] | V1-03b | Message templates for registration approved, rejected, follow-up | UX, ENG | R-WA-2 | |
| [ ] | V1-04 | Landing page at `/`, server rendered and cached; remove hardcoded academy id | ENG, QA | R-PUB-1, R-OPS-1 | Today: client fetch on every visit, no `Cache-Control`, id hardcoded in 3 components |
| [ ] | V1-05 | Landing and coaches pages match `inspect/mockup.png` with real assets | UX, ENG | R-PUB-2, R-PUB-3 | Needs logo and photos from OWNER |
| [ ] | V1-05b | Metadata, Open Graph image, sitemap | ENG | R-PUB-5 | `robots.txt` exists |
| [ ] | V1-07 | Close review findings: training plan transaction and audit, strict mode, CSP nonce, HSTS | ENG, QA | R-SEC-1 | From `report/review-2026-11-07.md` |
| [ ] | V1-08 | Data consent and media consent at registration; privacy page | UX, ENG, QA, OWNER | R-REG-1..3 | No consent fields exist |
| [ ] | V1-10 | Admin UX pass on daily flows: payments, attendance, registrations, dashboard | UX, ENG | R-UX-3..5 | `AdminShell.tsx` is about 2,100 lines; split while redesigning |
| [ ] | V1-11 | Parent and coach portals at 360 px; states for loading, empty, error | UX, ENG, QA | R-UX-1, R-UX-2 | |
| [ ] | V1-13 | CI on GitHub Actions: lint, types, tests, PostgreSQL service | ENG | R-OPS-4 | No `.github` directory today |
| [ ] | V1-14 | Vercel preview deploy and verification list | ENG, QA, OWNER | R-OPS-1 | Tech design 10.2. Needs Vercel and Supabase accounts |
| [ ] | V1-15 | Nightly encrypted database backup and one restore drill | ENG, QA | R-SEC-5 | Supabase free has no usable backups |
| [ ] | V1-16 | `/api/health`, keep-alive ping, uptime monitor | ENG | R-OPS-3 | |
| [~] | V1-20 | Rate limit and honeypot on public register and application endpoints | ENG, QA | R-SEC-3 | Verify: tests named `registration-ip-trust` suggest some protection exists |

### P1: should ship in V1

| | Id | Task | Who | Req | Notes |
|---|---|---|---|---|---|
| [ ] | V1-06 | Gallery image upload through the storage driver; drop free-text `mediaKey` | UX, ENG, QA | R-PUB-6 | Also closes the medium finding on `<img src>` |
| [~] | V1-09 | Admin issues a temporary password, sends by WhatsApp link | UX, ENG, QA | R-ACC-1 | Verify: `auth/service.ts` mentions reset; no route exposes it |
| [ ] | V1-17 | Production Docker: compose with Caddy and TLS, standalone output, firewall notes | ENG, QA | R-OPS-2 | Current `Caddyfile` is a sandbox proxy, not usable |
| [ ] | V1-18 | Rename "Futsal Academy" leftovers: package name, compose names, cookie names, docs | ENG, OWNER | | Renaming cookies logs everyone out once; do it before launch |
| [ ] | V1-19 | Accept YouTube Shorts links; add unlisted guidance text | UX, ENG, QA | R-VID-2, R-VID-4 | DB check allows `watch?v=` and `youtu.be` only; needs a migration |
| [ ] | V1-21 | Payment methods QRIS and e-wallet as labels | ENG, QA, OWNER | R-PAY-7 | Only if decision 3 is yes |
| [ ] | V1-22 | Table pruning job: sessions, login attempts, idempotency records | ENG | | |
| [ ] | V1-23 | Fix stale docs: compose and docker guide still say Netlify is production | ENG | | `docker-compose.yml` header, `docs/docker-local.md` |

### P1: repository hygiene (V1-12, one task)

| | Item | Notes |
|---|---|---|
| [ ] | Untrack `tool-results/` (39 files), `worklog.md` (640 KB), `tsconfig.tsbuildinfo`, `.DS_Store` | Add to `.gitignore` |
| [ ] | Remove `prisma/schema.prisma` | SQLite template file; the app does not use Prisma |
| [ ] | Remove `examples/websocket/`, `mini-services/`, `download/` | Template leftovers |
| [ ] | Remove unused dependencies | No imports found in `src` for `z-ai-web-dev-sdk`, `next-intl`, `@mdxeditor/editor`; verify each, plus `react-syntax-highlighter`, `@reactuses/core`, `zustand`, `@tanstack/react-query` |
| [ ] | Decide on `netlify.toml` | Keep only if Netlify stays an option |
| [ ] | Add a short `CLAUDE.md` with the conventions from the engineer agent file | So every agent session starts with them |

### P2: nice to have

| | Id | Task | Who |
|---|---|---|---|
| [ ] | V1-24 | Database and storage usage shown on the admin dashboard | ENG |
| [ ] | V1-25 | One Playwright smoke test per role | QA |
| [ ] | V1-26 | Partial index for parent-visible training plans | ENG |
| [ ] | V1-27 | Parents upload their own payment proof into a review queue | UX, ENG, QA |

## C. Needed from the owner before work starts

- [ ] Answers to the 7 decisions in PRD section 9
- [ ] Logo (SVG), brand colours if different from the mockup, 10 to 20 real photos, coach names and bios
- [ ] Academy WhatsApp number, address, social links
- [ ] Domain name
- [ ] Accounts: GitHub repository access, Vercel, Supabase (two projects: staging, production)
- [ ] Consent and privacy wording approved

## D. Suggested order

1. Wave 1, no dependencies, can run in parallel: V1-12, V1-13, V1-01, V1-07, V1-04, and design specs for V1-02, V1-03, V1-05, V1-08, V1-10, V1-11.
2. Wave 2: V1-02, V1-03, V1-05, V1-08, V1-16, V1-20.
3. Wave 3: V1-10, V1-11, V1-06, V1-09, V1-19, V1-14, V1-15.
4. Wave 4: V1-17, V1-18, V1-22, V1-23, then full QA pass and owner sign-off on staging.

Tasks that touch money, auth, or migrations (V1-02, V1-07, V1-08, V1-09,
V1-21) should get a human look at the diff before merge, whatever model wrote
them.
