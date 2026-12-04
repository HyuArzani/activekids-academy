/**
 * API integration tests: public (unauthenticated) input handling.
 *
 * Covers /api/public/landing, /api/public/register and /api/public/application:
 * UUID validation, unknown academy, Indonesian phone rule, content type,
 * body size cap, and Indonesian messages. Runs against in-process PgLite.
 */
import { test, expect, beforeEach, afterEach } from "bun:test";
import {
  setupTestDb,
  teardownTestDb,
  makeRequest,
  ACADEMY_A_ID,
} from "../_auth-helpers";
import type { DbClient } from "@/lib/db";

const UNKNOWN_ACADEMY_ID = "11111111-2222-3333-4444-555555555555";
const DEFAULT_ACADEMY_ID = "00000000-0000-0000-0000-000000000001";

let db: DbClient;

beforeEach(async () => {
  db = await setupTestDb();
  await db.query(
    `INSERT INTO academies (id, name, slug, timezone, is_active) VALUES ($1, 'A', 'a', 'Asia/Jakarta', true);`,
    [ACADEMY_A_ID],
  );
});

afterEach(async () => {
  await teardownTestDb();
});

const VALID_BODY = {
  academyId: ACADEMY_A_ID,
  parentFullName: "QA-Orang Tua Validasi",
  parentPhone: "08000000011",
  parentEmail: "qa+validasi@example.com",
  childFullName: "QA-Anak Validasi",
  childDateOfBirth: "2015-03-15",
};

type ErrorBody = { error: { code: string; message: string; detail?: string } };

async function postRegister(body: unknown, headers?: Record<string, string>): Promise<Response> {
  const { POST } = await import("@/app/api/public/register/route");
  return POST(await makeRequest("/api/public/register", { method: "POST", body, headers }));
}

async function countApplications(): Promise<number> {
  const r = await db.query<{ c: number }>(`SELECT COUNT(*)::int AS c FROM registration_applications;`);
  return (r.rows[0] as { c: number }).c;
}

// === Landing (item 1, 4) ================================================

test("landing: missing academyId is 422 with an Indonesian message", async () => {
  const { GET } = await import("@/app/api/public/landing/route");
  const res = await GET(await makeRequest("/api/public/landing", {}));
  expect(res.status).toBe(422);
  const json = (await res.json()) as ErrorBody;
  expect(json.error.code).toBe("VALIDATION_FAILED");
  expect(json.error.message).toBe("ID akademi wajib diisi.");
});

test("landing: empty academyId is 422", async () => {
  const { GET } = await import("@/app/api/public/landing/route");
  const res = await GET(await makeRequest("/api/public/landing?academyId=%20", {}));
  expect(res.status).toBe(422);
});

test("landing: malformed academyId is 422, never 500", async () => {
  const { GET } = await import("@/app/api/public/landing/route");
  for (const bad of ["not-a-uuid", "%27%3B%20DROP%20TABLE%20academies%3B--", "xyz"]) {
    const res = await GET(await makeRequest(`/api/public/landing?academyId=${bad}`, {}));
    expect(res.status).toBe(422);
    const json = (await res.json()) as ErrorBody;
    expect(json.error.message).toBe("ID akademi tidak valid.");
  }
});

test("landing: unknown academy UUID is 404 with an Indonesian message", async () => {
  const { GET } = await import("@/app/api/public/landing/route");
  const res = await GET(await makeRequest(`/api/public/landing?academyId=${UNKNOWN_ACADEMY_ID}`, {}));
  expect(res.status).toBe(404);
  const json = (await res.json()) as ErrorBody;
  expect(json.error.code).toBe("NOT_FOUND");
  expect(json.error.message).toBe("Belum ada halaman publik untuk akademi ini.");
});

test("landing: default academy fallback takes its hero copy from config", async () => {
  const { GET } = await import("@/app/api/public/landing/route");
  const { publicSiteConfig } = await import("@/config/public-site");
  const res = await GET(await makeRequest(`/api/public/landing?academyId=${DEFAULT_ACADEMY_ID}`, {}));
  expect(res.status).toBe(200);
  const json = (await res.json()) as { content: { hero: { title: string; ctaText: string } } };
  expect(json.content.hero.title).toBe(
    `${publicSiteConfig.landing.hero.title} ${publicSiteConfig.landing.hero.accentTitle}`,
  );
  expect(json.content.hero.ctaText).toBe(publicSiteConfig.landing.hero.ctaText);
  expect(JSON.stringify(json)).not.toContain("Match Preparation");
  expect(JSON.stringify(json)).not.toContain("Berpengalaman");
});

// === Register: academy (item 2) =========================================

test("register: malformed academyId is 422 with a field detail, not 502", async () => {
  const res = await postRegister({ ...VALID_BODY, academyId: "xyz" });
  expect(res.status).toBe(422);
  const json = (await res.json()) as ErrorBody;
  expect(json.error.code).toBe("VALIDATION_FAILED");
  expect(json.error.detail).toContain("ID akademi");
  expect(await countApplications()).toBe(0);
});

test("register: unknown academy is 404, not 409", async () => {
  const res = await postRegister({ ...VALID_BODY, academyId: UNKNOWN_ACADEMY_ID });
  expect(res.status).toBe(404);
  const json = (await res.json()) as ErrorBody;
  expect(json.error.code).toBe("NOT_FOUND");
  expect(json.error.message).toBe("Akademi tidak ditemukan.");
  expect(await countApplications()).toBe(0);
});

// === Register: parent phone (item 3) ====================================

test("register: non-Indonesian phone is rejected with 422 on the phone field", async () => {
  const res = await postRegister({ ...VALID_BODY, parentPhone: "abc-not-phone" });
  expect(res.status).toBe(422);
  const json = (await res.json()) as ErrorBody;
  expect(json.error.detail).toContain("Nomor telepon: harus nomor Indonesia");
  expect(await countApplications()).toBe(0);
});

test("register: foreign prefix and too-short numbers are rejected", async () => {
  for (const phone of ["+1 555 123 4567", "0812345", "62812", "08123456789012345"]) {
    const res = await postRegister({ ...VALID_BODY, parentPhone: phone });
    expect(res.status).toBe(422);
  }
  expect(await countApplications()).toBe(0);
});

test("register: Indonesian phone with spaces and dashes is accepted and stored compacted", async () => {
  const res = await postRegister({ ...VALID_BODY, parentPhone: "+62 812-3456-7890" });
  expect(res.status).toBe(201);
  const row = await db.query<{ parent_phone: string }>(`SELECT parent_phone FROM registration_applications;`);
  expect((row.rows[0] as { parent_phone: string }).parent_phone).toBe("+6281234567890");
});

// === Register: Indonesian messages (item 4) =============================

test("register: an over-long name gives an Indonesian detail", async () => {
  const res = await postRegister({ ...VALID_BODY, childFullName: "A".repeat(201) });
  expect(res.status).toBe(422);
  const json = (await res.json()) as ErrorBody;
  expect(json.error.message).toBe("Data pendaftaran belum lengkap atau tidak valid.");
  expect(json.error.detail).toBe("Nama anak: maksimal 200 karakter.");
});

test("register: missing required field gives an Indonesian 'wajib diisi' detail", async () => {
  const { parentFullName: _omit, ...rest } = VALID_BODY;
  void _omit;
  const res = await postRegister(rest);
  expect(res.status).toBe(422);
  const json = (await res.json()) as ErrorBody;
  expect(json.error.detail).toContain("Nama orang tua: wajib diisi.");
});

test("register: unknown field gives an Indonesian detail and no English text", async () => {
  const res = await postRegister({ ...VALID_BODY, status: "approved" });
  expect(res.status).toBe(422);
  const json = (await res.json()) as ErrorBody;
  expect(json.error.detail).toBe("Data: berisi isian yang tidak dikenali.");
  expect(JSON.stringify(json)).not.toMatch(/Invalid|Unrecognized|expected/);
});

test("register: invalid email gives an Indonesian detail", async () => {
  const res = await postRegister({ ...VALID_BODY, parentEmail: "bukan-email" });
  expect(res.status).toBe(422);
  const json = (await res.json()) as ErrorBody;
  expect(json.error.detail).toBe("Email: harus berupa alamat email yang valid.");
});

test("register: malformed JSON gives an Indonesian 422", async () => {
  const { POST } = await import("@/app/api/public/register/route");
  const { NextRequest } = await import("next/server");
  const res = await POST(
    new NextRequest("http://localhost/api/public/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{ not json",
    }),
  );
  expect(res.status).toBe(422);
  const json = (await res.json()) as ErrorBody;
  expect(json.error.message).toBe("Data yang dikirim tidak dapat dibaca.");
});

// === Register: content type and size (item 5) ===========================

test("register: a non-JSON content type is rejected with 415", async () => {
  const { POST } = await import("@/app/api/public/register/route");
  const { NextRequest } = await import("next/server");
  const req = new NextRequest("http://localhost/api/public/register", {
    method: "POST",
    headers: { "content-type": "text/plain" },
    body: JSON.stringify(VALID_BODY),
  });
  const res = await POST(req);
  expect(res.status).toBe(415);
  expect(await countApplications()).toBe(0);
});

test("register: application/json with a charset parameter is accepted", async () => {
  const res = await postRegister(VALID_BODY, { "Content-Type": "application/json; charset=utf-8" });
  expect(res.status).toBe(201);
});

test("register: a body over 32 KB is rejected with 413 and nothing is stored", async () => {
  const { POST } = await import("@/app/api/public/register/route");
  const { NextRequest } = await import("next/server");
  const huge = JSON.stringify({ ...VALID_BODY, notes: "x".repeat(40 * 1024) });
  const req = new NextRequest("http://localhost/api/public/register", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: huge,
  });
  const res = await POST(req);
  expect(res.status).toBe(413);
  expect(await countApplications()).toBe(0);
});

test("register: a body over 32 KB with a lying Content-Length is still rejected", async () => {
  const { POST } = await import("@/app/api/public/register/route");
  const { NextRequest } = await import("next/server");
  const huge = JSON.stringify({ ...VALID_BODY, notes: "x".repeat(40 * 1024) });
  const req = new NextRequest("http://localhost/api/public/register", {
    method: "POST",
    headers: { "content-type": "application/json", "content-length": "100" },
    body: huge,
  });
  const res = await POST(req);
  expect(res.status).toBe(413);
  expect(await countApplications()).toBe(0);
});

// === Application lookup (item 6) ========================================

test("application: missing id is 422 with an Indonesian message", async () => {
  const { GET } = await import("@/app/api/public/application/route");
  const res = await GET(await makeRequest("/api/public/application", {}));
  expect(res.status).toBe(422);
  const json = (await res.json()) as ErrorBody;
  expect(json.error.message).toBe("ID pendaftaran wajib diisi.");
});

test("application: malformed id is 422 with an Indonesian message", async () => {
  const { GET } = await import("@/app/api/public/application/route");
  for (const bad of ["not-a-uuid", "08123456789", "parent%40example.com"]) {
    const res = await GET(await makeRequest(`/api/public/application?id=${bad}`, {}));
    expect(res.status).toBe(422);
    const json = (await res.json()) as ErrorBody;
    expect(json.error.message).toBe("ID pendaftaran tidak valid.");
  }
});

test("application: unknown valid UUID is 404 with an Indonesian message", async () => {
  const { GET } = await import("@/app/api/public/application/route");
  const res = await GET(await makeRequest("/api/public/application?id=9f0c2d4e-1a2b-4c3d-8e5f-6a7b8c9d0e1f", {}));
  expect(res.status).toBe(404);
  const json = (await res.json()) as ErrorBody;
  expect(json.error.message).toBe("Pendaftaran tidak ditemukan. Periksa kembali nomor referensi Anda.");
});

test("application: a known id returns only the minimal public view", async () => {
  const reg = await postRegister(VALID_BODY);
  const { applicationId } = (await reg.json()) as { applicationId: string };
  const { GET } = await import("@/app/api/public/application/route");
  const res = await GET(await makeRequest(`/api/public/application?id=${applicationId}`, {}));
  expect(res.status).toBe(200);
  const json = (await res.json()) as { application: Record<string, unknown> };
  expect(Object.keys(json.application).sort()).toEqual(
    ["childFullName", "id", "rejectionReason", "reviewedAt", "status", "submittedAt"].sort(),
  );
});
