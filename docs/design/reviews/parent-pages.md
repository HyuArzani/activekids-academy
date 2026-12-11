# Design review: parent pages

Pass 2 of the work loop. Reviewed from code only (JSX, Tailwind classes,
`globals.css`, the parent API route files, and the domain code they call).
Nothing was rendered, so pixel layout, keyboard height, focus visibility and
real tap sizes are "not covered", not pass. Tap sizes below are computed from
Tailwind height classes (1 rem = 16 px). Line numbers refer to the current
working tree on branch `qa-loop/parent-pages`. Findings do not repeat
`docs/design/reviews/public-pages.md`; where the same mechanism appears there
it is cross-referenced by its id.

## Verdict

Not yet good enough to give to parents. The structure is sound (child picker,
tab content, Radix dialogs with a focus trap, shared loading/error/empty helper,
idempotent actions), and most labels are already Indonesian. But six things
block a parent from finishing or trusting a job: the skip, move and makeup
confirmations hide the session date and the quota cost; a refused move or makeup
is reported as a generic "no access" message; every session time is shown 7
hours late (FILL-08); the move and makeup dialogs can run off a 360 px screen;
and a session expiry drops the parent on the public marketing page with no
message. Fix PAR-UX-01 to PAR-UX-06 before sign-off; the medium items can follow
in the fix round.

Findings: 6 high, 9 medium, 0 low.

## Flow walk-through

Baseline for every child job: cold login is 3 taps (email field, password
field, "Masuk", `src/components/auth/AuthShell.tsx:369-393`) plus typing. After
login the overview loads with the child cards first (`ParentPortal.tsx:318-339`).
Child tabs live only in the hamburger drawer below 1024 px
(`DashboardLayout.tsx:130`, `:134-152`), so every tab costs one extra tap to
open the drawer.

1. Next session. Login (3 taps), then scroll past the sticky 72 px header
   (`DashboardLayout.tsx:155`) and two child cards. "Sesi Mendatang"
   (`ParentPortal.tsx:342-367`) is combined across children, shows the date
   and a time with no WIB and no day name (`:351-360`), and the time is 7 hours
   late (PAR-UX-04). Friction: the card disappears when there are no sessions
   (`:342`), so the parent cannot tell "none planned" from "broken".
2. Sessions left and when the package ends. Login (3), then the "Paket Aktif"
   card (`ParentPortal.tsx:391-410`) shows "N sesi aktif" only. There is no end
   date anywhere in the parent API (`parent-portal.ts:586-595` maps count,
   status and purchase date only). Full detail: child card (1), drawer (1),
   "Paket" (1) = 6 taps from cold login. "Aktif: N" is ambiguous
   (`ChildPackages.tsx:76`).
3. Skip the next session. Login (3), child card (1), schedule tab opens by
   default (`ParentPortal.tsx:288`), "Lewati" on the row (1)
   (`ChildSchedule.tsx:130-137`), optional reason, "Lewati sesi" (1)
   (`SkipActionDialog.tsx:233-241`) = 6 taps. Friction: the dialog names the
   class but not the date (`:180-183`); no remaining allowance is shown; the
   success state closes itself after 0.6 s (`:121-126`); the body of the success
   response is ignored (`:118-119`); no line says whether it can be undone.
4. Move a session. Login (3), child (1), "Pindahkan" (1), pick a row (1),
   "Pindahkan sesi" (1) = 7 taps. Friction: the current session and the
   from-to line are good (`MoveActionDialog.tsx:272-276`, `:338-344`), but the
   quota `moveCountRemaining` is returned and unused (`:40-41`, `:199`), the
   dialog has no scroll (PAR-UX-05), and a locked session is reported as
   "no access" (PAR-UX-02).
5. Book a makeup. Login (3), child (1), "Jadwalkan Makeup" (1, only on skipped
   or awaiting entries, `ChildSchedule.tsx:143-152`), pick (1), confirm (1) = 7
   taps. Friction: no reason is shown when the button is absent (PAR-UX-03);
   the dialog prints the raw status (`MakeupActionDialog.tsx:267`).
6. Attendance history. Login (3), child (1), drawer (1), "Kehadiran" (1) = 6
   taps. Friction: the drawer; raw "Kehadiran: present" on the schedule
   (`ChildSchedule.tsx:116`).
7. Latest report. Login (3), child (1), drawer (1), "Laporan" (1) = 6 taps.
   The overview "Laporan Tersedia" block lists names but is not tappable
   (`ParentPortal.tsx:413-429`), so it is a dead end. All reports render
   expanded (`ChildReports.tsx:48-69`).
8. Latest video. Login (3), child (1), drawer (1), "Video" (1) = 6 taps. Every
   embed starts loading when the list renders (`ChildVideos.tsx:77-87`).
   Whether the newest video comes first is not verified (API not read).
9. Two or more children. Switch from overview in 1 tap. From a child view,
   drawer (1) and the other child's name (1) = 2 taps (`ParentPortal.tsx:185-188`,
   nav group "Anak" at `:141-150`). Whose data: the child name is the page h1
   (`ParentPortal.tsx:201`) and is repeated as an h2 (`:215`). Clear enough on
   a child view. The academy switch shows "Akademi" plus an 8-character ID
   (`ParentPortal.tsx:170`, `:177`), which tells a parent nothing.
10. Logout. Drawer (1) and "Keluar" (1) = 2 taps, then the public landing page
    (`AuthShell.tsx:208-211`).
11. Session expiry. Any 401 calls `handleSessionExpired`, which shows the
    public landing page with no message (`AuthShell.tsx:217-222`;
    `ParentPortal.tsx:86-89`). Login is then in the public menu (PUB-UX-04).
12. First login with a temporary password. Login (3), then the forced change
    card (`AuthShell.tsx:411-421`): current password, new password,
    "Ubah Kata Sandi" (3 taps). No hint about where the temporary password
    comes from, no way out, and no confirmation, because the success message is
    never shown before the dashboard replaces the card (`:262-264`).

## Findings

### PAR-UX-01: Skip, move and makeup confirmations hide the date and the quota cost, and the success state vanishes
- Severity: high (a parent spends a limited skip or move without seeing what it costs or what changed)
- Where: `src/components/parent/SkipActionDialog.tsx:179-184` (title and
  description show the class only), `:118-126` (success body ignored, closes
  after 600 ms), `:233-241` (confirm label); `src/components/parent/MoveActionDialog.tsx:40-41`
  (`moveCountRemaining` typed, not shown), `:196-203` (auto-close), `:380-386`;
  `src/components/parent/MakeupActionDialog.tsx:192-198` (auto-close), `:389`
- Problem: The skip dialog never names the date or time, so the parent confirms
  a skip for an unnamed session. The skip allowance and the move allowance are
  not shown before the tap. The success state lasts 0.6 s and never reports the
  remaining allowance, although the skip response includes
  `skipAllowanceRemaining` (`src/lib/domain/entitlements.ts:229-230`,
  `:1262-1263`) and the move response includes `moveCountRemaining`
  (`src/lib/domain/entitlements.ts:1176`). Nothing says the change cannot be
  undone from the app; no undo route exists in `src/app/api/parent/` (verified
  by listing the directory).
- Recommended change:
  - Skip dialog description (`SkipActionDialog.tsx:181-183`): when
    `occurrenceDate && startAt`, show `{weekday}, {date} pukul {time} WIB` on one
    line and `{className}` on the next (weekday: add `weekday: "long"` to the
    id-ID formatter in `format.ts:26-31` as a new helper; not run, so the engineer
    checks the output).
  - Add body text above the footer in all three dialogs:
    - Skip: "Lewati sesi belum bisa dibatalkan dari aplikasi." plus, when the
      allowance numbers are available from the API (Needs owner), "Sisa kesempatan
      lewati: {skipAllowanceRemaining}."
    - Move and makeup: the rule line from PAR-UX-03.
  - Success: remove the `setTimeout` auto-close (`SkipActionDialog.tsx:121-126`,
    `MoveActionDialog.tsx:198-200`, `MakeupActionDialog.tsx:194-196`). Keep the
    dialog open with an outline "Tutup" button. Copy:
    - Skip: "Sesi sudah dilewati. Sisa kesempatan lewati: {skipAllowanceRemaining}."
    - Move: "Sesi sudah dipindahkan ke {date} pukul {time} WIB."
    - Makeup: "Makeup sudah dijadwalkan pada {date} pukul {time} WIB."
  - Read the success body (`SkipActionDialog.tsx:118-119`) into a typed result.
  - Confirm label for skip: "Ya, lewati sesi" (`:239`). Keep "Pindahkan sesi" and
    "Jadwalkan makeup".

### PAR-UX-02: A refused move or makeup is reported as "no access", and the English messages stay
- Severity: high (a parent is told the wrong thing, so cannot tell why the action failed)
- Where: `src/components/parent/MoveActionDialog.tsx:228-229` and
  `src/components/parent/MakeupActionDialog.tsx:218-219` (every 403 becomes
  "Anda tidak memiliki akses ke aksi ini."), `SkipActionDialog.tsx:138`,
  `:140`, `:142`, `:144`, `:147`, `:149`, `:151`, `:153` (English text);
  server side: `src/lib/domain/entitlements.ts:1095-1097` and `:1250-1252`
  (locked history, 403 "Scheduling history is locked seven days after the
  occurrence."), `:1100-1102` (past destination, 409 `past_occurrence`, already
  mapped at `MoveActionDialog.tsx:216-217`)
- Problem: Locking after seven days is a real rule, but a parent who taps a
  past session sees a message about access rights. The English skip messages
  break R-UX-5. The UI discards the server message, and the server 403 carries no
  detail code, so the client cannot tell a lock from a role error.
- Recommended change:
  - Add `detail: "history_locked"` to the 403 in the domain code (owner of the
    API; small change in `entitlements.ts:1096` and `:1251`), then in the three
    dialogs map it to: "Sesi ini sudah terkunci. Perubahan jadwal ditutup 7 hari
    setelah tanggal sesi."
  - Keep the generic 403 fallback as "Aksi ini belum bisa dilakukan. Muat ulang
    jadwal, lalu coba lagi."
  - Replace the skip messages (`SkipActionDialog.tsx:138-153`) with:
    - `skip_allowance_exceeded`: "Batas lewati untuk paket ini sudah terpakai."
    - `invalid_status`: "Sesi ini sudah tidak aktif. Muat ulang jadwal."
    - `no_assignment`: "Sesi ini belum punya jadwal. Muat ulang jadwal."
    - `idempotency_key_reuse`: "Permintaan bentrok dengan permintaan sebelumnya. Silakan coba lagi."
    - `retryable` (`:147`): "Server sedang sibuk. Silakan coba lagi."
    - 403 (`:149`): as above. 404 (`:151`): "Data sesi tidak ditemukan. Muat ulang jadwal."
    - 422 (`:153`): "Permintaan tidak valid. Silakan coba lagi."

### PAR-UX-03: Rules are never stated before the tap, and missing buttons give no reason
- Severity: high (the parent cannot tell why a session cannot be skipped, moved or made up, and the rules that apply are in the code only)
- Where: `src/components/parent/ChildSchedule.tsx:81-84` (skip and move only
  when status active, occurrence assigned, and not past), `:89-91` (makeup only
  when skipped or awaiting), `:120` and `:143` (no else branch, so nothing is
  rendered), `:106` ("Selesai" is the only past note); rules in code:
  `src/lib/domain/entitlements.ts:168-180` (one skip per package, from
  `skip_allowance`), `:1139-1141` and `src/lib/env.ts:67` (move limit per
  session, default 2), `:1099-1102` (move destination must not have started),
  `src/lib/domain/attendance-policy.ts:7` and `entitlements.ts:1095-1097`
  (history locked seven days after the session date)
- Problem: A row with no buttons looks broken. A parent who wants to skip a
  session that has started gets no explanation. The rules are the server's
  rules, so the UI must state them in plain words before the tap.
- Recommended change: under each row in `ChildSchedule.tsx`, add one muted line
  (`text-xs text-muted-foreground`) chosen by state:
  - Future, active, assigned: "Bisa dilewati satu kali per paket. Bisa dipindahkan ke sesi lain yang belum dimulai."
  - Past, active: "Sesi sudah dimulai atau selesai, jadwal tidak bisa diubah."
  - Active, no assignment (`ChildSchedule.tsx:81-84`): "Sesi ini belum dijadwalkan. Muat ulang jadwal nanti."
  - Skipped or awaiting makeup: "Sesi ini dilewati. Jadwalkan makeup untuk menggantinya."
  - Use the wording "sudah dimulai" (not "lewat") because the server checks start time.
  - Limits such as "maksimal 2 kali pindah" need API fields (Needs owner); do not hard-code the default of 2.

### PAR-UX-04: Session times are shown 7 hours late (FILL-08), and "past" is computed from the same wrong value
- Severity: high (the parent is shown something wrong: a 09.00 session reads 16.00, and a session that has started is still offered for skip)
- Where: `src/lib/parent-ui/format.ts:21-38` (`new Date(iso)` then Asia/Jakarta
  formatting), `:41-46` (`isPastSession`, line 45); callers:
  `src/components/parent/ChildSchedule.tsx:75-76`, `:111-112`;
  `src/components/parent/ParentPortal.tsx:351-360`;
  `src/components/parent/ChildAttendance.tsx:50`;
  `src/components/parent/MoveActionDialog.tsx:251`, `:274`, `:312`, `:342`;
  `src/components/parent/MakeupActionDialog.tsx:242`, `:271`, `:311`, `:347`.
  Source: `src/lib/domain/parent-portal.ts:148`, `:381`, `:386`, `:487-488`, `:626`
  (`to_char(... AT TIME ZONE 'Asia/Jakarta', '...Z')`)
- Problem: The API writes Jakarta wall-clock time with a literal `Z`. The
  formatter reads the `Z` as UTC and then shifts by +7 h, so a 09.00 session shows
  16.00. `isPastSession` uses the same instant, so `canSkip` (`ChildSchedule.tsx:81-84`)
  can offer skip and move for a session that started an hour ago.
- Recommended change: fix at the source, not in the UI. The API should emit the
  offset (`+07:00`) instead of `Z` in the `to_char` format at the five lines above,
  and `formatDateTime` then works unchanged. Do not parse the `Z` in the UI, because
  a second fix will double-shift. Until the API is fixed, the QA note stays open.
  In the UI, show the zone label once the value is right: time as `{time} WIB`
  (for example "09.00 WIB"; id-ID output not run, so the engineer confirms the
  separator).

### PAR-UX-05: Move and makeup dialogs can run off a 360 px screen, and the skip dialog opens the keyboard
- Severity: high (on a small phone the confirm button can be off-screen and out of reach, so the job cannot be finished)
- Where: `src/components/parent/MoveActionDialog.tsx:257` (`sm:max-w-lg`, no
  height limit, footer at `:377-388`), `MakeupActionDialog.tsx:248` and
  `:382-392`, `src/components/ui/dialog.tsx:63` (`DialogContent` has no
  `max-h` or `overflow-y-auto`, and is centred with `top-[50%]`),
  `dialog.tsx:98` (footer is not sticky), `SkipActionDialog.tsx:193-203` (the
  textarea is the first focusable control, so the Radix dialog focuses it on open)
- Problem: The move dialog lists every eligible session (`:305-333`) with no
  height limit. On 360 x 640 the centred dialog is taller than the viewport and
  cannot scroll, so the footer can be cut off. On open, the skip dialog focuses the
  textarea by default (code-based expectation; not run), which brings up the
  keyboard over the buttons.
- Recommended change:
  - In `src/components/ui/dialog.tsx:63`, keep the shared class but add the parent
    dialogs' own class: `max-h-[calc(100dvh-2rem)] overflow-y-auto` on
    `DialogContent` in the three parent dialogs (`MoveActionDialog.tsx:257`,
    `MakeupActionDialog.tsx:248`, `SkipActionDialog.tsx:177`).
  - Make the footer stay visible in the move and makeup dialogs:
    `DialogFooter className="sticky bottom-0 bg-background pt-2"` (`MoveActionDialog.tsx:378`,
    `MakeupActionDialog.tsx:383`).
  - In `SkipActionDialog.tsx:177`, add `onOpenAutoFocus={(e) => e.preventDefault()}`
    so the keyboard does not open on load; the parent taps the textarea when wanted.
  - Verify on a 360 x 640 device with the keyboard open (Not covered).

### PAR-UX-06: Session expiry and logout send the parent to the marketing landing page with no message
- Severity: high (a parent mid-task is shown a page that is not their portal, and must find login in the public menu)
- Where: `src/components/auth/AuthShell.tsx:217-222` (`handleSessionExpired`:
  `setView("landing")` at `:220`, `router.replace("/domain")` at `:221`),
  `:208-211` (logout does the same), `:350-357` (login card header, where a notice
  would go)
- Problem: Both paths land on the public landing page. Nothing says the session has
  ended, and the login entry is in the public hamburger menu (PUB-UX-04). A parent
  on a phone may think the account or the app is broken.
- Recommended change: stay on the parent portal URL and show the login card with a
  notice. Add state `notice: string | null` in `AuthShell`:
  - In `handleSessionExpired` (`:220`): `setView("loginForm")`, `setNotice("Sesi Anda sudah berakhir. Silakan masuk kembali.")`, and do not replace the URL (remove `:221` for the parent mode).
  - In `handleLogout` (`:210`): same, with "Anda sudah keluar." (`:211` stays for the public mode only).
  - Render the notice above the form at `AuthShell.tsx:351-357` as `<p role="status" className="rounded-md border bg-muted/30 p-3 text-sm">`.

### PAR-UX-07: Child tabs are hidden in the drawer, so each tab costs two taps and a drawer
- Severity: medium (slower for the most common parent tasks, and the mobile drawer is not a tab bar)
- Where: `src/components/parent/ParentPortal.tsx:44-51` (tabs defined),
  `:141-159` (tabs only in drawer nav), `:209-218` (child header with the
  "Kembali" button, `:211-213`); `src/components/dashboard/DashboardLayout.tsx:130`
  (sidebar at lg only), `:134-152` (drawer), `:164` (hamburger)
- Problem: Below 1024 px, switching between schedule, packages, attendance,
  reports, videos and plans means opening the drawer every time. The drawer is
  not a thumb-reach control. Between 768 and 1023 px the tabs are still hidden.
- Recommended change: below `lg`, render a tab grid under the child heading
  (`ParentPortal.tsx:209-218`) using `Tabs`, `TabsList` and `TabsTrigger` from
  `src/components/ui/tabs.tsx` (shadcn; verify the exports). Use `grid grid-cols-3 gap-2 sm:grid-cols-6`
  so there is no horizontal scroll (R-UX-1). Each trigger: `min-h-11`, icon plus
  label as today (`ParentPortal.tsx:45-50`). Keep the sidebar tab entries at `lg`
  and up. Labels stay: "Jadwal", "Paket", "Kehadiran", "Laporan", "Video", "Rencana".

### PAR-UX-08: The overview leads with the children, hides empty blocks, and shows a raw academy ID
- Severity: medium (the most useful facts, next session and sessions left, are third and fourth, and they disappear when empty)
- Where: `src/components/parent/ParentPortal.tsx:318-339` (child cards first, no
  next session or quota on them), `:342` (upcoming card hidden when empty),
  `:370` (attendance hidden), `:391` (packages hidden), `:413` (reports hidden),
  `:170` and `:177` (`Akademi {id.slice(0,8)}`), `:175-179` (single-academy chip
  still rendered)
- Problem: The parent's first questions (when is the next session, how many are
  left) are not on the child card, and an empty section vanishes, so a parent
  cannot tell "nothing yet" from "not loading". The 8-character ID means nothing to
  a parent.
- Recommended change:
  - Replace the child list with one summary card per child (keep the card's
    `onSelectChild`): name, class, "Sesi berikutnya: {weekday}, {date} pukul {time} WIB"
    (from `upcomingSessions` for that `studentId`), and "Sisa sesi: {activeEntitlements}"
    (from `activePackages`). Show "Belum ada sesi mendatang." when none.
  - Always render the four lower blocks with their empty copy (see Copy below),
    instead of `&&` guards at `:342`, `:370`, `:391`, `:413`.
  - Single academy: do not render the chip (`:175-179`). Several academies: keep
    the select with the label "Pilih akademi" and the academy name once the API
    returns one (Needs owner).

### PAR-UX-09: Raw enums, English strings and developer wording reach parents
- Severity: medium (R-UX-5 forbids raw codes and English; several are on the first screen)
- Where:
  - `src/components/parent/ParentPortal.tsx:381-383`: raw `{a.status}` ("present", "absent", "excused", "late") with `late` shown in the destructive colour.
  - `src/components/parent/ChildSchedule.tsx:116`: "Kehadiran: {entry.attendanceStatus}".
  - `src/components/parent/MakeupActionDialog.tsx:267`: raw `{entitlementStatus}` next to the label.
  - `src/components/parent/ChildPackages.tsx:71`: raw `{pkg.packageStatus}` for any status other than active.
  - `src/components/parent/ChildVideos.tsx:64`: raw `{v.category}` (category values not confirmed; Needs owner).
  - `src/lib/parent-ui/format.ts:74`, `:90`, `:108`: fallbacks return the raw enum.
  - `src/components/parent/ChildPlans.tsx:34` ("HTTP {status}") and `:38` (`err.message`, browser text) shown at `:51`.
  - `src/components/parent/SkipActionDialog.tsx:138-153` (English; also PAR-UX-02).
  - `src/components/dashboard/DashboardLayout.tsx:40`, `:146` (aria-label "... navigation"), `:88`, `:137` ("Close navigation"), `:160` ("Open navigation"), `:180` ("Futsal Academy" eyebrow).
- Problem: A parent reads "present" and "awaiting_makeup" and "HTTP 500". Screen
  readers announce English labels. The colour of "late" suggests a bad outcome.
- Recommended change:
  - `ParentPortal.tsx:381-383`: `const al = attendanceLabel(a.status);` then `<Badge variant={al.variant}>{al.label}</Badge>`.
  - `ChildSchedule.tsx:116`: "Kehadiran: {attendanceLabel(entry.attendanceStatus).label}".
  - `MakeupActionDialog.tsx:266-268`: delete the raw span; keep the badge.
  - `ChildPackages.tsx:71`: `pkg.packageStatus === "active" ? "Aktif" : "Tidak aktif"`.
  - `format.ts:74`, `:90`, `:108`: return "Tidak diketahui" for unmapped values, never the raw string.
  - `ChildPlans.tsx:34` and `:38`: throw a fixed error; render "Rencana latihan belum bisa dimuat." with a "Coba lagi" button (see PAR-UX-10 for size).
  - `DashboardLayout.tsx:40`, `:146`: `aria-label={\`Navigasi ${roleLabel}\`}`; `:88`, `:137`: "Tutup navigasi"; `:160`: "Buka navigasi".

### PAR-UX-10: Tap targets under 44 px on parent surfaces
- Severity: medium (R-UX-1 requires 44 px; the parent's main actions are 24 to 40 px)
- Where: `src/components/parent/ChildSchedule.tsx:122-137`, `:145-152` (`size="sm"`, h-8);
  `src/components/parent/ParentPortal.tsx:211-213` ("Kembali", h-8), `:276-278`
  ("Coba lagi", h-8), `:164` (academy select h-10);
  `src/components/parent/FetchStateView.tsx:34-38` (native retry button, `py-1 text-xs`, about 24 px);
  `src/components/auth/AuthShell.tsx:391-393` ("Masuk", h-9), `:397-405` (h-8),
  `:362-383` (inputs, `src/components/ui/input.tsx:11` h-9);
  `SkipActionDialog.tsx:230-241`, `MoveActionDialog.tsx:379-386`,
  `MakeupActionDialog.tsx:384-391` (footer buttons, h-9);
  `src/components/ui/dialog.tsx:72-76` (close "X", 16 px icon, no padding);
  `src/components/dashboard/DashboardLayout.tsx:109-116` ("Keluar", h-9), `:117-119` (h-10 link), `:164` and `:90` (h-10 buttons)
- Problem: Most controls a parent taps at the field are 24 to 40 px tall. The
  dialog close target is about 16 px.
- Recommended change: use the `touch` button size proposed in PUB-UX-09
  (`src/components/ui/button.tsx:25-28`, `h-11 px-5`) on every button listed above, and
  pass `className="h-11 text-base"` to the login inputs. In `FetchStateView.tsx:37`
  use `min-h-11 px-4 py-2`. For the dialog close, in `dialog.tsx:72` add
  `inline-flex size-11 items-center justify-center rounded-md` and keep the icon
  at 16 px. Drawer close and hamburger: `h-11 w-11`.

### PAR-UX-11: Timestamps are formatted in UTC and can show the wrong day
- Severity: medium (a purchase or publication made between 00.00 and 07.00 WIB shows the previous day)
- Where: `src/lib/parent-ui/format.ts:12-17` (`formatDate` uses `timeZone: "UTC"`
  at `:16`, and accepts full timestamps when `T` is present, `:10`);
  `src/components/parent/ChildPackages.tsx:67` (`formatDate(pkg.purchasedAt)`; raw
  value at `src/lib/domain/parent-portal.ts:588`);
  `src/components/parent/ChildReports.tsx:58` (`formatDate(r.publishedAt)`)
- Problem: `formatDate` is right for date-only fields (`semesterStartDate`,
  `trainingDate`) and wrong for timestamps, because it formats the instant in UTC.
- Recommended change: for timestamp fields use `formatDateTime(x).date`
  (`ChildPackages.tsx:67`, `ChildReports.tsx:58`). Keep `formatDate` for date-only
  fields (`ChildReports.tsx:55`, `ChildVideos.tsx:61`). Do not change the helper's
  output format; add a comment at `format.ts:8` that full timestamps belong to
  `formatDateTime`.

### PAR-UX-12: Accessibility gaps in the portal (keyboard, names, headings, announcements, focus)
- Severity: medium (keyboard and screen-reader users cannot open a child, and errors are not announced)
- Where:
  - Child cards are clickable divs with no role or keyboard handler: `src/components/parent/ParentPortal.tsx:322`.
  - Drawer is `role="dialog" aria-modal` with no focus move, no focus return and no Escape: `src/components/dashboard/DashboardLayout.tsx:134-152`.
  - Two buttons with the same name "Close navigation": `DashboardLayout.tsx:88` and `:137`.
  - Heading order: `src/components/parent/ParentPortal.tsx:319` (h3 under the h1 at `DashboardLayout.tsx:181`); the child name appears as h1 (`ParentPortal.tsx:201`) and again as h2 (`:215`).
  - Radio groups labelled by a plain `Label`: `MoveActionDialog.tsx:280`, `MakeupActionDialog.tsx:279`.
  - Errors not announced: `SkipActionDialog.tsx:206-207`, `MoveActionDialog.tsx:361-362`, `MakeupActionDialog.tsx:366-367`, `AuthShell.tsx:385-389`, `:449-453`.
  - Card titles are `div`s (`src/components/ui/card.tsx:33`): `AuthShell.tsx:353`, `:414`, and every `CardTitle` in the child tabs.
  - Nav buttons have no `focus-visible` style (`DashboardLayout.tsx:58-62`); the ring token is `#547b25` at 50 % (`src/app/globals.css:98`, `:137`), about 3:1 or less on `#08251a` by estimate.
- Problem: as listed. Radix dialogs already give a focus trap, Escape and a labelled
  title (`src/components/ui/dialog.tsx:49-70`), so the gaps are in the custom parts.
- Recommended change:
  - `ParentPortal.tsx:322`: make the child name a `<button type="button">` that fills the card (`w-full min-h-11 text-left`), and keep the card as the visual wrapper.
  - `DashboardLayout.tsx:134-152`: on open, focus the first nav button; on Escape, close and return focus to the hamburger; name the two close buttons differently (`:88` "Tutup navigasi" for the X, and remove the backdrop button's label or make it `aria-hidden`).
  - `ParentPortal.tsx:319`: `<h2>`. Delete the duplicate name block at `:209-218` and keep only the "Kembali" button and the class name.
  - `MoveActionDialog.tsx:280` and `MakeupActionDialog.tsx:279`: give the label an id and set `aria-labelledby` on `RadioGroup` (`:305`, `:304`).
  - Add `role="alert"` to the error containers listed above.
  - `AuthShell.tsx:353`, `:414` and the `CardTitle`s in the tabs: use `<h2 className="text-base font-semibold leading-none">` (pattern from PUB-UX-10).
  - Nav buttons (`DashboardLayout.tsx:58-62`): add `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-lime` once PUB-UX-12 tokens exist; until then use `focus-visible:outline-[var(--accent)]`, which already maps to `#c8e600` in `.dashboard-theme` (`globals.css:94`).

### PAR-UX-13: Login and the forced password change: copy, recovery and confirmation
- Severity: medium (first-time parents meet the temporary-password step, and the copy is developer wording)
- Where: `src/components/auth/AuthShell.tsx:355-356` ("Masukkan kredensial Anda
  untuk melanjutkan."), `:394-396` (note), `:415` ("Perubahan kata sandi
  diperlukan"), `:417-420` ("...sebelum mengakses sistem."), `:425` ("Kata sandi
  saat ini", no hint), `:437` ("Kata sandi baru (min 8 karakter)"), `:262-264`
  (success set, then the dashboard replaces the card, so "Kata sandi diubah" at
  `:455-459` is never seen), no recovery text on the login card (`:350-409`)
- Problem: "Kredensial" and "sistem" are jargon. The parent is not told that the
  temporary password comes from the academy (PRD R-ACC-1), and there is no
  recovery line and no way out of the forced change. The success message never shows.
- Recommended change (copy in the Copy section; code):
  - `AuthShell.tsx:356` description: "Masukkan email dan kata sandi Anda."
  - Add under the submit button (`:394`): "Lupa kata sandi? Hubungi akademi untuk mendapatkan kata sandi sementara." (channel needed; Needs owner).
  - `:415`, `:417-420`: new title and description (Copy section).
  - `:425` label stays "Kata sandi sementara" with hint `<p className="text-xs text-muted-foreground">Gunakan kata sandi sementara yang diberikan akademi.</p>`.
  - Add a ghost button "Bukan Anda? Keluar" that calls `handleLogout` (`:194`), `h-11`.
  - Show the success message for 1.5 s before `setView("loggedIn")` at `:262`, or pass it to the dashboard as a notice.
  - Show/hide password toggle on the password inputs (`:428-447`), a `Button variant="ghost"` with `aria-label`, `h-11`.

### PAR-UX-14: The portal has two brand names, admin-style chrome on login, and a success colour that fails AA
- Severity: medium (visual consistency with the public site, and white-on-green text contrast)
- Where: `src/components/auth/AuthShell.tsx:323-339` (login header with the admin-style
  `Database` icon at `:327` and "ActiveKids Academy" at `:331`), `src/components/dashboard/DashboardLayout.tsx:76-82`
  ("FUTSAL" / "ACADEMY" with a Trophy tile), `:180` ("Futsal Academy"),
  `src/components/parent/ParentPortal.tsx:164` and `:176` (hex `#08251a`,
  `#526258` in classes), `DashboardLayout.tsx:60`, `:77`, `:101`, `:130`, `:155`,
  `:164`, `:169`, `:180` (hex literals; the `.dashboard-theme` block at
  `src/app/globals.css:81-99` repeats the palette), success text
  `text-emerald-600` at `AuthShell.tsx:456`, `SkipActionDialog.tsx:189`,
  `MoveActionDialog.tsx:267`, `MakeupActionDialog.tsx:258`
- Problem: The parent sees "ActiveKids Academy" on login and "Futsal Academy" after
  it. The palette is written as literals in several files, the same issue PUB-UX-12
  raises for the public pages. `emerald-600` on white is about 3.8:1, below AA for
  14 px text.
- Recommended change:
  - Success text: `text-primary` (`#315d3d` is about 7.6:1 on white by estimate) with
    `CheckCircle2` at `aria-hidden` (already imported in `AuthShell.tsx:5`).
  - Replace the four `text-emerald-600` uses above.
  - Login header (`AuthShell.tsx:323-339`): reuse the dashboard brand block
    (`DashboardLayout.tsx:76-79`, Trophy tile) on the `.dashboard-theme` background,
    so login and portal match.
  - Use the PUB-UX-12 token names (`bg-brand-ink`, `text-brand-lime`) in the parent
    files once those tokens exist; do not add new literals.
  - One brand name: owner decision (PRD decision 7). Until then, keep the name in
    one constant, used in `AuthShell.tsx:331` and `DashboardLayout.tsx:81-82`, `:180`.

### PAR-UX-15: Long text overflows at 360 px, nested padding leaves 256 px, and the video tab loads every embed
- Severity: medium (R-UX-1 forbids horizontal scrolling, and video embeds cost bandwidth on every visit)
- Where:
  - Long text: `src/components/parent/ChildReports.tsx:65` and `ChildPlans.tsx:94` (`whitespace-pre-wrap` without `break-words`; long URLs and words overflow the card).
  - Padding: `src/components/ui/card.tsx:68` (`CardContent` px-6), inside `DashboardLayout.tsx:177` (main px-4), with the row `p-3` (`ChildSchedule.tsx:95`, `ChildAttendance.tsx:53`, `ChildVideos.tsx:56`). Total inset 52 px per side, so about 256 px of content at 360 px.
  - Videos: `src/components/parent/ChildVideos.tsx:77-87` (iframe mounted on render; `loading="lazy"` only defers off-screen embeds; no click-to-play, unlike the public pattern noted as correct in the public review).
- Problem: Overflow on long text, cramped content on small phones, and a bandwidth
  cost on every video tab open.
- Recommended change:
  - `ChildReports.tsx:65` and `ChildPlans.tsx:94`: add `break-words` to the `pre` classes.
  - Parent tab cards: `CardContent className="px-4 sm:px-6"` on the `CardContent` in `ChildSchedule.tsx:66`, `ChildPackages.tsx:50`, `ChildAttendance.tsx:41`, `ChildReports.tsx:41`, `ChildVideos.tsx:47`, `ChildPlans.tsx` (card wrappers). Keep `p-3` on rows.
  - `ChildVideos.tsx:77-87`: render a plain block `aspect-video` with a button "Putar video" (`min-h-11`, `aria-label="Putar video: {v.title}"`). Only on click, mount the `youtube-nocookie` iframe (same URL as today, `:80`). Do not fetch a thumbnail from a third-party host.

## What already works (keep)

- Radix dialogs for skip, move and makeup: focus trap, Escape, labelled title and description (`src/components/ui/dialog.tsx:49-70`; `SkipActionDialog.tsx:179`, `MoveActionDialog.tsx:259`, `MakeupActionDialog.tsx:250`).
- One idempotency key per action, remount per open, and disabled submit while sending (`SkipActionDialog.tsx:67-72`, `:233`).
- Move confirmation shows from-to (`MoveActionDialog.tsx:338-344`); full sessions are disabled and labelled "Penuh" (`:313`, `:324`), so the state is not colour alone.
- Shared loading, error and empty helper with a stale-context guard (`FetchStateView.tsx:19-26`; `src/lib/parent-ui/useContextFetch.ts:51-76`).
- Child name is the page h1 (`ParentPortal.tsx:201`, `DashboardLayout.tsx:181`), and the class is in the description (`ParentPortal.tsx:202`). Tab state resets on child change (`:187`, `:288`).
- Reports are rendered as plain text, not HTML (`ChildReports.tsx:60-66`). Video IDs are extracted before embedding (`ChildVideos.tsx:67-75`, `format.ts:120-137`).
- Login: autocomplete attributes, disabled fields while sending, "Memproses…" on the button (`AuthShell.tsx:362-393`).
- Nav items are 44 px (`DashboardLayout.tsx:58`, `min-h-11`) with `aria-current` (`:53`).
- Tab labels and most action labels are already plain Indonesian: "Lewati", "Pindahkan", "Jadwalkan Makeup", "Kehadiran", "Laporan Semester", "Riwayat Kehadiran" (`ChildSchedule.tsx:136`, `:151`, `ChildAttendance.tsx:39`, `ChildReports.tsx:39`).
- The plans empty state is a full, friendly sentence (`ChildPlans.tsx:67`).
- Dates use the helpers (`formatDateTime` for times, `formatDate` for date-only ranges). No money is shown on any parent screen, so no `formatRupiah` gap exists on these pages.
- The overview has loading and error states with "Coba lagi" (`ParentPortal.tsx:260-283`).

## Copy (final Indonesian wording proposed in findings above, collected here)

Labels and titles (sentence case throughout):
- Skip dialog title: "Lewati sesi ini?". Confirm: "Ya, lewati sesi". Cancel: "Batal" (keep).
- Move dialog title: "Pindahkan sesi" (was "Pindahkan Sesi"). Description: "Pilih sesi baru. Sesi tujuan harus belum dimulai."
- Makeup dialog title: "Jadwalkan makeup" (was "Jadwalkan Makeup"). Description: "Pilih sesi pengganti untuk sesi yang dilewati. Sesi pengganti harus belum dimulai." Confirm: "Jadwalkan makeup".
- Login description: "Masukkan email dan kata sandi Anda."
- Login recovery line: "Lupa kata sandi? Hubungi akademi untuk mendapatkan kata sandi sementara."
- Forced change title: "Buat kata sandi baru". Description: "Anda masuk dengan kata sandi sementara dari akademi. Buat kata sandi baru untuk melanjutkan."
- Forced change labels: "Kata sandi sementara" (hint: "Gunakan kata sandi sementara yang diberikan akademi."), "Kata sandi baru (minimal 8 karakter)". Submit "Simpan kata sandi baru", loading "Menyimpan…". Exit: "Bukan Anda? Keluar".
- Session expired notice: "Sesi Anda sudah berakhir. Silakan masuk kembali."
- Logout notice: "Anda sudah keluar."
- Child card lines: "Sesi berikutnya: {weekday}, {date} pukul {time} WIB" and "Sisa sesi: {n}" (replaces "{n} sesi aktif").
- Packages: "Total sesi: {n}", "Sisa sesi: {n}" (replaces "Aktif: {n}"), "Selesai: {n}" (keep). Status fallback: "Tidak aktif".
- Attendance raw fallbacks: "Tidak diketahui".
- Tab labels: keep "Jadwal", "Paket", "Kehadiran", "Laporan", "Video", "Rencana".
- Time format: "09.00 WIB".

Empty states (one friendly sentence each, no "belum ada" alone):
- Schedule: "Belum ada jadwal latihan untuk anak Anda. Jadwal akan muncul di sini setelah ditetapkan akademi." (`ChildSchedule.tsx:71`)
- Packages: "Belum ada paket untuk anak Anda. Tanyakan paket yang tersedia kepada akademi." (`ChildPackages.tsx:55`)
- Attendance: "Belum ada catatan kehadiran. Catatan akan muncul setelah sesi dicatat." (`ChildAttendance.tsx:46`)
- Reports: "Belum ada laporan untuk anak Anda. Laporan akan muncul setelah dibagikan akademi." (`ChildReports.tsx:46`)
- Videos: "Belum ada video latihan untuk anak Anda. Video dari akademi akan muncul di sini." (`ChildVideos.tsx:52`)
- Overview upcoming: "Belum ada sesi mendatang." Packages: "Belum ada paket aktif." Attendance: "Belum ada catatan kehadiran terbaru." Reports: "Belum ada laporan yang dibagikan."
- Move or makeup, no destination: "Belum ada sesi tujuan yang bisa dipilih. Coba lagi nanti." (`MoveActionDialog.tsx:301`, `MakeupActionDialog.tsx:300`)

Errors:
- Generic load: "Data belum bisa dimuat. Periksa koneksi Anda, lalu coba lagi." with "Coba lagi".
- Plans: "Rencana latihan belum bisa dimuat." with "Coba lagi".
- Locked: "Sesi ini sudah terkunci. Perubahan jadwal ditutup 7 hari setelah tanggal sesi."
- Generic action 403: "Aksi ini belum bisa dilakukan. Muat ulang jadwal, lalu coba lagi."
- Skip and other mappings: see PAR-UX-02.

## Needs owner (content or decisions)

- Package end date and validity: not in the parent API (`src/lib/domain/parent-portal.ts:586-595`). Decide whether to show it, and add the field.
- Skip allowance per package (`skip_allowance`, `entitlements.ts:176`) and move limit per session (`env.ts:67`, default 2): decide whether parents see the numbers, and add the fields to the schedule and packages responses. Until then, copy uses no numbers.
- Lock rule wording: "ditutup 7 hari setelah tanggal sesi" (`attendance-policy.ts:7`). Confirm the wording and whether makeup has the same lock (makeup route not read).
- Academy name for the switcher (`ParentPortal.tsx:170`). The memberships payload has no name; decide the source.
- Contact channel for "hubungi akademi" and the login recovery line (PUB-UX-07 applies here too).
- Brand name: "Futsal Academy" in the portal, "ActiveKids Academy" on login (PRD decision 7).
- Video categories (`ChildVideos.tsx:64`): confirm the allowed values so the label can be mapped.
- Undo for skip, move and makeup: no undo route exists. Decide whether to offer it, or keep "belum bisa dibatalkan dari aplikasi" as the copy.
- Whether the video list and the schedule are sorted newest or next first: API not read.
- The 1 to 2 day or 7 day rules must be confirmed before they go on screen; this review quotes code only.

## Not covered and why

- Pixel layout at 360, 768 and 1280 px, horizontal scroll, sticky header height (`DashboardLayout.tsx:155`) and the fold position: needs browser.
- Dialog height with the on-screen keyboard open on a 360 x 640 phone (PAR-UX-05): needs device.
- Whether Radix focuses the textarea on open in the skip dialog (PAR-UX-05): code-based expectation only; confirm in browser.
- Focus visibility and the real contrast of the nav focus ring (PAR-UX-12): needs browser with the composited colour.
- Screen-reader output of the drawer, tabs and dialogs: needs assistive technology.
- Actual contrast values: all ratios here are estimates from colour math (white with alpha over `#08251a`, `#059669`, `#315d3d`); measure in a browser before the owner review.
- FILL-08 in practice: the displayed time was reasoned from the code path, not observed; confirm with real data (QA task item 10).
- `formatDateTime` and `formatDate` output strings (id-ID separator, weekday): helpers not run, so the exact text is not stated as fact.
- Move, makeup and eligible-occurrences route files, the login API error text and the dashboard summary error text: not opened; rules are taken from `entitlements.ts` and `env.ts`, and English API messages (if any) are not confirmed.
- Whether the empty-overview blocks really vanish and whether the reports card is untappable: read from JSX, not seen rendered.
- Image cost: the parent portal has no images; only the YouTube iframe was judged, from code.
- Cross-check against the QA report (`docs/qa/parent-pages.md`, if written): not read; this is a design pass.

## Handoff

- Files the engineer will likely touch: `src/components/parent/SkipActionDialog.tsx`, `MoveActionDialog.tsx`, `MakeupActionDialog.tsx`, `ChildSchedule.tsx`, `ChildPackages.tsx`, `ChildAttendance.tsx`, `ChildReports.tsx`, `ChildPlans.tsx`, `ChildVideos.tsx`, `FetchStateView.tsx`, `ParentPortal.tsx`; `src/components/auth/AuthShell.tsx`; `src/components/dashboard/DashboardLayout.tsx` (shared with admin: check admin pages after changes); `src/components/ui/dialog.tsx` and `button.tsx` (shared); `src/lib/parent-ui/format.ts`; `src/app/globals.css` (only if PUB-UX-12 tokens land); and, for PAR-UX-02 and PAR-UX-04, the parent domain code (`src/lib/domain/entitlements.ts`, `src/lib/domain/parent-portal.ts`) which is API-owner work.
- Order: fix PAR-UX-04 at the API source first, because several copy items depend on the time being right.
- Open questions for the owner: the items under "Needs owner".
- Unsure: whether the shared dialog and button changes (PAR-UX-05, PAR-UX-10) alter admin screens; check admin after the change. Whether `src/components/ui/tabs.tsx` exports `TabsList` and `TabsTrigger` as expected (not opened).
- Severity counts: 6 high (PAR-UX-01 to 06), 9 medium (PAR-UX-07 to 15), 0 low.
