# Content fill task: populate the local dev database through the product

Read `docs/tasks/README.md` first (rules for every agent).

## Goal

Make the locally running site look and behave like an academy in use, so
every page has something to show and later QA passes can test real flows.
All data goes in **through the product's own API**, logged in as the right
role, exactly as the UI would do it. Every step that the product refuses or
cannot do is a finding for the fullstack engineer.

You do not fix anything. You do not edit `src/`, `migrations/`, `scripts/`,
or `tests/`. No direct SQL. No `db:seed`, `db:reset`, `db:migrate`.

## Where the content comes from

1. `docs/content/landing-content-brief.md`: use whatever the owner filled in.
2. `src/config/public-site.ts`: existing names (academy, programs).
3. Everything else is **sample data**. Keep it plainly fictional and easy to
   find later:
   - people: names start with `Contoh ` (for example `Contoh Budi Santoso`)
   - emails: `contoh+<something>@example.com`
   - phones: `0800000xxxx`
   - landing copy: realistic Indonesian text, but no invented prices,
     address, trophies, or testimonials. Where the page needs a fact you do
     not have, leave the field empty.
   - no photos of people, no third-party image URLs. If a field requires an
     image, leave it empty and report it.
   - videos: leave empty unless the brief gives a YouTube link.

## Setup

1. `bun run dev` in the background; wait for http://localhost:3001.
2. `bun run --bun scripts/qa-preflight.ts` must print `QA_PREFLIGHT_OK`.
3. Write a small Bun script **outside the repository** (in the system temp
   folder) and run it from the repository root so Bun loads `.env`. Read the
   logins from `process.env.QA_ADMIN_EMAIL` and so on; never print them.
4. API rules: log in with `POST /api/auth/login` (JSON `email`, `password`),
   keep the cookies; every `/api/admin|coach|parent/*` call needs
   `?academyId=00000000-0000-0000-0000-000000000001`; every write needs the
   header `X-CSRF-Token` from `GET /api/auth/csrf`. Read each route file and
   its Zod schema under `src/app/api/` and `src/lib/domain/` before calling
   it, so a 422 is the product's fault and not a wrong payload.
5. Check what already exists before creating (GET first). Running the task
   twice must not create duplicates.

## What to create, in order

| # | Content | As | Target |
|---|---|---|---|
| 1 | Landing page content: hero, about, programs, schedules, coaches list, contact fields the schema allows. Save as draft, then **publish**. | admin | `/api/public/landing` returns the published snapshot with a `versionNumber` above 0 |
| 2 | Classes | admin | Use the 2 that exist; add a third only if the config names three programs |
| 3 | Schedule for each class (schedule version and weekly slots), then generate session occurrences for the next 4 weeks | admin | `/api/admin/occurrences` is not empty |
| 4 | Package plans | admin | Use the 2 that exist; do not invent prices. If a plan has no price, report it |
| 5 | Public registrations through `/api/public/register`: 6 families | public | 6 pending registrations |
| 6 | Approve 4 registrations, reject 1 with a reason, leave 1 pending | admin | 4 new students with guardians |
| 7 | Enrol each new student in a class | admin | roster of each class is not empty |
| 8 | Give 3 students a package and record a payment for each; open the WhatsApp message text for one payment | admin | payments list and finance report show them |
| 9 | Assign the QA coach (`qa+coach@example.com`) to the classes or students so the coach portal has sessions | admin | `/api/coach/occurrences` is not empty |
| 10 | Mark attendance for one past or current session, if any exists | coach | attendance visible to admin and to the parent |
| 11 | Write a training plan for one upcoming session | coach | visible under the parent's plans |
| 12 | Two expenses in the current month | admin | expenses list and finance report |
| 13 | Gallery items and student videos | admin | only if they need no image upload; otherwise report |
| 14 | As the QA parent (`qa+parent@example.com`), read every child endpoint and confirm the data from steps 3 to 11 shows up for `QA-Siswa Uji` | parent | read only |

For each step, stop after two failed attempts with a correct payload and
record it as blocked. Do not work around a blocker with a different
endpoint. Continue with the steps that do not depend on it.

## Output

Write `docs/tasks/00-content-fill/report.md`:

```
# Content fill report
## Result per step (table: #, done | partly | blocked, what exists now with counts)
## Blockers for the fullstack engineer
### FILL-01: <title>
- Step:
- Request: method, path, payload shape (no passwords, no cookies)
- Response: status and body
- Why this blocks: what a real admin could not do
- Suspected location: file:line
## Friction (worked, but awkward or surprising for a real user)
## Records created (ids by type, so they can be found or removed later)
## Not attempted and why
```

Stop the dev server when you finish.
