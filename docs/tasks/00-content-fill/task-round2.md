# Content fill, round 2: finish the data so every flow runs end to end

Read `docs/tasks/README.md`, then `task.md` (round 1 rules still apply:
through the API only, read each route and schema first, no edits in the
repository), then `report.md` (what exists, with ids) and `fix-report.md`
(what was fixed).

## What changed since round 1

- Seeded class and package plan ids are now accepted.
- Coaches are assigned with `GET | POST | DELETE
  /api/admin/classes/<classId>/coaches`, body `{ "coachUserId": "…" }`.
  Assign **after** the class has enrolled students; assigning to an empty
  class stores nothing.
- The owner approved generated sample data, including amounts. This
  database is throwaway. Use round, plainly fictional figures:
  package payment Rp 1.000.000 or Rp 600.000 depending on the plan;
  expenses Rp 250.000 ("Contoh sewa lapangan") and Rp 150.000 ("Contoh
  air minum"). Sample schedule times, sample notes, and placeholder text
  are fine. People are still named `Contoh …`.

## Login limit

Login allows 5 attempts per email per 15 minutes and successful ones count.
Log in **once per role** at the top of one script, keep the three cookie
jars in memory, and do everything in that single run. If you must rerun,
save the cookies to a file in the temp folder and reuse them. On 429, wait
16 minutes; do not retry sooner.

## Steps

Check with GET before each create so a rerun makes no duplicates.

| # | Do | As | Confirm |
|---|---|---|---|
| 1 | Schedule version and weekly slots for Semangat and Membara (sample times on two weekdays each); add a second weekday slot to Advance | admin | |
| 2 | Generate sessions for all three classes covering **the past 2 weeks and the next 4 weeks**, if the API allows past dates; otherwise from today | admin | `/api/admin/occurrences` lists sessions for all three classes |
| 3 | Assign the QA coach to all three classes | admin | `/api/coach/occurrences` is not empty |
| 4 | Link the QA parent to nothing new; `QA-Siswa Uji` is already theirs and is in Semangat | | |
| 5 | Give a package to `QA-Siswa Uji` and to each of the 4 `Contoh` students (alternate the two plans) | admin | each student has a package with entitlements |
| 6 | Record a payment for each package with the sample amounts; fetch the WhatsApp message text for one | admin | payments list for this month shows 5; message text is Indonesian with the right amount in `Rp` format |
| 7 | Assign entitlements to sessions where the product expects it | admin | parent sees remaining sessions |
| 8 | Attendance as coach: for the most recent past session of each class (or today's), mark every student, mixing present, absent, and any other status the schema has | coach | admin attendance list and the parent attendance endpoint show them |
| 9 | Attendance as admin for one session (round 1 tests show admin attendance writes may return 403; record exactly what happens) | admin | |
| 10 | Training plan as coach for the next upcoming session of each class | coach | parent plans endpoint for `QA-Siswa Uji` shows the Semangat plan |
| 11 | Two expenses this month with the sample amounts | admin | finance report for this month shows income and expenses, totals add up |
| 12 | One student video with a YouTube link for `QA-Siswa Uji` (use `https://www.youtube.com/watch?v=aqz-KE-bpKQ`, Big Buck Bunny, as a neutral sample), as coach if allowed, otherwise admin; one landing video if the CMS has a video field | coach / admin | parent videos endpoint shows it |
| 13 | As the QA parent on `QA-Siswa Uji`: try one skip on an upcoming session, one move, and one makeup, following the route schemas | parent | each either succeeds or returns a clear rule-based refusal; record which |
| 14 | Parent read-through: dashboard, schedule, packages, attendance, reports, plans, videos for `QA-Siswa Uji` are all non-empty | parent | |
| 15 | Admin read-through: dashboard summary, quota reminders, the three reports | admin | numbers are consistent with what you created |
| 16 | Landing: add schedule rows to the CMS content matching the slots from step 1, then publish a new version. Leave contact and address empty | admin | `/api/public/landing` shows version 2 with schedules |

Two attempts per step with a correct payload, then record it as blocked and
continue.

## Output

Give the full report in your final message (the observer saves it), in the
format of `task.md`: result per step with counts, blockers `FILL-05`
onward with request, response, and suspected `file:line`, friction, record
ids, and what was not attempted.
