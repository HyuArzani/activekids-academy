/**
 * Pure validation rules for the public (unauthenticated) parent flow.
 *
 * No database or server-only imports: the same phone and email rules run in
 * the registration form (client) and in the public API routes (server), so a
 * value the form accepts is never rejected by the server for a format reason.
 *
 * All messages a parent can see are Bahasa Indonesia.
 */
import { z } from "zod";
import { isIdShape } from "@/lib/validation/ids";

/** True when the value has the 8-4-4-4-12 hex shape of a database id. */
export function isUuidShape(value: string): boolean {
  return isIdShape(value);
}

/** Maximum accepted request body on public write routes. */
export const PUBLIC_BODY_MAX_BYTES = 32 * 1024;

export const PHONE_RULE_MESSAGE = "harus nomor Indonesia yang diawali 08, 628, atau +628.";

/**
 * Indonesian phone rule. Spaces and dashes are removed first. The number
 * must start with 08, 628 or +628 and have 9 to 13 digits after that prefix.
 * Returns the compacted number, or null when the value is not accepted.
 */
export function normalizeIndonesianPhone(value: string): string | null {
  const compact = value.replace(/[\s-]/g, "");
  return /^(?:08|628|\+628)\d{9,13}$/.test(compact) ? compact : null;
}

export function isValidEmail(value: string): boolean {
  return z.email().safeParse(value).success;
}

const FIELD_LABELS: Record<string, string> = {
  academyId: "ID akademi",
  id: "ID pendaftaran",
  parentFullName: "Nama orang tua",
  parentPhone: "Nomor telepon",
  parentEmail: "Email",
  preferredContact: "Metode kontak",
  childFullName: "Nama anak",
  childDateOfBirth: "Tanggal lahir anak",
  classPreference: "Kelas",
  preferredDay: "Hari latihan",
  notes: "Catatan",
  idempotencyKey: "Kunci pengiriman",
};

/** Field label used in error details. Unknown fields fall back to "Data". */
export function fieldLabel(path: ReadonlyArray<PropertyKey>): string {
  const first = path.length > 0 ? String(path[0]) : "";
  return FIELD_LABELS[first] ?? "Data";
}

/**
 * Indonesian message for one Zod issue. Matches on the issue code, so every
 * schema on the public routes gets Indonesian text without per-field copy.
 * Custom messages set in a schema (`code === "custom"`) are already Indonesian.
 */
export function indonesianIssueMessage(issue: z.core.$ZodIssue): string {
  switch (issue.code) {
    case "invalid_type":
      return issue.input === undefined ? "wajib diisi." : "tidak valid.";
    case "too_small":
      if (issue.origin === "string" && Number(issue.minimum) <= 1) return "wajib diisi.";
      return `minimal ${String(issue.minimum)} karakter.`;
    case "too_big":
      return `maksimal ${String(issue.maximum)} karakter.`;
    case "invalid_format":
      if (issue.format === "email") return "harus berupa alamat email yang valid.";
      if (issue.format === "date") return "harus berformat YYYY-MM-DD.";
      return "tidak valid.";
    case "invalid_value":
      return "pilihan tidak tersedia.";
    case "unrecognized_keys":
      return "berisi isian yang tidak dikenali.";
    case "custom":
      return issue.message;
    default:
      return "tidak valid.";
  }
}

/** Joins Zod issues into one Indonesian detail line per issue. */
export function indonesianIssueDetail(issues: ReadonlyArray<z.core.$ZodIssue>): string {
  return issues
    .map((issue) => `${fieldLabel(issue.path)}: ${indonesianIssueMessage(issue)}`)
    .join("; ");
}
