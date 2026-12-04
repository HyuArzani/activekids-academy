# Design review: public pages

Pass 1 of the work loop. Reviewed from code only (JSX, Tailwind classes,
`globals.css`, `public-site.ts`). Viewports are estimated from class names and
glyph-width estimates unless marked "not covered". Line numbers refer to the
current working tree.

## Verdict

The brand direction is right (dark green, lime, bold italic headings, matches
`inspect/mockup.png`) and the registration path works in code, but this is not
yet good enough to show parents. Missing content renders as visible grey boxes
with developer labels such as "Foto program SEMANGAT", the coaches page says
"0 pelatih", the hero headline is likely clipped at 360 px, and the header hides
the Daftar button below 640 px. The registration form also has no consent
checkbox, which PRD R-REG-1 requires, and no working contact channel exists.

Findings by severity: 8 high, 7 medium, 0 low.

## Flow walk-through

1. Parent opens `/` (`src/app/page.tsx` renders `AuthShell mode="public"`, which
   renders `AcademyLandingPage`). The page shows config placeholder copy and
   images first, then swaps to CMS content once `/api/public/landing` returns.
   Friction: visible flash of placeholder content (`AcademyLandingPage.tsx:63-93`,
   no loading state).
2. Parent reads the hero. At 360 px the headline may clip (PUB-UX-03). The
   primary CTA "Gabung Sekarang" is estimated at roughly 500-550 px from the top,
   so it is at or below the fold on small phones (PUB-UX-04).
3. The header shows only the hamburger below 640 px. "Daftar" and "Masuk" are
   inside the menu, so registration is 2 taps from the header (PUB-UX-04).
4. Parent scans "Pilih Kelas". Program photos are grey boxes with labels
   (PUB-UX-01). "Pelajari" jumps to the About section, not to a class or to the
   form (PUB-UX-14).
5. Trust: About, highlights, and a training photo grid, all placeholders
   (PUB-UX-01). The video card is a disabled play button (PUB-UX-01). Coaches
   come only from CMS, so the section is hidden, which is correct. "Lihat profil
   pelatih" and "Lihat kegiatan pelatih" go to `/coaches`, which shows "0 pelatih"
   and placeholder coach copy (PUB-UX-02).
6. Schedule: the empty message says "diumumkan oleh admin" (PUB-UX-14).
7. Contact: footer says "Informasi kontak akan segera diperbarui" because all
   contact fields are empty (`PublicSiteChrome.tsx:200-202`,
   `public-site.ts:11-15`) (PUB-UX-07).
8. Tap "Gabung Sekarang". The view switches by state only, so the URL stays `/`
   and the back button leaves the site (PUB-UX-05).
9. Step 1 of 3: parent name, phone (both required), email, and a "Metode Kontak"
   select, all on one card. "Lanjut" (2 taps so far).
10. Step 2 of 3: child name (required), date of birth. "Lanjut" (3 taps).
11. Step 3 of 3: free-text class name, preferred day select, notes. "Kirim
    Pendaftaran" (4 taps). No consent checkbox exists at any step (PUB-UX-08).
12. Success: "Pendaftaran Terkirim!", full UUID reference with no copy button, a
    promise of contact in 1-2 working days, and only a "Kembali" button. No link
    to status check, no contact channel, no login path (PUB-UX-06).
13. Returning parent: "Cek Status" is absent from the header and the mobile menu
    and appears only as a secondary button in the hero and the bottom CTA
    (PUB-UX-04). The status page requires pasting the full UUID (PUB-UX-06). A
    dead end shows "hubungi akademi" with no contact (PUB-UX-07).
14. Returning parent who wants to log in: "Masuk" is inside the hamburger menu.
    The login card's "Kembali ke halaman akademi" calls `router.push("/domain")`,
    which is probably a no-op while already on `/domain`, so the parent may be
    stuck on the login card (PUB-UX-05; not covered: needs browser).

## Findings

### PUB-UX-01: Missing photos and videos render as visible placeholder labels
- Severity: high (looks broken to parents on the first screen)
- Where: `src/components/public/PublicSiteChrome.tsx:253-268` (PhotoPlaceholder
  shows `label` as visible text when `src` is empty),
  `src/components/public/PublicSiteChrome.tsx:305-316` (VideoPreview: disabled
  play button and "Video tersedia" badge),
  `src/components/public/AcademyLandingPage.tsx:146-150` (hero label "Foto aksi
  latihan academy"), `:197-202` ("Foto program {name}"), `:227-232` ("Foto
  akademi bersama pelatih"), `:313` ("Foto kegiatan latihan"), `:332`
  (gallery title as label), `src/components/public/CoachesPage.tsx:188`, `:244`
  ("Foto pelatih akan diperbarui", "Foto latihan akan diperbarui"),
  `src/config/public-site.ts:1-2` (`unsplash()` returns `""`, so every image is
  empty today)
- Problem: With no photos supplied, every image slot shows a dark box with a
  developer-style label. The hero video shows a play icon that does nothing and
  the badge "Video tersedia" (available) on a video that is not available. On
  `/coaches`, four video cards show "Video latihan segera hadir" with English
  titles from config. The `label` prop is meant for staff, not visitors.
- Recommended change:
  - In `PhotoPlaceholder`, when `src` is empty, render only the decorative
    gradient block (`bg-gradient-to-br from-[#183d2d] to-[#08251a]`, or the brand
    token from PUB-UX-11) with `aria-hidden`, and drop the `label` text entirely.
    Remove the `label` prop from callers, or keep it only as `sr-only` text.
  - In `VideoPreview`, when `videoId` is empty, return `null` for the hero and for
    each `/coaches` video card. Do not render a disabled play button. In
    `AcademyLandingPage.tsx:156-162`, when there is no video, put the brand block
    from the first bullet in that slot.
  - In `CoachesPage.tsx:116-121`, do not fall back to `publicSiteConfig.coaches.trainingVideos`.
    Render the videos section only when `page.videos.length > 0`.

### PUB-UX-02: Coaches page shows "0 pelatih" and placeholder coach copy
- Severity: high (an empty section looks broken; the brief says empty sections must be hidden or explained)
- Where: `src/components/public/CoachesPage.tsx:54-65` (fallback profile:
  "Pelatih akademi", "Pengalaman pelatih akan diperbarui."), `:104-115` (fallback
  bio "Profil pelatih tersedia dari tim akademi."), `:166-178` (section always
  rendered; badge `{coaches.length} pelatih` shows "0 pelatih"), `:195-197`
  (experience line), `:258-266` (training videos fallback)
- Problem: With no coaches published, the team section still renders with the
  heading "Kenali Para Pelatih" and the badge "0 pelatih". When coaches are
  published but `profiles` in config is empty (it is, `public-site.ts:105`), each
  card shows "Pelatih akademi" as the name and "Pengalaman pelatih akan
  diperbarui." as a visible line. The "Lihat profil pelatih" links from the
  landing page land on this empty page.
- Recommended change:
  - Wrap the team section (lines 166-203) in `{coaches.length > 0 && (...)}`.
    When it is empty, render one explanatory block instead:
    eyebrow "Tim Pelatih", h2 "Tim pelatih segera kami perkenalkan", body
    "Hubungi kami untuk mengetahui pelatih yang akan mendampingi anak Anda."
    (text is a label-level proposal; the body must link to the contact channel
    once PUB-UX-07 is resolved).
  - Remove the count badge at lines 176-178 when `coaches.length === 0`.
  - Delete the `getCoachPlaceholder` fallback (lines 54-65) and the
    `experience` line (195-197) for published coaches. Show `coach.role` and
    `coach.bio` only when present, and omit empty lines.
  - Hide the "Lihat profil pelatih" links in `AcademyLandingPage.tsx:358-360` and
    `:301-303` when there are no coaches.

### PUB-UX-03: Hero headline likely clips at 360 px
- Severity: high (the primary message is unreadable on the smallest common phone)
- Where: `src/components/public/AcademyLandingPage.tsx:110` (section
  `overflow-hidden`), `:113` (`text-5xl` headline), `:119` ("BERKEMBANG." block span);
  `src/components/public/CoachesPage.tsx:133` (`overflow-hidden`), `:136`
  ("PENGALAMAN." on a block span)
- Problem: At 360 px the content box is 320 px (`px-5`). At 48 px with a black
  italic face, "BERKEMBANG." and "PENGALAMAN." are estimated at 330-340 px. They
  cannot wrap because they are single words, and both sections use
  `overflow-hidden`, so the last letters are clipped rather than scrolled. The
  estimate is from typical glyph widths; not covered: needs browser to confirm.
- Recommended change: change `text-5xl sm:text-6xl xl:text-7xl` to
  `text-4xl sm:text-6xl xl:text-7xl` on both headlines (`AcademyLandingPage.tsx:113`,
  `CoachesPage.tsx:136`). Add `break-words` to the h1 as a guard. Reduce the
  section top padding on mobile from `py-14` to `py-10` (`AcademyLandingPage.tsx:111`,
  `CoachesPage.tsx:134`) so the CTA moves up.

### PUB-UX-04: Header hides registration below 640 px and the hero CTA sits low
- Severity: high (the primary action is not reachable with one thumb at the top of the screen)
- Where: `src/components/public/PublicSiteChrome.tsx:66` (`hidden ... sm:flex`
  wraps Masuk and Daftar), `:81-89` (hamburger is the only visible control below
  640 px), `:9-16` (navigation list has no "Cek status" entry), `:92-125` (mobile
  menu); `src/components/public/AcademyLandingPage.tsx:126-134` (hero CTA)
- Problem: At 360 px the header shows logo and hamburger only. "Daftar" is two
  taps away. The hero CTA is estimated at about 500-550 px from the top
  (header 64 px, section padding 56 px, pill, two-line-plus headline, subtitle),
  so it is off-screen on 568 px-tall phones. "Cek status" is not in the header
  or the menu at all, so a returning parent cannot find it without scrolling to
  the hero or the bottom CTA. Not covered: needs browser to confirm the fold.
- Recommended change:
  - In `PublicSiteChrome.tsx:66`, change the wrapper to `flex items-center gap-2`
    and add `hidden sm:inline-flex` to the Masuk button only. Keep Daftar visible
    at every width with a 44 px target: `className="h-11 ... rounded-md px-4"`.
    Width check: logo (about 136 px) + Daftar (about 80 px) + hamburger (44 px)
    fits in 328 px.
  - In the mobile menu (`PublicSiteChrome.tsx:109-122`), add a text button
    "Cek status pendaftaran" above Masuk and Daftar. Use the same status entry
    point on `/coaches` (see PUB-UX-05).
  - Keep the hero CTA as the first button in the hero. Its 44 px height comes
    from PUB-UX-09.

### PUB-UX-05: Browser back and refresh lose the form; views are not in the URL
- Severity: high (a parent who presses back mid-form loses the registration)
- Where: `src/components/auth/AuthShell.tsx:68-70` (view from `initialPublicView`
  only), `:244-252` (landing returns without a URL), `:283-293` (register and
  status views set by state), `:111`, `:159`, `:184` (`router.replace` only, on
  session restore, login, and logout), `:346-349` ("Kembali ke halaman akademi" calls
  `router.push("/domain")`); `src/app/domain/page.tsx:12` (reads `view` once, on
  the server); `src/components/public/PublicSiteChrome.tsx:76` and `:119`
  (`/domain?view=register` links)
- Problem: Clicking "Daftar" changes React state and the URL does not change.
  Browser back leaves the site. A refresh resets the view. `/domain?view=register`
  is read once on mount, so clicking the same link while already on `/domain`
  does nothing. The login card's back link calls `router.push("/domain")` on
  `/domain`, which probably does not remount the component (not covered: needs
  browser).
- Recommended change: make `AuthShell` public mode derive `view` from
  `useSearchParams()` (`?view=register`, `?view=status`, `?view=login`, or none
  for landing). Switch views with `router.push(`?view=...`, { scroll: false })`
  and `router.push("?", { scroll: false })` for landing. Use `router.replace` only
  for the initial state. Change the status link to `/domain?view=status` and read
  it in `src/app/domain/page.tsx:12`. After this change, back returns to the
  previous view, not off the site. Keep the form data in component state; a
  sessionStorage draft is optional and can follow later.

### PUB-UX-06: Success and status screens give no next step
- Severity: high (the brief requires parents to know what happens next, how to check status, and who to contact)
- Where: `src/components/public/PublicRegistrationForm.tsx:163-204` (success),
  `:185-190` (full UUID in `font-mono text-xs`), `:191-195` (promise of contact
  in 1-2 working days), `:196-198` (only "Kembali ke Halaman Akademi");
  `src/components/public/PublicApplicationStatus.tsx:114-115` (input label),
  `:120` (English placeholder "e.g. a9e0c865-..."), `:215-217` (reference shown
  truncated as `slice(0, 8)…`), `:226-231` (approved: no action)
- Problem: After submit the parent sees a 36-character reference with no copy
  control and no instruction to save it. There is no link to status check, no
  contact, and no login path. The status page requires retyping the full UUID.
  An approved parent is told login instructions will arrive "sebentar lagi" with
  no button. The success title and the status page show different reference
  formats (full vs truncated).
- Recommended change:
  - Success card: heading "Pendaftaran terkirim" (sentence case). Body:
    "Simpan nomor referensi ini untuk mengecek status pendaftaran." Add a
    `Button variant="outline"` with the text "Salin nomor" and
    `aria-label="Salin nomor referensi"` that calls `navigator.clipboard.writeText`
    and shows "Nomor disalin" in a `role="status"` line. Add a primary button
    "Cek status pendaftaran" that calls a new `onCheckStatus` prop, and a WhatsApp
    button when a contact exists (PUB-UX-07).
  - Status page: show the full reference in the result card (not `slice(0, 8)`).
    Placeholder: "Tempel nomor referensi dari konfirmasi". For `approved`, add a
    primary button "Masuk sebagai wali" that calls `onLoginClick`, and keep the
    message (confirm wording with owner, see Needs owner).
  - For `not_found` (`:148-149`), remove "silakan hubungi akademi langsung" unless
    a contact is configured. Replace with "Periksa kembali nomor referensi dari
    halaman konfirmasi Anda."

### PUB-UX-07: No working contact channel, but copy tells parents to contact the academy
- Severity: high (parents who cannot reach the academy after submitting or on a not-found status are dead-ended)
- Where: `src/config/public-site.ts:11-15` (email, phone, whatsapp all `""`),
  `src/components/public/PublicSiteChrome.tsx:200-202` ("Informasi kontak akan
  segera diperbarui."), `src/components/public/PublicApplicationStatus.tsx:148-149`,
  `:251` ("hubungi akademi"), `src/components/public/PublicRegistrationForm.tsx:149`
  (409 message "Silakan hubungi akademi"), `src/components/auth/AuthShell.tsx:267`
  ("Akun Akademi" subtitle on the public chrome)
- Problem: The copy repeatedly sends parents to "the academy" but no channel is
  configured. The footer tells them contact details will be updated soon. This is
  the most common reason a parent abandons a registration.
- Recommended change: add a shared `ContactLine` component (or reuse
  `PublicFooter` contact block) that renders a WhatsApp button
  (`variant="outline"`, `h-11`, text "Chat WhatsApp") and a phone link only when the
  value is set. Pass `contact` into `PublicRegistrationForm` and
  `PublicApplicationStatus` from the same config. When the WhatsApp value is empty,
  hide every "hubungi akademi" sentence (see PUB-UX-06) rather than showing it. The
  owner must supply the number (Needs owner).

### PUB-UX-08: Registration has no consent checkbox and no privacy link
- Severity: high (required by PRD R-REG-1 and R-REG-3; registering a child without consent is a legal and trust failure)
- Where: `src/components/public/PublicRegistrationForm.tsx:99-102` (step
  advance has no consent gate), `:416-425` (last step has no consent),
  `:472-474` ("Data Anda aman" line with an emoji and no link); `docs/PRD.md:154-161`
- Problem: PRD R-REG-1 requires explicit consent to process the child's data
  (required) and a separate optional consent to use the child's photos and videos
  (optional), both stored with a timestamp. R-REG-3 requires a short Bahasa
  Indonesia privacy notice linked from the form. None is present. The trust line
  promises safety without any consent.
- Recommended change: add a consent block to step 3, above "Kirim Pendaftaran", using
  shadcn `Checkbox` if it exists in `src/components/ui/`, otherwise a native
  checkbox with `h-5 w-5` and a `Label`. Draft wording (owner must approve per PRD
  decision 5):
  - Required: "Saya menyetujui akademi memproses data anak dan data saya untuk
    keperluan pendaftaran. (wajib)"
  - Optional: "Saya mengizinkan foto dan video anak saya dipakai di media
    akademi. (opsional)"
  - Link: "Baca kebijakan privasi" to a privacy page (to be created, see Needs owner).
  Disable "Kirim Pendaftaran" until the required box is checked, and show
  "Centang persetujuan untuk melanjutkan." under the box when the parent taps
  submit without it. Replace the 🔒 line with "Data Anda hanya dipakai untuk
  memproses pendaftaran." once consent is in place. The API contract for consent
  fields was not read (not covered).

### PUB-UX-09: Tap targets under 44 px, and a link wrapping a button
- Severity: medium (mis-taps on the registration path and footer)
- Where: `src/components/ui/button.tsx:25-27` (default h-9, sm h-8, lg h-10),
  `src/components/ui/input.tsx:11` (h-9), `src/components/public/PublicSiteChrome.tsx:83`
  (hamburger h-10 w-10), `:103` (mobile link py-2.5 text-sm, about 40 px),
  `:178`, `:188-191` (footer links with no padding), `src/components/public/AcademyLandingPage.tsx:137`
  (Lihat Program h-10), `:212` ("Pelajari" text-xs), `src/components/public/CoachesPage.tsx:145-149`
  and `:288-292` (`<Link><Button/></Link>`, an `<a>` containing a `<button>`)
- Problem: Most public controls are 32-40 px tall; the brief requires 44 px. The
  registration inputs and the Lanjut/Kirim buttons are 36 px. The nested
  `<a><button>` is invalid HTML and gives two tab stops for one action.
- Recommended change:
  - Add a size `touch: "h-11 px-5"` to `buttonVariants` in `button.tsx:24-29`, and
    use `size="touch"` on public CTAs. Do not change the admin defaults.
  - On public inputs and selects (`PublicRegistrationForm.tsx`, `PublicApplicationStatus.tsx:116-123`),
    pass `className="h-11 text-base"`.
  - Hamburger: `h-11 w-11` (`PublicSiteChrome.tsx:83`). Mobile menu links:
    `py-3` (`:103`). Footer links: `py-2` with `inline-flex min-h-11 items-center`
    (`:178`, `:188-191`).
  - Replace `<Link><Button/></Link>` with `<Button size="touch" asChild><Link href="...">...</Link></Button>`
    (`CoachesPage.tsx:145-149`, `:288-292`). `Button` already supports `asChild`
    (`button.tsx:42`).

### PUB-UX-10: Registration form: input types, autocomplete, error association, heading structure, and fields
- Severity: medium (slower entry for parents on phones, and screen readers miss errors)
- Where: `src/components/public/PublicRegistrationForm.tsx:283-290` (name, no
  autocomplete), `:300-308` (phone: no `type`, no `inputMode`, no autocomplete),
  `:316-325` (email, no autocomplete), `:356-362` (child name), `:292`, `:310`,
  `:327`, `:363` (errors are unlinked `<p>`s), `:83-97` (validation and focus), `:330-345`
  (preferred contact select), `:384-392` (free-text class), `:262` (CardTitle);
  `src/components/ui/card.tsx:31-38` (CardTitle renders a `div`, so the step titles are not headings);
  `src/components/public/AcademyLandingPage.tsx:196-219` (program cards have no
  registration path)
- Problem: The phone field has no `type="tel"`, so the phone keyboard does not
  appear. Autofill is missing on name, phone, and email. Errors are not linked
  with `aria-describedby` and focus does not move to the first invalid field. The
  step titles are `div`s, so the heading outline is empty on the registration
  page. The form asks for "Metode Kontak" (optional, rarely useful when a phone
  is required) and types a class name freely, which invites typos. Program cards
  offer no "daftar kelas ini" action.
- Recommended change:
  - Phone: `type="tel" inputMode="tel" autoComplete="tel"` (`:301-306`).
  - Parent name: `autoComplete="name"`. Email: `autoComplete="email"`. Child name:
    `autoComplete="off"`.
  - Each error `<p>` gets an id (for example `id="parent-phone-error"`), the input
    gets `aria-describedby` pointing to it, and the error container gets
    `role="alert"`. In `validateStep1`/`validateStep2`, focus the first invalid
    input with a ref.
  - Replace `CardTitle` on the step titles with `<h2 className="text-lg font-semibold leading-none">`
    (`:262`); same in `PublicApplicationStatus.tsx:104`.
  - Remove the "Metode Kontak yang Disukai" field (`:330-345`). The phone is
    already required; ask the preference later if needed.
  - Change the class field (`:384-392`) to a `Select` of program names from
    `publicSiteConfig.landing.programs`, with option "Tidak yakin, bantu saya
    memilih" as the default. Keep the existing helper text.
  - Program cards: add a text button "Daftar kelas ini" in place of "Pelajari"
    (`AcademyLandingPage.tsx:212`). It calls `onRegisterClick` with the class name
    pre-filled. Program names are from config (Needs owner).

### PUB-UX-11: Registration and status leave the brand; contrast fails; admin chrome is stacked on top
- Severity: medium (visual break in the journey, and white on emerald fails AA)
- Where: `src/components/public/PublicRegistrationForm.tsx:447-455` (Lanjut uses
  shadcn primary; Kirim uses `bg-emerald-600 hover:bg-emerald-700`),
  `:175-178`, `:236-239` (emerald and generic greys), `:215-221` (second sticky
  bar); `src/components/public/PublicApplicationStatus.tsx:92-99` (second sticky
  bar), `:131` (default primary button); `src/components/auth/AuthShell.tsx:254-272`
  (the admin-style header with "Akun Akademi" and a Database icon, rendered above the
  public forms), `:480-484` (footer)
- Problem: The journey goes from dark green and lime to a white shadcn card with
  near-black and emerald buttons. White text on `emerald-600` (#059669) measures
  about 3.8:1, below the 4.5:1 AA minimum for 14 px text. On phones the public
  forms show two stacked headers, which takes about 150 px of the first screen
  before the form starts.
- Recommended change: render the registration and status views without the AuthShell
  header and footer. In `AuthShell.tsx`, return early for `mode === "public"` and
  `view === "registerForm" | "applicationStatus"` before line 254, so the public
  component provides the only header. Restyle the forms on the brand tokens from
  PUB-UX-12: page background `bg-brand-paper`, card `bg-white` with
  `border-brand-ink/10`, primary buttons `bg-brand-lime text-brand-ink
  hover:bg-brand-lime-hover`, and the success icon `text-brand-deep`. Remove
  `bg-emerald-600` and the emerald status colours, keeping an emerald or rose
  colour only for the status banner. Measured: brand ink on lime is about 11:1.

### PUB-UX-12: One-off hex values, no brand tokens, and a dead legacy landing page
- Severity: medium (consistency and maintenance; makes the brand hard to change)
- Where: `src/app/globals.css:46-79` (only shadcn neutrals, no brand tokens),
  `:65` (`--ring` is grey, `oklch(0.708 0 0)`, so focus rings on dark green are weak),
  `src/components/public/AcademyLandingPage.tsx` (many hex literals such as
  `#08251a`, `#c8e600`, `#103a29`), `src/components/public/PublicSiteChrome.tsx:28`,
  `:76`, `:119`, `src/components/public/PublicLandingPage.tsx` (entire file: not
  imported anywhere, uses `#f7f8f3`, `#718078` (about 3.9:1 on `#f7f8f3`), an
  emoji placeholder at line 447, and "Main navigation" at line 138), `src/components/public/CoachesPage.tsx`
  (same hex set)
- Problem: The approved palette is written as literals across several files, so a
  colour change means many separate edits. The focus ring on dark pages uses the grey
  shadcn ring, which gives low contrast. Geist (`layout.tsx:2-9`) has no italic face,
  so `font-black italic` is a synthesized oblique. `PublicLandingPage.tsx` is dead
  code that still carries English and emoji.
- Recommended change: Token changes (below). Replace literals with `bg-brand-ink`,
  `bg-brand-deep`, `bg-brand-lime`, `text-brand-lime`, `text-brand-mist`,
  `bg-brand-paper`. Use `focus-visible:ring-brand-lime` on public CTAs. Delete
  `PublicLandingPage.tsx` after confirming no import (the grep found none).
  Keep one radius per role: cards `rounded-xl`, buttons `rounded-md`, and remove
  the mixed `rounded-lg/2xl/3xl` on public cards.

#### Token changes
Add to `src/app/globals.css`, under `:root`, and map in `@theme inline`. All
values are already in use in `src/components/public/*`, so this is not a new
palette:

| Token (Tailwind class) | Value | Use |
|---|---|---|
| `--color-brand-ink` (`bg-brand-ink`, `text-brand-ink`) | `#08251a` | page dark, text on lime |
| `--color-brand-deep` (`bg-brand-deep`) | `#103a29` | cards and sections on dark |
| `--color-brand-lime` (`bg-brand-lime`, `text-brand-lime`) | `#c8e600` | primary CTA, eyebrows |
| `--color-brand-lime-hover` (`hover:bg-brand-lime-hover`) | `#d9f528` | CTA hover |
| `--color-brand-paper` (`bg-brand-paper`) | `#f5f5ef` | light sections |
| `--color-brand-mist` (`text-brand-mist`) | `#a7b2aa` | muted text on dark (7.4:1 on ink) |

Do not change the shadcn `--ring` token; apply the lime ring at the component.

### PUB-UX-13: Images bypass next/image, a third-party favicon, and an unsplash helper
- Severity: medium (bandwidth and privacy cost on every page; the brief requires next/image)
- Where: `src/components/public/PublicSiteChrome.tsx:253-262` (plain `<img>` with
  `loading`/`fetchPriority`), `src/config/public-site.ts:1` (`unsplash()` helper
  returns `""` but suggests third-party URLs), `src/app/layout.tsx:21-23`
  (favicon loaded from `z-cdn.chatglm.cn`), `next.config.ts:3-9` (no `images`
  block; no remote host is allowed)
- Problem: Photos are plain `<img>` tags, so no resizing, format conversion, or
  `sizes` is applied. The `unsplash` helper invites third-party photo URLs, which
  would add a request to another host on each page view. The favicon already
  comes from a third-party host on every page.
- Recommended change:
  - In `PhotoPlaceholder`, render `next/image` with `fill` and a `sizes` prop
    (for example `sizes="(min-width:1024px) 33vw, (min-width:640px) 50vw, 100vw"`),
    keeping the wrapper's aspect class as the declared ratio. Max rendered size is
    1280 px wide for the hero. Set `priority` only on the hero image.
  - Remove the `unsplash` helper from `public-site.ts`. Image paths should be
    local assets or the owner's own storage host. Add `images.remotePatterns` in
    `next.config.ts` for that host only, once it exists.
  - Replace the favicon in `layout.tsx:21-23` with a local file in `src/app/`
    (for example `icon.svg`) once the owner supplies the logo.
  - Declare aspect classes on every image slot. The current slots already use
    `aspect-[4/3]`, `aspect-[16/10]`, and `aspect-video`; keep those.

### PUB-UX-14: Visitor-facing copy: English strings, an English date formatter, and wording that sounds internal
- Severity: medium (the brief requires Bahasa Indonesia throughout; the date format rule is explicit)
- Where: `src/components/public/PublicApplicationStatus.tsx:81-87` (hand-written
  English month names and UTC time, instead of the Indonesian helpers in
  `src/lib/parent-ui/format.ts`), `:120` (English placeholder);
  `src/components/public/AcademyLandingPage.tsx:78` and `:83` ("Menampilkan
  pratinjau", "preview", shown to parents), `:289` ("akan diumumkan oleh admin"),
  `:265-266` and `:352-355` (eyebrow and heading both say "Jadwal Latihan" and
  "Pelatih Kami"), `:212` ("Pelajari" jumps to `#about`), `:146-150` ("academy" in
  a label); `src/components/public/PublicSiteChrome.tsx:93` ("Mobile navigation");
  `src/config/public-site.ts:174` ("Match Preparation"), `:24-25` (English hero
  title, unused by the live page but easy to pick up later); `src/components/auth/AuthShell.tsx:267`
  ("Akun Akademi")
- Problem: The date formatter ignores the project's Indonesian helper and uses UTC,
  so times can be off by seven hours for WIB parents. "Menampilkan pratinjau" tells
  a parent the page is unfinished. "Diumumkan oleh admin" is staff jargon. Duplicate
  eyebrows and headings look like placeholder copy.
- Recommended change:
  - Replace `formatDate` in `PublicApplicationStatus.tsx:81-87` with the helper
    `formatDateTime` from `@/lib/parent-ui/format` (`:21-35`), which uses `id-ID`.
    Use the helper's output unchanged; do not add a new format.
  - Notice (`AcademyLandingPage.tsx:78`, `:83`): "Sebagian informasi belum dapat
    dimuat. Silakan muat ulang halaman." (drop "pratinjau").
  - Schedule empty (`:289`): "Jadwal latihan segera kami umumkan. Tanyakan jadwal
    terbaru kepada kami."
  - Change eyebrow text to short labels so titles do not repeat: `:265` "Jadwal",
    `:352` "Tim", `:323` "Galeri". Keep the h2 text.
  - Placeholder (`PublicApplicationStatus.tsx:120`): "Tempel nomor referensi dari
    konfirmasi Anda".
  - `PublicSiteChrome.tsx:93`: `aria-label="Navigasi seluler"`.
  - Replace the English config strings with Indonesian, or delete them. Drop
    `public-site.ts:24-25` if unused, and change `:174` to "Persiapan Pertandingan"
    if the owner wants that video title kept (Needs owner).
  - Show the first-load CMS fallback without flicker: start in a neutral loading
    state (see PUB-UX-01) instead of showing config copy first.

### PUB-UX-15: Gallery, video, and the loading and error states for CMS content
- Severity: medium (error and empty states for the CMS-backed sections are untested and inconsistent)
- Where: `src/components/public/AcademyLandingPage.tsx:74-76` (404 returns silently:
  no notice and the config copy shows as if published), `:77-80` (error notice),
  `:320-347` (gallery renders only from CMS, so empty is fine); `src/components/public/CoachesPage.tsx:87-96`
  (same silent 404); `src/components/public/AcademyLandingPage.tsx:103-107`
  (the notice is `role="status"` but sits outside `<main>`); `src/components/public/PublicRegistrationForm.tsx:430-435`
  (submit error has no `role="alert"`)
- Problem: A 404 from the landing API (not published) silently shows config copy
  with the placeholder images, so the parent sees unreviewed content. An error
  shows a status line but no retry action. Submit errors are not announced to
  screen readers.
- Recommended change: on 404, show the neutral notice above and no config
  content. On error, add "Coba lagi" (`Button variant="outline"`, `h-11`) that refetches. Give
  the registration submit error `role="alert"` (`PublicRegistrationForm.tsx:430`).
  Keep the notice in the page's `<main>` for screen readers.

## What already works (keep)

- `lang="id"` is set on the root `<html>` (`src/app/layout.tsx:43`).
- The brand direction matches the mockup: dark green, lime accent, bold italic
  display headings, and the 4-highlight strip (`AcademyLandingPage.tsx:167-179`).
- Contrast of the main pairs is good by estimate: lime `#c8e600` on ink
  `#08251a` is about 11:1, muted `#a7b2aa` on ink about 7.4:1, and `text-white/50`
  on ink about 5:1 (AA for text).
- Icon-only controls have names: hamburger `aria-label` and `aria-expanded`
  (`PublicSiteChrome.tsx:84-86`), video play button with the video title
  (`:308`). Decorative icons are `aria-hidden` throughout.
- `aria-current="page"` on nav items (`PublicSiteChrome.tsx:57`, `:101`).
- YouTube embeds are click-to-play, `youtube-nocookie.com`, and loaded only after
  the click (`PublicSiteChrome.tsx:285-300`). This is the right cost pattern.
- Hero photo is `priority`, other photos are lazy (`PublicSiteChrome.tsx:258-259`).
- Empty CMS sections are hidden rather than shown empty: the landing coaches
  section, the gallery, and the location block are conditional
  (`AcademyLandingPage.tsx:349`, `:320`, `:375`).
- The schedule section has a sensible empty line rather than a broken table
  (`AcademyLandingPage.tsx:288-290`).
- Registration validation messages are in Bahasa Indonesia and inline
  (`PublicRegistrationForm.tsx:83-97`). Submit is disabled while sending
  (`:453`), and an idempotency key prevents double submission (`:113-115`).
- The date-of-birth input caps the date at today (`:373`) and the 422/409/429
  messages are specific and in Bahasa Indonesia (`:144-151`).
- Status banner colours carry a text label as well as colour (`PublicApplicationStatus.tsx:169-196`).
- Footer copyright year is computed, not hard-coded (`PublicSiteChrome.tsx:217`).

## Needs owner (content or decisions)

- Contact details: WhatsApp (required), phone, email, and social links. All are
  empty in `src/config/public-site.ts:11-20`. Drives PUB-UX-07.
- Photos: hero, about, programs, training grid, coach portraits, and the gallery.
  All image sources are empty (`public-site.ts`, `unsplash()` returns `""`). Owner
  to supply files or storage URLs.
- Video IDs for the hero and `/coaches` (`public-site.ts:30`, `:158`, `:176`).
- Coaches: names, roles, bios, and portraits. The CMS list is empty and
  `profiles` in config is `[]` (`public-site.ts:105`).
- Class names and age groups: SEMANGAT, MEMBARA, ADVANCE and their "Kelompok usia"
  labels (`public-site.ts:38-63`) are in the repo, not confirmed by the owner.
  The class select (PUB-UX-10) depends on them.
- Schedule rows, address, and map link (CMS). The schedule and location sections
  are hidden or show empty copy until supplied.
- Prices: the public page shows none. Decide whether fees appear on the public
  page (if yes, format with `formatRupiah`). Do not invent amounts.
- Turnaround promise "1-2 hari kerja" (`PublicRegistrationForm.tsx:192`,
  `PublicApplicationStatus.tsx:223`) and the approved message that says login
  instructions will follow (`PublicApplicationStatus.tsx:228-229`). Confirm both.
- Consent wording and the privacy notice page (PRD decision 5 says the owner
  approves the designer's draft). Drafts are in PUB-UX-08.
- Headline and brand voice. The live headline is Indonesian; the mockup uses
  English ("PLAY. LEARN. GROW."). Confirm the language and the tagline.
- Display typeface: Geist has no italic, so the italic headings are synthesized.
  Decide whether to load a display face with an italic.
- Gallery and video media: confirm no child in gallery items is identifiable
  without media consent (PRD R-REG-2), since gallery items come from the CMS.
- Out of scope but noticed: `AcademyLandingPage.tsx:384-386` and
  `PublicLandingPage.tsx` (dead) render `mapUrl` into `href` without a scheme
  allowlist. Raise with the security owner.

## Not covered and why

- Pixel layout at 360, 768, and 1280 px, including the headline clipping estimate
  (PUB-UX-03) and the CTA fold estimate (PUB-UX-04): needs browser.
- Horizontal scroll: needs browser, since `overflow-hidden` hides it.
- Actual contrast of the grey focus ring on dark pages (PUB-UX-12): needs
  browser to measure the composited colour.
- Keyboard tab order, visible focus, screen-reader output, and the Radix Select
  on mobile: needs browser and assistive technology.
- Back-button and refresh behaviour, and whether `router.push("/domain")` remounts
  the login card (PUB-UX-05): needs browser.
- Hydration flash of config copy before CMS data loads (PUB-UX-14): needs browser
  with throttled network.
- Sticky header height and the open mobile menu over content: needs browser.
- Whether `/api/public/register` accepts consent fields (PUB-UX-08) and what
  `/api/public/application` returns: API not read; out of this UX pass.
- Date output of `formatDateTime`: helper not run; the format is not invented here.
- Image loading cost: no network trace; judged from code only.
