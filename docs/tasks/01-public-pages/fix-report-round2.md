# Fix report: public pages, round 2

## Items (1-6)

1. **Nav and footer links to empty sections (PUB-QA-20): done.** One pure rule, `computeHiddenNav(page, config)` in `src/components/public/public-nav.ts:43`. Used by the landing page (`AcademyLandingPage.tsx`), the coaches page (`CoachesPage.tsx`), the 404 page (`src/app/not-found.tsx`, config only), and the register and status views. Those two views load the landing response through `usePublicNavHidden` (`src/components/public/use-public-nav-hidden.ts`). `hiddenNavFor` (`public-nav.ts`) hides all three links until the response for the academy in the URL has arrived, and keeps them hidden on failure. Changed approach: the coaches rule now also counts config coach profiles, as the spec's rule says. Config profiles are `[]` today, so the coaches page behaves the same. The landing page's rule is unchanged.
2. **`/coaches` uses the academy from the URL (PUB-QA-22): done.** `CoachesPage.tsx` reads `?academyId=` through `publicAcademyIdFromParam` (`src/lib/domain/public-academy.ts`). `src/app/coaches/page.tsx` wraps the page in `<Suspense>`. Changed approach: `hrefWithAcademy` keeps `academyId` on the nav, footer and register links for non-default academies. The default id lives in one constant, `DEFAULT_PUBLIC_ACADEMY_ID`, now used by AuthShell, the landing page, the coaches page and the landing API route.
3. **Success screen no longer returns after leaving it (PUB-QA-25): done.** After a successful submit, `PublicRegistrationForm` calls `onSubmitted`. AuthShell then `router.replace`s the URL to `?view=register&terkirim=1`. `resolveRegistrationReturn` (`src/components/public/registration-return.ts`) shows the success screen only when that marker and a valid stored record are both present. Otherwise it clears the stored record, and the form is keyed on the marker so it remounts blank. A refresh on the success screen still shows it.
4. **Restored `authors` assertion (PUB-QA-26): done.** `tests/component/layout-language.test.ts:50` asserts `authors: [{ name: "ActiveKids Academy" }]`.
5. **Stray file (PUB-QA-27): done.** `scratchpad-check.test.ts` deleted (it was tracked, so the deletion shows in `git status`).
6. **Real tests for items 1 to 3: done.** Three new unit files call the pure functions with data. No string-presence tests were added. `public-fix-round.test.ts` is unchanged.

## Files changed

Modified:
- `src/app/api/public/landing/route.ts` (default id from the shared constant)
- `src/app/coaches/page.tsx` (Suspense boundary)
- `src/app/not-found.tsx` (nav and footer hidden via `computeHiddenNav(null, publicSiteConfig)`)
- `src/components/auth/AuthShell.tsx` (`usePublicNavHidden`, `terkirim` marker, `hrefWithAcademy` in public links, `academyId` on nav and footer)
- `src/components/public/AcademyLandingPage.tsx` (`computeHiddenNav`, `academyId` on nav and footer)
- `src/components/public/CoachesPage.tsx` (`useSearchParams` for academy, `computeHiddenNav`, `academyId` on links)
- `src/components/public/PublicRegistrationForm.tsx` (`terkirim` and `onSubmitted` props, `resolveRegistrationReturn`, clear-on-leave effect)
- `src/components/public/PublicSiteChrome.tsx` (`academyId` prop on navbar and footer, links through `hrefWithAcademy`)
- `tests/component/layout-language.test.ts` (item 4)
- `scratchpad-check.test.ts` (deleted, item 5)

Added:
- `src/lib/domain/public-academy.ts`
- `src/components/public/public-nav.ts`
- `src/components/public/use-public-nav-hidden.ts`
- `src/components/public/registration-return.ts`
- `tests/unit/public-nav.test.ts`
- `tests/unit/public-academy.test.ts`
- `tests/unit/registration-return.test.ts`
- `docs/tasks/01-public-pages/fix-report-round2.md` (this file)

Not changed: `tsconfig.tsbuildinfo` and `next-env.d.ts` (the build rewrote `next-env.d.ts`; restored with `git checkout`). No migration, no admin, coach or parent files.

## Tests added or changed

Added (27 tests, all pass):
- `tests/unit/public-nav.test.ts`: `computeHiddenNav` with nothing set, all content set, CMS coaches only, config coaches only, schedules, each contact channel alone (phone, email, WhatsApp, social link), CMS contact used when config has none, shipped config for the 404. `hiddenNavFor` with not loaded, loaded for another academy, and loaded for this academy.
- `tests/unit/public-academy.test.ts`: `publicAcademyIdFromParam` for null, blank, padded and valid values; `hrefWithAcademy` for default, other academy, hash links and encoding.
- `tests/unit/registration-return.test.ts`: marker with record shows success; refresh keeps the record; no marker clears; marker without record; malformed record never shown.

Changed:
- `tests/component/layout-language.test.ts:50`: `toContain("authors:")` changed to `toContain('authors: [{ name: "ActiveKids Academy" }]')`. This restores the exact value PUB-QA-26 asked for. No other assertion was changed.

## Commands run and results

- `bunx tsc --noEmit`: exit 0, no output. `git checkout tsconfig.tsbuildinfo` afterwards (file unchanged).
- `bunx eslint` on all touched and new files: `✖ 1 problem (0 errors, 1 warning)`. The warning is `AcademyLandingPage.tsx:104` non-null assertion, which was there before.
- `NODE_ENV=production bun run build`: exit 0. `✓ Compiled successfully in 16.8s`, `Finished TypeScript in 24.1s`, route table printed, `ƒ Proxy (Middleware)`. Full log at `C:/Users/hyuar/AppData/Local/Temp/build.txt`. `next-env.d.ts` reverted.
- `DATABASE_URL= TEST_DATABASE_URL= bun test tests/unit`: `123 pass`, `0 fail`, `Ran 123 tests across 10 files`.
- `DATABASE_URL= TEST_DATABASE_URL= bun test tests/component`: `118 pass`, `4 fail`, `Ran 122 tests across 19 files`. The 4 failures are the known ones: `admin-student-class-language.test.ts:54` ("Dasbor"), `dashboard-overview-language.test.ts:22` ("Akademi"), `public-language-consistency.test.ts:168` ("Tervalidasi"), `public-language-consistency.test.ts:184` ("Authenticated").
- Integration, one file per run, no `supabase.com` in any output:
  - `registration.test.ts`: 25 pass, 0 fail
  - `public-input-validation.test.ts`: 23 pass, 0 fail
  - `cms.test.ts`: 13 pass, 0 fail
  - `guardian-resolution.test.ts`: 7 pass, 0 fail
  - `rate-limit-headers.test.ts`: 24 pass, 0 fail
  - `registration-ip-trust.test.ts`: 18 pass, 0 fail
  - `stage-7b1-corrections.test.ts`: 16 pass, 0 fail
- Not run: the whole `tests/integration` folder, `admin-attendance.test.ts`, `admin-coach-assignments.test.ts` (as in the task's rules).

## Things QA should look at closely

- Browser behaviour is untested. Check the success screen in a browser: submit, refresh, then "Daftar" in the header must show a blank form. Check the `?academyId=` links on `/coaches`, register and status.
- The register and status nav show no links for the first moment while the landing response loads, by design.
- `/domain?view=register&terkirim=1` is a new URL state. A typed URL with the marker and a stored record shows the success screen.
- Unsent typed data is still kept in sessionStorage (round 1 behaviour). Only the success reference is cleared.
- The coaches nav rule now also counts config coach profiles (see item 1).
- Not covered: the 4 known component failures (not edited, owner decision), PUB-QA-21, 23, 24 (not started, per the task).
