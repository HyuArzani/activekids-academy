# ActiveKids Academy: instructions for Copilot

Futsal academy management app. Next.js 16 App Router, React 19, Tailwind 4,
shadcn/ui, PostgreSQL (Supabase is used only as the database), own auth.

Read before non-trivial work: `docs/PRD.md`, `docs/technical-design.md`,
`docs/v1-gap-checklist.md`.

## Commands (Bun only, never npm, pnpm, or yarn)

| Purpose | Command |
|---|---|
| Install | `bun install --frozen-lockfile` |
| Dev server | `bun run dev` then open http://localhost:3001 |
| Lint | `bun run lint` |
| Types | `bunx tsc --noEmit` |
| Tests | see "Tests and the database" below |
| Migration status | `bun run db:migrate:status` |

## Tests and the database

`.env` points `DATABASE_URL` at a Supabase project. The test suite must run
on embedded PgLite, never on Supabase. Always clear both variables in the
same shell before running tests:

```powershell
$env:DATABASE_URL = ''; $env:TEST_DATABASE_URL = ''; bun test
```

If the test output shows a connection to a `supabase.com` host, stop
immediately and report it.

Never run `bun run db:seed`, `bun run db:reset`, `bun run db:migrate`, or
`scripts/seed-dashboard.ts` unless the user asks for it in that message.

## Code conventions

- Database access only through `DbClient` in `src/lib/db`. Raw parameterised
  SQL. No ORM. Never interpolate values into SQL strings.
- Schema changes are a new numbered file in `migrations/`. Never edit an
  existing migration (checksums are verified). No PostgreSQL extensions.
- Every API route uses `handleApiRequest` from `src/lib/api/handler.ts` with
  a role and academy id. Writes set `requireCsrf: true`. Bodies are validated
  with Zod through `parseBody`.
- Business rules live in `src/lib/domain/*`; routes stay thin. Mutations run
  in a transaction and call `writeAudit`. Every query is scoped by
  `academy_id`.
- Errors: throw `Err.*`; never return raw database errors to the client.
- New environment variables go into `src/lib/env.ts` and `.env.example`.
  Nothing secret in `NEXT_PUBLIC_*`.
- All user-facing text is Bahasa Indonesia. Money uses `formatRupiah`.
- The same build must run on Vercel serverless and in Docker: no local disk
  writes, no in-memory state shared between requests.

## Limits

- Do not read, print, or edit `.env` or `.env.docker` contents into chat,
  files, or commits. One exception: the QA prompt may read the lines of
  `.env` that start with `QA_` (test account logins) and use them to sign in.
- Do not commit, push, or deploy unless the user asks.
- Stay inside the task. Report unrelated problems instead of fixing them.
