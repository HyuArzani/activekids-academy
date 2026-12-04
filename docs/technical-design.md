# ActiveKids Academy: Technical Design

Status: draft for owner review, 2026-12-04. Describes the code as it is at
commit `a23810e` and the changes V1 needs. Nothing here has been implemented
or run as part of writing this document.

Related: [PRD](./PRD.md), [V1 gap checklist](./v1-gap-checklist.md),
[V2 roadmap](./v2-roadmap.md), [deployment guide](./deployment.md).

Plan limits and prices quoted below are from memory of the providers'
published plans. **Check each provider's pricing page before launch**; these
change without notice.

## 1. Design principles

1. **Cheapest thing that is safe.** Free plans first, one small VPS next.
   No paid service enters the stack without being listed in section 11.
2. **One build, two hosts.** The same commit runs on Vercel serverless and in
   the Docker image. Code must not rely on local disk, a long-lived process,
   or memory shared between requests.
3. **Portable by interface.** Database behind `DbClient` (exists). Files
   behind an S3-compatible storage driver (new). Scheduled work behind plain
   HTTP endpoints that any scheduler can call (new, V2).
4. **Manual first.** V1 automates nothing that sends, posts, or charges.

## 2. Current architecture

```
Browser
  |  HTTPS
Next.js 16 App Router (React 19, Tailwind 4, shadcn/ui), Bun toolchain
  |- src/app/**/page.tsx        thin pages, mostly client components
  |- src/app/api/**/route.ts    about 80 route handlers
  |    '- handleApiRequest      session -> role -> academy -> CSRF -> handler
  |- src/lib/domain/*           business rules, raw parameterised SQL
  |- src/lib/auth/*             Argon2id, hashed session tokens, CSRF, rate limit
  |- src/lib/audit/writer.ts    audit_events
  '- src/lib/db/*               DbClient: PgAdapter (pg) or PgLite (dev, tests)
        |
PostgreSQL: Supabase (session pooler) or the compose `db` service
```

Facts that shape the design:

- Supabase is used **only as PostgreSQL**. No Supabase Auth, no Supabase
  client keys, no row level security. All authorisation is in the app.
- 18 forward-only SQL migrations, no extensions, checksummed runner.
- About 32 database tables. Every domain query is scoped by `academy_id`.
- About 70 test files (unit, component, API integration, real-PostgreSQL
  concurrency tests) run with `bun test`.
- There is **no file storage**. `payments.evidence_url`, `evidence_meta`, and
  `gallery_items.media_key` are reserved columns with nothing behind them.
- The landing page is a client component that fetches
  `/api/public/landing` on every visit with no caching.
- `/` redirects to `/domain`. The default academy id is hardcoded in three
  public components.
- Leftovers from the project template are still in the repository; see the
  checklist, task V1-12.

## 3. Target architecture for V1

```
                      +-----------------------------+
 Visitor / Parent --> |  Vercel (pilot)             |
 Coach / Admin        |  or VPS: Caddy -> app image |
                      +--------------+--------------+
                                     |
              +----------------------+----------------------+
              |                                             |
   PostgreSQL (Supabase free)              S3-compatible object storage
   later: Postgres on the VPS              (Supabase Storage free, private bucket)
                                           later: Cloudflare R2 or MinIO on the VPS

 Browser -> wa.me links (WhatsApp)         Browser -> YouTube embeds (nocookie)
 GitHub Actions: CI, nightly pg_dump, keep-alive ping
```

New in V1: the storage driver, signed upload and download, server-rendered
cached landing page, `wa.me` links, consent fields, CI, backups.

## 4. Data model changes for V1

All as new migration files, additive, no extensions.

| Migration | Change |
|---|---|
| `0019_payment_evidence` | `payments.evidence_key text` (storage key). Keep `evidence_meta jsonb` for `{contentType, sizeBytes, width, height}`. Leave `evidence_url` unused |
| `0020_contact_log` | `contact_log(id, academy_id, student_id, guardian_user_id, template, channel, opened_by, opened_at)` for R-WA-5 |
| `0021_consent` | On `registration_applications` and `students`: `data_consent_at timestamptz`, `media_consent boolean`, `media_consent_at timestamptz` |
| `0022_payment_methods` | Only if the owner says yes to decision 3: widen the `payment_method` check to include `qris`, `ewallet` |
| `0023_retention_indexes` | Index to support pruning `login_attempts` and old `sessions` |

Phone numbers: normalise to `62...` in the domain layer on write. Existing
rows are normalised by a one-off script, not by a migration.

## 5. File storage

### 5.1 Driver

One driver speaking the S3 API, because Supabase Storage, Cloudflare R2,
MinIO, and AWS S3 all accept it. Moving hosts changes environment variables
only.

```
src/lib/storage/index.ts
  createUploadUrl(key, contentType, maxBytes, expiresSec) -> { url, headers }
  createDownloadUrl(key, expiresSec) -> url
  head(key) -> { sizeBytes, contentType } | null
  remove(key)
```

Implementation note: sign requests with a small SigV4 helper such as
`aws4fetch` rather than the full AWS SDK, to keep the serverless bundle small.
It must run on both the Node runtime (Vercel) and Bun (Docker).

New environment variables (server only, added to `src/lib/env.ts`):
`S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`,
`S3_SECRET_ACCESS_KEY`, `S3_FORCE_PATH_STYLE`.
When unset in development, a local-folder driver is used so the app still
runs with zero services.

### 5.2 Upload flow (payment proof)

```
1. Browser: pick or shoot photo -> resize to max 1600 px long edge,
   re-encode JPEG or WebP at about 0.8 quality (canvas). Target under 400 KB.
2. POST /api/admin/uploads/sign { purpose: "payment-evidence", contentType, sizeBytes }
   -> auth admin + CSRF, validate type and size,
   -> key = academies/{academyId}/payments/{uuid}.{ext}
   -> returns signed PUT url valid 5 minutes
3. Browser PUTs the file straight to storage (never through the app server).
4. POST /api/admin/payments  { ...existing fields, evidenceKey }
   -> server head(key): exists, size within limit, type allowed,
      key prefix matches this academy
   -> existing serializable transaction stores evidence_key + evidence_meta
5. GET /api/admin/payments/{id}/evidence
   -> auth admin of the same academy -> 302 to signed GET url valid 5 minutes
```

Why direct upload: Vercel caps request bodies at about 4.5 MB and bills
function time; direct upload costs nothing on the app side and works the same
on a VPS.

Rules:
- Bucket is private. No public URLs, ever.
- Keys contain a random UUID, never a name or sequential id.
- Allowed types: `image/jpeg`, `image/png`, `image/webp`. Hard limit 5 MB.
- Re-encoding in the browser strips EXIF (location) as a side effect; keep it.
- Orphans (signed but never attached) are removed by a weekly cleanup that
  lists keys older than 24 hours with no database reference.
- CSP `connect-src` and `img-src` gain the storage host, and only that host.

The same driver serves gallery uploads (V1-06) under
`academies/{academyId}/gallery/`. Published gallery images may be served
through `next/image` from signed URLs, or from a second, public bucket; pick
the public bucket for cacheability.

### 5.3 Capacity

At 400 KB per proof, 1 GB holds about 2,500 proofs. With 300 students paying
monthly that is about 8 months before the Supabase free storage limit, less
with gallery images. Plan the move to Cloudflare R2 (10 GB free, no egress
fee) as the first paid-plan avoidance step; it is an environment change plus
a one-time copy.

## 6. WhatsApp in V1

No API, no cost. A link builder:

```
https://wa.me/{phone in 62... digits}?text={encodeURIComponent(message)}
```

- Messages are produced on the server by the existing generators
  (`generatePaymentConfirmationMessage`, quota reminder builders) plus new
  ones for registration outcomes and temporary passwords.
- Keep messages under about 1,000 characters so the URL stays safe on all
  phones.
- Opening the link writes one `contact_log` row. The UI wording is
  "dibuka di WhatsApp", not "terkirim".
- Templates live in one module (`src/lib/domain/messages.ts`) so V2 can reuse
  the same text for the WhatsApp Cloud API templates.

## 7. Videos in V1

Unchanged: staff upload to YouTube by hand and paste the link. Embeds use
`youtube-nocookie.com` with lazy loading (already done). Small changes:
accept Shorts URLs, and show the unlisted guidance from R-VID-2.

YouTube hosting is the largest cost saving in the whole design: video storage
and bandwidth are the most expensive things this product could otherwise
need. Do not store video files in V1.

## 8. Performance and cost controls

| Control | Detail |
|---|---|
| Landing page | Server component at `/`, reads the published snapshot, `revalidate` of 1 hour, and `revalidateTag` when the admin publishes. Result: near zero database reads for public traffic |
| `/api/public/landing` | If kept, `Cache-Control: public, s-maxage=300, stale-while-revalidate=86400` |
| Images | `next/image` with explicit sizes; real photos pre-compressed to WebP, hero under 200 KB. Vercel's image optimisation has a monthly free quota; avoid optimising remote Unsplash or YouTube thumbnails through it |
| Database connections | Vercel: `DB_POOL_MAX=1`. Test Supabase's transaction pooler (port 6543) on staging; the session pooler has a small fixed client limit that a traffic burst on serverless can exhaust. The README currently advises the session pooler, which is right for local use and for Docker |
| Lists | Every list endpoint has a `LIMIT` and pagination |
| Table growth | Prune `login_attempts` (already lazy), expired `sessions`, and `entitlement_idempotency_records` on a schedule. Keep `audit_events` |
| Bundle | `AdminShell.tsx` is about 2,100 lines in one client component; split per section with dynamic import so parents and visitors never download admin code |
| Unused dependencies | Remove template leftovers (checklist V1-12) to shrink install and build time |

## 9. Security

### 9.1 Already solid
Argon2id passwords; session tokens stored hashed with rotation and sliding
plus absolute expiry; HMAC double-submit CSRF; DB-backed login rate limit;
parameterised SQL everywhere; academy isolation in every query; safe error
mapping; baseline security headers; non-root Docker user.

### 9.2 To do in V1

| Item | Action |
|---|---|
| Gallery `mediaKey` rendered as `<img src>` with no scheme check | Replaced by storage keys (V1-06); reject anything that is not a key |
| Training plan upsert outside a transaction, no audit | Wrap in the serializable transaction helper and write audit |
| `reactStrictMode: false` | Turn on, fix what it reveals |
| CSP has `'unsafe-inline'` and `'unsafe-eval'` in `script-src` | Move to nonce-based CSP in production; keep eval only in development |
| No HSTS header | Add `Strict-Transport-Security` in production |
| Public endpoints | Confirm rate limiting on `/api/public/register` and `/api/public/application`; add a honeypot field to the form |
| Uploads | Section 5.2 rules |
| `.env.docker` | Not tracked and not in git history (checked). The review file still lists it as open; if the password in it was ever used on a reachable database, rotate it anyway |
| Secrets | Separate values per environment; rotate `SESSION_SECRET` and `CSRF_SECRET` at launch |
| Children's data (UU PDP) | Consent fields, privacy notice, no child data on public pages without media consent, document who can access what |
| Dependency updates | Enable Dependabot or Renovate (free) |

### 9.3 Roles and data access

| Data | Admin | Coach | Parent | Public |
|---|---|---|---|---|
| Students in academy | All | Assigned only | Own children | None |
| Payments and proofs | All | None | Own, read only (proof: no in V1) | None |
| Videos of a student | All | Assigned students | Own children, published only | None |
| Landing content | Edit and publish | None | None | Published snapshot |

## 10. Deployment

### 10.1 Stages

| Stage | When | Stack | Cost per month |
|---|---|---|---|
| 0. Pilot | Now | Vercel Hobby + Supabase free (database and storage) + GitHub Actions | Rp 0, plus domain |
| 1. Launch | Taking real fees | Small VPS (1 to 2 vCPU, 2 GB RAM) running the Docker image behind Caddy; Supabase free still holds the database and storage | About US$4 to 6 |
| 2. Outgrown free database or storage | Triggers in 10.3 | Same VPS also runs PostgreSQL in compose; files on Cloudflare R2 free tier or MinIO | Same VPS, maybe one size up |
| 3. Busy | Several academies or the league site with public traffic | Bigger VPS or two, managed database if the owner prefers not to operate one | US$15 to 40 |

Why stage 1 is a VPS and not Vercel Pro: Vercel's Hobby plan terms restrict it
to non-commercial use, and Pro is about US$20 per user per month. A VPS is
cheaper, already supported by the repository's Dockerfile, and V2's
scheduled jobs and media work need a long-running host anyway. Staying on
Vercel Pro is a valid choice if the owner prefers zero server maintenance.

### 10.2 Vercel specifics to verify on a preview deploy (V1-14)

1. Build with Bun (`bun.lock` is detected) succeeds, and the functions run
   correctly on Vercel's Node runtime even though local scripts force Bun.
2. `@node-rs/argon2` (native binary) loads in the function.
3. PgLite files are not bundled into functions (they are large and unused in
   production).
4. Pooler mode and `DB_POOL_MAX=1` hold under a small load test.
5. Region set close to the Supabase region (Singapore for Indonesian users).
6. Migrations are run from a developer machine or CI with the production
   `DATABASE_URL`, never during the Vercel build.

### 10.3 Triggers to move up a stage

| Signal | Limit as I recall it | Move |
|---|---|---|
| Supabase database size | 500 MB on free | Stage 2 |
| Supabase storage | 1 GB on free | R2 (still free) |
| Supabase project paused | Free projects pause after about a week with no activity | Keep-alive ping; a live academy will not hit this |
| Supabase egress | About 5 GB per month on free | R2 for files |
| Vercel usage warnings or commercial launch | Hobby terms | Stage 1 |
| Need for cron more often than daily, or background workers | Hobby cron is daily at best | Stage 1 |

### 10.4 VPS layout (stage 1 and 2)

```
docker-compose.prod.yml
  caddy     automatic HTTPS, reverse proxy, compression, static cache headers
  app       the existing image; run `next build` with output "standalone"
            to shrink it (today the image carries the whole node_modules)
  db        stage 2 only: postgres:16 with a named volume, bound to localhost
  backup    stage 2 only: nightly pg_dump to object storage
```

Needed changes: a production compose file with Caddy and TLS (the current
`Caddyfile` is a sandbox proxy on port 81 and is not usable), a
`/api/health` endpoint for health checks, `output: "standalone"` behind an
environment flag so Vercel is unaffected, and a firewall allowing only ports
22, 80, and 443. Unattended security upgrades on the host.

### 10.5 Moving from Supabase to Postgres on the VPS

`pg_dump` from Supabase, restore into the compose database, change
`DATABASE_URL`, raise `DB_POOL_MAX` to 5 to 10, restart. The schema uses no
Supabase features, so this is a plain dump and restore. Rehearse once on
staging.

## 11. Operations

| Need | Free solution |
|---|---|
| CI | GitHub Actions: `bun install --frozen-lockfile`, lint, `tsc --noEmit`, `bun test`. Add a PostgreSQL service container for the `tests/integration/pg` suite |
| Backups | Supabase free has no usable backups. Nightly GitHub Actions job: `pg_dump`, encrypt with a key stored as a secret, upload to a private bucket, keep 14 daily and 6 monthly. Restore drill before launch |
| Keep-alive | Daily scheduled request to `/api/health` that runs `SELECT 1` |
| Uptime | A free uptime monitor on `/api/health`, alerts to the owner's WhatsApp or email |
| Errors | Host logs in the pilot. Add an error tracker's free tier at launch |
| Usage watch | Monthly check of Supabase database size, storage, and egress, and of Vercel usage; show database and storage size on the admin dashboard in V1.1 |
| Environments | `production` and `staging` as two Supabase projects (free allows two) |

## 12. Testing strategy

- Domain rules: integration tests against PgLite (existing pattern).
- Concurrency and idempotency: real PostgreSQL tests (existing `tests/integration/pg`).
- API: for every route, tests for no session, wrong role, other academy,
  missing CSRF (existing pattern in `_auth-helpers.ts`).
- Storage: driver tested against the local-folder driver and, in CI, a MinIO
  service container.
- UI: existing component tests check language and accessibility attributes.
  Add one browser-level smoke test per role (Playwright) in V1.1; do not block
  V1 on it.

## 13. Risks

| Risk | Likelihood | Effect | Mitigation |
|---|---|---|---|
| Vercel Hobby terms enforced | Medium | Site suspended | Stage 1 VPS path ready before taking fees |
| Supabase free project paused or limited | Low once live | Outage | Keep-alive, usage watch, tested backup |
| Serverless connection exhaustion | Medium on bursts | Errors on login | Pool of 1, test transaction pooler, cache public pages |
| Proof photos leak | Low | Serious, personal financial data | Private bucket, signed links, authz tests |
| Lost data with no backup | Low | Severe | Nightly dump plus restore drill |
| Unlisted YouTube links shared | Medium | Children's videos seen by others | Consent, guidance text, parents informed |
| Bun on Vercel behaves differently from Docker | Medium | Deploy-only bugs | Preview deploy checklist 10.2, CI on both paths |
| Cheapest model for agents writes subtle bugs in money or auth code | Medium | Wrong balances, access holes | QA gate, human review on flagged tasks, see team workflow |

## 14. V2 hooks to leave in V1

Cheap now, expensive later:

1. Message templates in one module (section 6).
2. `contact_log.channel` column, so API-sent messages fit the same table.
3. Storage driver with a `purpose` in the key path.
4. Media consent stored per student.
5. A `/api/internal/*` namespace protected by a shared secret header, ready
   for scheduled jobs, with no endpoints in it yet.
