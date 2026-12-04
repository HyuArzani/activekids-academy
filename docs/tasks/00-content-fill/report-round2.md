# Content fill report, round 2

Written by the observer from the agent's hand-back. Not independently
re-checked. Run through the product API on the dev database on 2026-12-04.

## Result per step

| # | Step | Result | What exists now |
|---|---|---|---|
| 1 | Schedules and slots | done | All three classes have 2 weekly slots |
| 2 | Sessions, past 2 weeks + next 4 | partly | 34 sessions, 2026-11-20 to 2027-01-02. Advance starts 2026-12-01 only (cannot generate before its schedule version date) |
| 3 | Coach assigned to all classes | done | Coach sees 25 sessions, all from 2026-12-05 |
| 5 | Packages for 5 students | done | Created by the payment route (see FILL-10) |
| 6 | Payments and WhatsApp text | partly | 5 payments: 3 x 1.000.000, 2 x 600.000. Message text is wrong (FILL-06) |
| 7 | Entitlements assigned | done | 32 of 32 |
| 8 | Coach attendance | blocked | FILL-05 |
| 9 | Admin attendance | blocked | FILL-05 |
| 10 | Training plans | done | 3 plans for 2026-12-05, visible to the parent |
| 11 | Expenses and finance report | done | Income 4.200.000, expenses 400.000, net 3.800.000 |
| 12 | Videos | done | 1 student video (sample YouTube link), 1 landing video |
| 13 | Parent skip, move, makeup | done | All three succeeded; a second skip was refused (1/1 used) |
| 14 | Parent read-through | partly | Everything filled except attendance and reports |
| 15 | Admin read-through | done | Numbers consistent; attendance report empty |
| 16 | Landing schedules, publish | done | Version 2 live with 6 schedule rows; contact and address empty |

## Blockers for the fullstack engineer

### FILL-05: no attendance can be recorded for any existing session (high)
- Sessions older than 7 days: 403 "Attendance is locked seven days after
  the occurrence; use Admin correction". The correction route needs an
  existing record, so a missed session can never be entered.
- Sessions within 7 days: 422 "Student was not enrolled in this class on
  the occurrence date", because enrolment starts on the approval date
  (2026-12-04) and every session with students is in the future.
- The coach list hides sessions before the enrolment date for the same
  reason.
- This also explains the three failing `admin-attendance` tests (403).
- Location: `src/lib/domain/attendance.ts:85-106, 180-182, 196-197`;
  `src/app/api/admin/attendance/[id]/correct/route.ts:26`;
  `src/lib/domain/coach-attendance.ts:23-35`
- Needs a decision: may an admin backdate an enrolment start, and may an
  admin create a missing record on a locked session?
- For the dev data: attendance becomes recordable from the first session
  on 2026-12-05 onward.

### FILL-06: WhatsApp payment message is wrong (high, parent-facing)
- Shows `Rp 1000000.00` instead of `Rp 1.000.000`.
- Session times are in UTC: a 15:00 WIB session is shown as 08:00.
- Location: `src/lib/domain/payments.ts:586` (`getUTCHours`), `:596` (raw
  numeric string).

### FILL-07: parent dashboard repeats the same upcoming session (medium)
- 8 rows for 2 real sessions: one row per entitlement, and the limit of 10
  is spent on duplicates.
- Location: `src/lib/domain/parent-portal.ts:146-157`

### FILL-08: session times disagree between endpoints (high)
- Admin and parent endpoints return Jakarta wall-clock time with a literal
  `Z` (`15:00:00Z`); the coach endpoint returns true UTC (`08:00:00Z`).
  Anything that parses the `Z` is 7 hours off.
- Location: `src/lib/domain/parent-portal.ts:148, 381-386, 487-488, 626`;
  `src/lib/domain/reports.ts:163`;
  `src/app/api/admin/classes/[id]/occurrences/route.ts:52-53`; the admin
  occurrences route.
- Fix direction: return real ISO UTC everywhere and format in the client
  with the Jakarta helper. Same root cause as the time half of FILL-06.

### FILL-09: academy is named "Futsal Academy Default" in the database (low)
- The public landing API and the WhatsApp message read `academies.name`;
  the site config says "ActiveKids Academy". There is no admin screen to
  rename the academy.

### FILL-10: a payment cannot be attached to an existing package (medium)
- `POST /api/admin/payments` always creates a new package. Selling a
  package first (`POST /api/admin/students/:id/packages`) and then
  recording the payment gives two packages, one unpaid. Submit and confirm
  payment functions exist in `src/lib/domain/payments.ts:52, 97` but no
  route calls them.
- Needs a decision on the intended flow.

## Friction

- Parent skip, move, and makeup need an `Idempotency-Key` header.
- Roster needs a `date` parameter; the attendance report needs `studentId`.
- Dashboard summary returns counts as strings.
- A class cannot have sessions before its schedule version date, and a new
  version must start after the previous one, so schedules cannot be
  backdated.

## Records created (round 2)

- Advance slot `d5274d73-8afb-4422-add9-20694b53d5bf`
- Sessions: Semangat 12, Membara 12, Advance 6 new
- Coach `d970a0e8-59c1-4da8-b45c-26d04bbaa320` assigned to three classes
- Payments: `1a8f74bb-254b-4fca-a85d-1c4946961bb5` (QA-Siswa Uji),
  `042734ce-ad50-46c3-b22e-c8a01c8da707`,
  `c4ee5574-23cc-4f1b-bfb0-3c5846e2e43d`,
  `dd95b940-69f0-4e66-b6d7-8d8fbb28ebaa`,
  `2f16de6a-1a69-4a60-980f-2d28241b3251`
- Plans: `15d247d5-0ffe-4a51-a508-1a996d8fea94`,
  `51f81ae0-c545-43bb-803a-d062381ced9c`,
  `6970d6b8-cd0f-41f4-a5a5-745da56b0a10`
- Expenses: `79006688-c5a6-4699-a732-22ec972f36ca`,
  `b815077c-b2ab-4704-b7db-ef6fb90f37a1`
- Videos: student `65bc1a77-1c30-4fdc-b522-305e65dd0239`, landing
  `4939e195-24e5-4e07-a48f-7a172227fd1a`
- Landing publication version 2 `21ffb179-4984-478a-9a9f-706a0a9adcc0`
- QA-Siswa Uji: one skip, one move, and one makeup used
