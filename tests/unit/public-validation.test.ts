/**
 * Unit tests for the public parent-flow validation rules (pure functions).
 *
 * The same phone and email rules run in the registration form and in the API.
 */
import { describe, expect, test } from "bun:test";
import { z } from "zod";
import {
  indonesianIssueDetail,
  isUuidShape,
  isValidEmail,
  normalizeIndonesianPhone,
} from "@/lib/domain/public-validation";

describe("normalizeIndonesianPhone", () => {
  test("accepts the three Indonesian prefixes", () => {
    expect(normalizeIndonesianPhone("08123456789")).toBe("08123456789");
    expect(normalizeIndonesianPhone("6281234567890")).toBe("6281234567890");
    expect(normalizeIndonesianPhone("+6281234567890")).toBe("+6281234567890");
  });

  test("strips spaces and dashes before checking", () => {
    expect(normalizeIndonesianPhone("+62 812 3456 7890")).toBe("+6281234567890");
    expect(normalizeIndonesianPhone("0812-3456-7890")).toBe("081234567890");
    expect(normalizeIndonesianPhone("0812-3456-78")).toBeNull(); // only 8 digits after 08
    expect(normalizeIndonesianPhone("0812-3456-789")).toBe("08123456789"); // 9 digits after 08
  });

  test("requires 9 to 13 digits after the prefix", () => {
    expect(normalizeIndonesianPhone("08" + "1".repeat(8))).toBeNull(); // 8 digits after 08
    expect(normalizeIndonesianPhone("08" + "1".repeat(9))).not.toBeNull(); // 9 digits
    expect(normalizeIndonesianPhone("08" + "1".repeat(13))).not.toBeNull(); // 13 digits
    expect(normalizeIndonesianPhone("08" + "1".repeat(14))).toBeNull(); // 14 digits
    expect(normalizeIndonesianPhone("+628" + "1".repeat(9))).not.toBeNull();
    expect(normalizeIndonesianPhone("+628" + "1".repeat(8))).toBeNull();
  });

  test("rejects other countries and free text", () => {
    for (const value of ["+1 555 123 4567", "abc-not-phone", "", "0812345", "62812", "+44 7700 900123", "07123456789"]) {
      expect(normalizeIndonesianPhone(value)).toBeNull();
    }
  });
});

describe("isUuidShape", () => {
  test("accepts the 8-4-4-4-12 shape, including the default academy id", () => {
    expect(isUuidShape("00000000-0000-0000-0000-000000000001")).toBe(true);
    expect(isUuidShape("9f0c2d4e-1a2b-4c3d-8e5f-6a7b8c9d0e1f")).toBe(true);
  });

  test("rejects other strings", () => {
    for (const value of ["", "xyz", "not-a-uuid", "%27%3B%20DROP", "0000000000000000000000000000000000000001"]) {
      expect(isUuidShape(value)).toBe(false);
    }
  });
});

describe("isValidEmail", () => {
  test("accepts normal addresses and rejects malformed ones", () => {
    expect(isValidEmail("qa+pub1@example.com")).toBe(true);
    expect(isValidEmail("bukan-email")).toBe(false);
    expect(isValidEmail("a@b")).toBe(false);
  });
});

describe("indonesianIssueDetail", () => {
  const schema = z
    .object({
      childFullName: z.string().trim().min(1).max(200),
      parentFullName: z.string().min(1),
      parentEmail: z.email().optional(),
    })
    .strict();

  test("gives Indonesian field lines for length, required, format, and unknown keys", () => {
    const result = schema.safeParse({
      childFullName: "A".repeat(201),
      parentFullName: "",
      parentEmail: "bukan-email",
      status: "approved",
    });
    expect(result.success).toBe(false);
    if (result.success) return;
    const detail = indonesianIssueDetail(result.error.issues);
    expect(detail).toContain("Nama anak: maksimal 200 karakter.");
    expect(detail).toContain("Nama orang tua: wajib diisi.");
    expect(detail).toContain("Email: harus berupa alamat email yang valid.");
    expect(detail).toContain("Data: berisi isian yang tidak dikenali.");
    expect(detail).not.toMatch(/Too big|Invalid|Unrecognized|expected/);
  });

  test("gives 'wajib diisi' for a missing field", () => {
    const result = schema.safeParse({ childFullName: "Anak", parentEmail: undefined });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(indonesianIssueDetail(result.error.issues)).toContain("Nama orang tua: wajib diisi.");
  });
});
