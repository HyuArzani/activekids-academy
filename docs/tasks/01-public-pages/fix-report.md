# Fix report: public pages, round 1

Scope: `docs/tasks/01-public-pages/fix-task.md`, items 1-30. Branch `qa-loop/public-pages`. Nothing committed, pushed, migrated or run against a database. The dev server was not started.

## Items (1-30): done | not done (why) | changed approach (why)

Summary: 30 done, 0 not done, 6 with a changed approach (items 9, 13, 16, 18, 22, 25; details below).

### Group 1: public API input handling
1. Done. `/api/public/landing` returns 422 for a missing or malformed `academyId`, 404 for an unknown academy, and never 500 for those inputs.
2. Done. `/api/public/register`: malformed academy gives 422 (was 502), unknown academy gives 404 (was 409).
3. Done. Phone rule in `src/lib/domain/public-validation.ts` (`normalizeIndonesianPhone`): spaces and dashes stripped, `08`, `628` or `+628` prefix, 9 to 13 digits after the prefix. Stored in normalized form. 422 on the `parentPhone` field.
4. Done. Messages from these routes are Indonesian (`src/lib/domain/public-http.ts`, `src/lib/domain/public-validation.ts`, the three route files). `code` values unchanged.
5. Done. Register rejects bodies over 32 KB with 413 (checked by Content-Length and by streamed bytes) and non-JSON content types with 415. Both use the existing `VALIDATION_FAILED` code with the HTTP status set to 413 or 415. No new code was added.
6. Done. `/api/public/application` uses the same UUID check and Indonesian messages. Unknown reference is 404 with "Pendaftaran tidak ditemukan. Periksa kembali nomor referensi Anda.".

### Group 2: registration form behaviour
7. Done. The idempotency key is regenerated when the body (without the key) changes after a submit, so a corrected form is not stuck on 409.
8. Done. Phone: `type="tel"`, `inputMode="tel"`, `autoComplete="tel"`. Email: `type="email"`, `autoComplete="email"`. Parent name: `autoComplete="name"`. Birth date: `type="date"`. Errors linked with `aria-describedby`, `aria-invalid` set, submit error has `role="alert"`.
9. Done, changed approach. Step titles are `<h2>`. Client phone and email rules use the same helpers as the server. Messages are shown with the same wording. The email message changed from "Format email tidak valid" to "Email harus berupa alamat email yang valid." to match the server text.
10. Done, checked statically only. Inputs and primary buttons are `h-11`. Navbar and footer links are `min-h-11`. No `<Link>` wraps a `<Button>` any more in the public area (`Button asChild` where needed). Not measured in a browser.

### Group 3: flow and navigation
11. Done. "Daftar" is always visible in the navbar. "Cek Status" is in the nav and the mobile menu.
12. Done. Public views live in the URL (`/domain?view=register`, `?view=status`, `&ref=<id>`, `?view=login`). Router navigation is used. The form draft is stored in `sessionStorage` (`ak-pendaftaran-draft`) and restored after hydration with `useSyncExternalStore`, which avoids setState in an effect. It is cleared after success.
13. Done, changed approach. Success view shows the reference with a "Salin" button, "Cek Status Pendaftaran" and one sentence "Akademi akan meninjau pendaftaran ini.". The "1-2 hari kerja" claim is removed. The success screen's "Kembali ke Halaman Akademi" button is kept.
14. Done. Approved status shows "Masuk sebagai wali" (`h-11`). The WhatsApp button renders only when a number is configured.

### Group 4: empty content must not look broken
15. Done. Missing hero or about image, program images, gallery, videos, schedule, location and contact or social links are not rendered. "menyusul", "akan diperbarui" and "segera" no longer appear in the public components. Play button has no disabled state.
16. Done, changed approach. `/coaches` with no CMS coaches shows the neutral line "Daftarkan anak Anda untuk berlatih bersama tim pelatih kami." and the "Gabung Sekarang" button. No "0 pelatih" and no placeholder profiles. The coaches link is hidden from the nav and the footer when the list is empty. Videos and training photos sections render only when content exists.
17. Done. Contact sentences appear only when `hasContact` is true.
18. Done, changed approach. Landing fallback in `src/app/api/public/landing/route.ts` takes every string from `src/config/public-site.ts`. "Match Preparation" is now "Persiapan Pertandingan". "Pelatih Berpengalaman" is removed from highlights. Class names are left alone. The fallback title is `hero.title` plus `hero.accentTitle` ("MAIN. BELAJAR. BERKEMBANG.").
19. Done. A failed landing request shows "Konten akademi belum dapat dimuat." with a "Coba lagi" button (role=status). The same pattern is used on `/coaches` ("Konten pelatih belum dapat dimuat.").

### Group 5: brand consistency and copy
20. Done. Registration and status views render inside `PublicNavbar` and `PublicFooter` (`AuthShell`). The top bars in `PublicRegistrationForm` and `PublicApplicationStatus` are removed. Cancel is a "Batal" button at the bottom of step 1. The status page has a "Kembali ke halaman akademi" button under the card.
21. Done. Primary buttons use the landing CTA style (`bg-[#c8e600]`, text `#08251a`, hover `#d9f528`). Contrast of `#08251a` on `#c8e600` is about 11.5:1 by my calculation. Not measured with a tool.
22. Done, changed approach. Status dates use `formatDateTime` from `src/lib/parent-ui/format.ts` (Asia/Jakarta, shown with "WIB"). "pratinjau" and "diumumkan oleh admin" are removed. The duplicate heading is gone with the top bar. The English placeholder "e.g. a9e0c865-…" is now "Tempel nomor referensi dari konfirmasi Anda". "Pelajari" (landing) scrolls to `#programs`.
23. Done. `src/app/not-found.tsx` is added. It uses Indonesian copy, `PublicNavbar` and `PublicFooter`, the public colours, and a link to `/`. No inline `style` attributes.
24. Done. The `z-cdn.chatglm.cn` icon and the template `keywords` are removed from `src/app/layout.tsx`. `src/app/icon.svg` is added (lime ball on dark green). `lang="id"` is confirmed.

### Group 6: security headers
25. Done, changed approach. The pure builders are in `src/lib/security/headers.ts` (`buildContentSecurityPolicy`, `buildSecurityHeaders`) and `src/proxy.ts` calls them. Changed approach: the proxy file exports only `proxy` and `config`, because Next's proxy docs say a proxy file must export a single function. `'unsafe-eval'` is added only when not production. `style-src-attr 'unsafe-inline'` is added. HSTS is sent only in production.
26. Done. Security headers for pages and API routes are set only in `src/proxy.ts`. `next.config.ts` keeps `nosniff` only for `/_next/static`, `/_next/image` and `/favicon.ico`, the paths the proxy matcher excludes. A comment in the file says so.

### Group 7: cleanup and project gate
27. Done. Grep found no importers of `src/components/public/PublicLandingPage.tsx`. The file is deleted. The Unsplash helper is removed from `src/config/public-site.ts` and its 18 calls return `""`. No type or helper needed moving.
28. Done. The three originally failing tests were all stale expectations, not code bugs:
    - `tests/component/layout-language.test.ts:47` expected the old "Futsal" metadata and the chatglm icon. Item 24 removed them. Updated to the new metadata.
    - `tests/component/public-language-consistency.test.ts:209` expected "scripts/provision-admin.ts" and "Argon2id" in `AuthShell`. Neither was in HEAD's `AuthShell.tsx`. Changed to assert they are not shown to visitors.
    - `tests/component/public-pages.test.ts:30` expected the placeholder coach "Coach 01". HEAD's config has `profiles: []`. Changed to assert the empty list.
    Other updates were needed because of intended copy changes in this round: "Kembali ke Akademi" to "Kembali ke halaman akademi", "Format email tidak valid" to the new email message, "Menampilkan pratinjau" to an absence check, and two coaches assertions to CMS-driven videos and training photos.
29. Done. `scripts/provision-qa-accounts.ts`: `prepared` is typed, `creds[key]` is guarded with `fail(...)` (unreachable in a normal run), `kept.at(-1)` replaces the indexed read. `scripts/qa-preflight.ts`: `export {};` added. Neither script was executed (they read the database and write `.env`).
30. Done for touched files. No lint errors in any file this round touched. The 21 lint errors in the repo are in files not touched here (see Commands).

## Files changed

Modified:
- `next.config.ts`
- `scripts/provision-qa-accounts.ts`
- `scripts/qa-preflight.ts`
- `src/app/api/public/application/route.ts`
- `src/app/api/public/landing/route.ts`
- `src/app/api/public/register/route.ts`
- `src/app/domain/page.tsx`
- `src/app/layout.tsx`
- `src/app/page.tsx`
- `src/components/auth/AuthShell.tsx`
- `src/components/public/AcademyLandingPage.tsx`
- `src/components/public/CoachesPage.tsx`
- `src/components/public/PublicApplicationStatus.tsx`
- `src/components/public/PublicRegistrationForm.tsx`
- `src/components/public/PublicSiteChrome.tsx`
- `src/config/public-site.ts`
- `src/lib/domain/registration.ts`
- `src/proxy.ts`
- `tests/component/layout-language.test.ts`
- `tests/component/public-language-consistency.test.ts`
- `tests/component/public-pages.test.ts`
- `tests/component/registration-concurrency.test.ts` (fixture phone)
- `tests/integration/api/guardian-resolution.test.ts` (fixture phone)
- `tests/integration/api/rate-limit-headers.test.ts` (fixture phone)
- `tests/integration/api/registration-ip-trust.test.ts` (fixture phone)
- `tests/integration/api/stage-7b1-corrections.test.ts` (fixture phone)

Added:
- `src/app/icon.svg`
- `src/app/not-found.tsx`
- `src/lib/domain/public-http.ts`
- `src/lib/domain/public-validation.ts`
- `src/lib/security/headers.ts`
- `tests/component/public-fix-round.test.ts`
- `tests/integration/api/public-input-validation.test.ts`
- `tests/unit/public-security-headers.test.ts`
- `tests/unit/public-validation.test.ts`
- `docs/tasks/01-public-pages/fix-report.md` (this file)

Deleted:
- `src/components/public/PublicLandingPage.tsx` (no importers)

No migration. No `.env` file touched. `tsconfig.tsbuildinfo` restored after each `tsc` run.

## Tests added or changed

Added:
- `tests/integration/api/public-input-validation.test.ts` (23 tests): landing 422, 404 and fallback; register malformed academy 422, unknown academy 404, phone rules, Indonesian messages, 415, charset, 413 with and without Content-Length; application 422, 404 and minimal view.
- `tests/unit/public-validation.test.ts` (phone normalization, UUID shape, email, Indonesian issue text).
- `tests/unit/public-security-headers.test.ts` (CSP production and development, `style-src-attr`, HSTS rule, other headers).
- `tests/component/public-fix-round.test.ts` (18 static checks for groups 2-5 and the 404 page).

Changed (stale expectations or intended copy changes): `tests/component/layout-language.test.ts`, `tests/component/public-language-consistency.test.ts`, `tests/component/public-pages.test.ts`.

Changed (fixture phones moved to valid Indonesian 08 numbers): `registration-concurrency.test.ts`, `guardian-resolution.test.ts`, `rate-limit-headers.test.ts`, `registration-ip-trust.test.ts`, `stage-7b1-corrections.test.ts`.

## Commands run and results

Environment for tests: `DATABASE_URL=` and `TEST_DATABASE_URL=` cleared. No output mentioned supabase.com.

- `bunx tsc --noEmit`: no output, no errors. Before this round it reported 10 errors in the two scripts. `git checkout tsconfig.tsbuildinfo` run afterwards.
- `bun run lint`: `✖ 585 problems (21 errors, 564 warnings)`. All 21 errors are in files this round did not touch (`src/components/admin/AdminShell.tsx`, `PackagesManagement.tsx`, `PaymentsManagement.tsx`, `RegistrationsManagement.tsx`, `src/components/coach/CoachPortal.tsx`, `src/components/parent/ChildPlans.tsx`, `src/components/ui/carousel.tsx`, `src/hooks/use-mobile.ts`). Warnings in touched files: `src/lib/domain/registration.ts` unused `createStudent` and `createEnrollment` (already present at HEAD); the `MessageSquare` warning in the registration form was fixed.
- `bunx eslint <touched files>`: no output (clean).
- `bun test tests/unit`: `81 pass`, `0 fail` (`Ran 81 tests across 6 files`).
- `bun test tests/component`: `122 pass`, `0 fail` (`Ran 122 tests across 19 files`). Before this round: 104 tests, 6 failing.
- `bun test tests/integration/api/registration.test.ts`: `25 pass`, `0 fail`.
- `bun test tests/integration/api/registration-ip-trust.test.ts`: `18 pass`, `0 fail`.
- `bun test tests/integration/api/cms.test.ts`: `13 pass`, `0 fail`.
- `bun test tests/integration/api/public-input-validation.test.ts`: `23 pass`, `0 fail` (after one expectation fixed: fallback title is `hero.title` plus `hero.accentTitle`).
- `bun test` on the fixture-changed files: guardian-resolution `7 pass, 0 fail`; rate-limit-headers `24 pass, 0 fail`; stage-7b1-corrections `16 pass, 0 fail`.

Not run: the whole `tests/integration` folder (not required), `db:migrate`, `db:seed`, `db:reset`, the two QA scripts (they touch the database and `.env`), the dev server, and a browser check.

## Things QA should look at closely

1. Browser check for the 44 px targets and the header at 360 px and 640 px. Only static checks were run.
2. 404 page: request an unknown URL on a running server and check that it renders with the navbar and footer, and returns 404.
3. CSP and HSTS: check the response headers in development (no HSTS, `'unsafe-eval'` present) and in production (HSTS present, no `'unsafe-eval'`). Check that the registration and status pages still render with no console CSP errors.
4. Draft persistence: fill the registration form, refresh on `?view=register`, and confirm the values return. Confirm back and forward move between landing, form and status.
5. Interpretations to confirm: a 404 from the landing API is shown as a failure with "Coba lagi" (not silently ignored). 413 and 415 use `VALIDATION_FAILED` with those HTTP statuses. "Pelajari" scrolls to `#programs`. The highlights list now has three entries.
6. Owner decisions still open: keep "ADVANCE", "SEMANGAT" and "MEMBARA" program names; config `coaches.trainingVideos` is now unused (its entries have empty `videoId` and are hidden). It can be removed in a later pass.
7. Hero clipping at 360 px (PUB-UX-03) is out of this round and not checked.
8. The phone rule is the same on client and server. Spot-check one number with a space and a dash, and one `+62` number with a 14-digit tail (rejected).
9. Scripts `scripts/provision-qa-accounts.ts` and `scripts/qa-preflight.ts` compile now but have not been run. Run them only in the QA environment.
10. Remaining lint errors in admin, coach, parent and UI files belong to their own passes.
