/**
 * Phase B5.6d-3 — HTML language + metadata localization tests.
 *
 * Verifies that the root layout declares `lang="id"` (Indonesian)
 * and that the metadata description is in Bahasa Indonesia, not
 * exposing internal development notes. SOURCE-LEVEL checks.
 */

import { test, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const SRC = readFileSync(
  resolve(import.meta.dir, "../../src/app/layout.tsx"),
  "utf-8",
);

test("layout: html lang attribute is Indonesian", () => {
  expect(SRC).toContain('lang="id"');
  expect(SRC).not.toContain('lang="en"');
});

test("layout: metadata description is Indonesian", () => {
  expect(SRC).toContain("Sistem manajemen akademi futsal");
  expect(SRC).toContain("pendaftaran siswa");
  expect(SRC).toContain("kehadiran");
  expect(SRC).toContain("pembayaran");
  expect(SRC).toContain("jadwal latihan");
});

test("layout: metadata description does not expose development notes", () => {
  expect(SRC).not.toContain("Phase 1 foundation");
  expect(SRC).not.toContain("database adapter");
  expect(SRC).not.toContain("raw SQL migrations");
  expect(SRC).not.toContain("seed data");
  expect(SRC).not.toContain("custom auth");
});

test("layout: OpenGraph + Twitter descriptions are Indonesian", () => {
  expect(SRC).toContain('description: "Sistem manajemen akademi futsal"');
  // Should NOT contain the old English description in OG/Twitter.
  expect(SRC).not.toContain('"Phase 1 foundation"');
});

test("layout: metadata uses ActiveKids Academy and the local icon", () => {
  expect(SRC).toContain('title: "ActiveKids Academy"');
  // Template keywords removed; the icon comes from src/app/icon.svg.
  expect(SRC).not.toContain("keywords:");
  expect(SRC).not.toContain("z-cdn.chatglm.cn");
  expect(SRC).toContain('authors: [{ name: "ActiveKids Academy" }]');
  // OpenGraph title + siteName + type.
  expect(SRC).toContain("siteName: \"ActiveKids Academy\"");
  expect(SRC).toContain("type: \"website\"");
  // Twitter card preserved.
  expect(SRC).toContain("summary_large_image");
  // Fonts + Toaster + suppressHydrationWarning preserved.
  expect(SRC).toContain("Geist");
  expect(SRC).toContain("Geist_Mono");
  expect(SRC).toContain("Toaster");
  expect(SRC).toContain("suppressHydrationWarning");
});
