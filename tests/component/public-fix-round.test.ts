/**
 * Static checks for the pass 1 public-pages fix round (groups 2-5).
 *
 * These read the component source, as the other component tests do. They
 * guard the behaviour that the QA items depend on: 44px targets, no
 * placeholder copy, no duplicate headers, Indonesian error text, URL-driven
 * public views, and the 404 page.
 */
import { test, expect } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dir, "../..");
const read = (rel: string) => readFileSync(resolve(root, rel), "utf-8");

const registration = read("src/components/public/PublicRegistrationForm.tsx");
const status = read("src/components/public/PublicApplicationStatus.tsx");
const chrome = read("src/components/public/PublicSiteChrome.tsx");
const landing = read("src/components/public/AcademyLandingPage.tsx");
const coaches = read("src/components/public/CoachesPage.tsx");
const authShell = read("src/components/auth/AuthShell.tsx");
const layout = read("src/app/layout.tsx");
const config = read("src/config/public-site.ts");

test("registration: the form has no top bar and cancel sits at step 1", () => {
  expect(registration).not.toContain("sticky top-0");
  expect(registration).not.toContain("Kembali ke akademi");
  expect(registration).toContain("Batal");
  expect(registration).not.toContain("academyName");
});

test("registration: primary buttons use the landing CTA colours, not emerald", () => {
  expect(registration).toContain("bg-[#c8e600]");
  expect(registration).not.toContain("bg-emerald-600");
});

test("registration: inputs are 44px tall and wire errors to their fields", () => {
  expect(registration).toContain("h-11 text-base");
  expect(registration).toContain('aria-describedby={errors.parentPhone ? "parent-phone-error" : undefined}');
  expect(registration).toContain('role="alert"');
});

test("registration: phone input uses the tel keyboard and autocomplete", () => {
  expect(registration).toContain('type="tel"');
  expect(registration).toContain('inputMode="tel"');
  expect(registration).toContain('autoComplete="tel"');
});

test("registration: success state shows the reference and the next steps", () => {
  expect(registration).toContain("Salin nomor referensi");
  expect(registration).toContain("Cek Status Pendaftaran");
  expect(registration).toContain("Kembali ke Halaman Akademi");
  expect(registration).toContain("Akademi akan meninjau pendaftaran ini.");
});

test("registration: saved draft is restored after hydration, not during render", () => {
  expect(registration).toContain("useSyncExternalStore");
  expect(registration).toContain("ak-pendaftaran-draft");
});

test("status: no duplicate top bar, dates use the Jakarta helper", () => {
  expect(status).not.toContain("sticky top-0");
  expect(status).not.toContain("Kembali ke Akademi");
  expect(status).toContain('from "@/lib/parent-ui/format"');
  expect(status).toContain("formatDateTime(iso)");
  expect(status).not.toMatch(/months\s*=\s*\[/);
});

test("status: no English example text or internal wording", () => {
  expect(status).not.toContain("e.g.");
  expect(status).not.toContain("pratinjau");
  expect(status).not.toContain("diumumkan oleh admin");
});

test("status: the WhatsApp link renders only when a number is configured", () => {
  expect(status).toContain("whatsappDigits && (");
  expect(status).toContain("Chat WhatsApp");
});

test("chrome: navbar keeps the Daftar link visible and the menu 44px", () => {
  expect(chrome).toContain("Daftar");
  expect(chrome).toContain("h-11 w-11");
  expect(chrome).toContain("lg:hidden");
  expect(chrome).toContain('aria-label="Navigasi seluler"');
  expect(chrome).toContain('"Cek Status"');
});

test("chrome: footer hides the contact column when no channel is set", () => {
  expect(chrome).toContain("hasContact");
});

test("landing: failure shows a notice with retry, not placeholder copy", () => {
  expect(landing).toContain("Konten akademi belum dapat dimuat.");
  expect(landing).toContain("Coba lagi");
  expect(landing).toContain('href="#programs"');
  expect(landing).toContain("h-11 bg-[#c8e600]");
});

test("landing: the featured video description comes from config", () => {
  expect(landing).toContain("publicSiteConfig.landing.featuredVideo.description");
});

test("coaches: no placeholder coaches or videos are generated", () => {
  expect(coaches).not.toContain("getCoachPlaceholder");
  expect(coaches).not.toContain("getVideoPlaceholder");
  expect(coaches).toContain("Konten pelatih belum dapat dimuat.");
  expect(coaches).toContain("Daftarkan anak Anda untuk berlatih bersama tim pelatih kami.");
});

test("config: the hero copy and highlight list match the fix round", () => {
  expect(config).toContain('title: "MAIN. BELAJAR."');
  expect(config).toContain('accentTitle: "BERKEMBANG."');
  expect(config).toContain('ctaText: "Gabung Sekarang"');
  expect(config).not.toContain("Pelatih Berpengalaman");
  expect(config).not.toContain("unsplash");
});

test("auth shell: public views come from the URL and link to them", () => {
  expect(authShell).toContain("publicViewFromParams");
  expect(authShell).toContain('router.push("/domain?view=register")');
  expect(authShell).toContain("searchParams.get(\"ref\")");
  expect(authShell).toContain("PublicNavbar");
  expect(authShell).toContain("PublicFooter");
});

test("layout: uses the local icon and no template keywords or third-party icon", () => {
  expect(existsSync(resolve(root, "src/app/icon.svg"))).toBe(true);
  expect(layout).not.toContain("chatglm");
  expect(layout).not.toContain("keywords:");
  expect(layout).toContain('lang="id"');
});

test("not-found: exists, is in Indonesian, and links back to the landing page", () => {
  const notFound = read("src/app/not-found.tsx");
  expect(notFound).toContain("Halaman tidak ditemukan");
  expect(notFound).toContain('href="/"');
  expect(notFound).not.toContain("style={{");
});
