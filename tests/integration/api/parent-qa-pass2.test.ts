/**
 * QA Pass 2 (parent pages): behaviour checks that the existing parent tests
 * do not cover. Tests named "PAR-QA-…" assert the expected behaviour and are
 * EXPECTED TO FAIL until the defect in docs/qa/parent-pages.md is fixed.
 * Controls (no PAR-QA prefix) are expected to pass.
 *
 * PgLite-backed (see tests/integration/_auth-helpers.ts). No Supabase.
 */

import { test, expect, beforeEach, afterEach } from "bun:test";
import { randomUUID } from "node:crypto";
import {
  setupTestDb,
  teardownTestDb,
  createTestUser,
  makeRequest,
  ACADEMY_A_ID,
  type TestUser,
} from "../_auth-helpers";
import type { DbClient } from "@/lib/db";
import { sessionCookieName } from "@/lib/auth/session";
import { csrfCookieName, CSRF_HEADER } from "@/lib/auth/csrf";

let db: DbClient;
let parentA: TestUser;
let studentA1: string;
let classA: string;
let classB: string;
let versionA: string;
let slotA: string;
let pkgId: string;
let entActiveId: string;
let entSkippedId: string;
let entAwaitingId: string;
let occ1Id: string;
let occ2Id: string;
let occPastId: string;
let occClassBId: string;

beforeEach(async () => {
  db = await setupTestDb();
  await db.query(`INSERT INTO academies (id, name, slug, timezone, is_active) VALUES ($1, 'A', 'a', 'Asia/Jakarta', true);`, [ACADEMY_A_ID]);
  parentA = await createTestUser(db, { email: "qa-parent-a@example.com", password: "password123", role: "parent", academyId: ACADEMY_A_ID });

  classA = randomUUID();
  await db.query(`INSERT INTO classes (id, academy_id, name, capacity) VALUES ($1, $2, 'Class A', 12);`, [classA, ACADEMY_A_ID]);
  classB = randomUUID();
  await db.query(`INSERT INTO classes (id, academy_id, name, capacity) VALUES ($1, $2, 'Class B', 12);`, [classB, ACADEMY_A_ID]);

  studentA1 = randomUUID();
  await db.query(`INSERT INTO students (id, academy_id, full_name) VALUES ($1, $2, 'QA-Child A1');`, [studentA1, ACADEMY_A_ID]);
  await db.query(`INSERT INTO guardian_student_links (id, guardian_user_id, student_id, is_primary) VALUES ($1, $2, $3, true);`, [randomUUID(), parentA.id, studentA1]);
  await db.query(`INSERT INTO student_enrollments (id, student_id, class_id, effective_from) VALUES ($1, $2, $3, '2026-01-01');`, [randomUUID(), studentA1, classA]);

  versionA = randomUUID();
  await db.query(`INSERT INTO schedule_versions (id, class_id, effective_from, status) VALUES ($1, $2, '2026-01-01', 'active');`, [versionA, classA]);
  slotA = randomUUID();
  await db.query(`INSERT INTO schedule_slots (id, schedule_version_id, weekday, start_time, end_time) VALUES ($1, $2, 2, '15:00', '16:00');`, [slotA, versionA]);

  const versionB = randomUUID();
  await db.query(`INSERT INTO schedule_versions (id, class_id, effective_from, status) VALUES ($1, $2, '2026-01-01', 'active');`, [versionB, classB]);
  const slotB = randomUUID();
  await db.query(`INSERT INTO schedule_slots (id, schedule_version_id, weekday, start_time, end_time) VALUES ($1, $2, 6, '15:00', '16:00');`, [slotB, versionB]);

  occ1Id = randomUUID();
  occ2Id = randomUUID();
  occPastId = randomUUID();
  occClassBId = randomUUID();
  const occ = (id: string, cls: string, slot: string, ver: string, date: string) =>
    db.query(
      `INSERT INTO training_occurrences (id, academy_id, class_id, schedule_slot_id, schedule_version_id, occurrence_date, start_at, end_at, status, capacity) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'planned', 12);`,
      [id, ACADEMY_A_ID, cls, slot, ver, date, `${date} 15:00:00`, `${date} 16:00:00`],
    );
  await occ(occ1Id, classA, slotA, versionA, "2027-06-16");
  await occ(occ2Id, classA, slotA, versionA, "2027-06-23");
  await occ(occPastId, classA, slotA, versionA, "2026-06-02");
  await occ(occClassBId, classB, slotB, versionB, "2027-06-19");

  const planId = randomUUID();
  await db.query(`INSERT INTO package_plans (id, academy_id, name, session_count) VALUES ($1, $2, 'Standard 8', 8);`, [planId, ACADEMY_A_ID]);
  pkgId = randomUUID();
  await db.query(`INSERT INTO student_packages (id, student_id, package_plan_id, class_id_at_purchase, skip_allowance) VALUES ($1, $2, $3, $4, 1);`, [pkgId, studentA1, planId, classA]);

  entActiveId = randomUUID();
  await db.query(`INSERT INTO session_entitlements (id, student_package_id, sequence, status, original_occurrence_id, assigned_occurrence_id) VALUES ($1, $2, 1, 'active', $3, $3);`, [entActiveId, pkgId, occ1Id]);
  entSkippedId = randomUUID();
  await db.query(`INSERT INTO session_entitlements (id, student_package_id, sequence, status, original_occurrence_id, assigned_occurrence_id, skip_used) VALUES ($1, $2, 2, 'skipped', $3, NULL, true);`, [entSkippedId, pkgId, occ1Id]);
  entAwaitingId = randomUUID();
  await db.query(`INSERT INTO session_entitlements (id, student_package_id, sequence, status, original_occurrence_id, assigned_occurrence_id) VALUES ($1, $2, 3, 'awaiting_makeup', NULL, NULL);`, [entAwaitingId, pkgId]);
});

afterEach(async () => { await teardownTestDb(); });

async function login(email: string, pw: string): Promise<{ s: string; c: string }> {
  const { POST } = await import("@/app/api/auth/login/route");
  const res = await POST(await makeRequest("/api/auth/login", { method: "POST", body: { email, password: pw } }));
  expect(res.status).toBe(200);
  const sc = res.headers.get("set-cookie") ?? "";
  return {
    s: new RegExp(`${sessionCookieName()}=([^;]+)`).exec(sc)![1]!,
    c: new RegExp(`${csrfCookieName()}=([^;]+)`).exec(sc)![1]!,
  };
}
function auth(s: string, c: string, idempotencyKey?: string) {
  const headers: Record<string, string> = { [CSRF_HEADER]: c };
  if (idempotencyKey) headers["idempotency-key"] = idempotencyKey;
  return { cookies: { [sessionCookieName()]: s, [csrfCookieName()]: c }, headers };
}

// --- Control: a random studentId on eligible-occurrences is refused (passes).
test("QA control: eligible-occurrences with a studentId the parent does not own returns 404", async () => {
  const { s } = await login(parentA.email, parentA.password);
  const { GET } = await import("@/app/api/parent/children/[studentId]/entitlements/[entitlementId]/eligible-occurrences/route");
  const other = randomUUID();
  const res = await GET(
    await makeRequest(`/api/parent/children/${other}/entitlements/${entSkippedId}/eligible-occurrences?academyId=${ACADEMY_A_ID}`, { cookies: { [sessionCookieName()]: s } }),
    { params: Promise.resolve({ studentId: other, entitlementId: entSkippedId }) },
  );
  expect(res.status).toBe(404);
});

// --- PAR-QA-03 (makeup into a past occurrence on a skipped entitlement).
test("PAR-QA-03: makeup into a past occurrence is refused with 409 past_occurrence", async () => {
  const { s, c } = await login(parentA.email, parentA.password);
  const { POST } = await import("@/app/api/parent/children/[studentId]/entitlements/[entitlementId]/makeup/route");
  const res = await POST(
    await makeRequest(`/api/parent/children/${studentA1}/entitlements/${entSkippedId}/makeup?academyId=${ACADEMY_A_ID}`, {
      method: "POST", ...auth(s, c, `qa-past-${randomUUID()}`), body: { destinationOccurrenceId: occPastId },
    }),
    { params: Promise.resolve({ studentId: studentA1, entitlementId: entSkippedId }) },
  );
  expect(res.status).toBe(409);
});

// --- PAR-QA-04 (makeup into an occurrence of another class on a skipped entitlement).
test("PAR-QA-04: makeup into an occurrence of another class is refused with 409 class_mismatch", async () => {
  const { s, c } = await login(parentA.email, parentA.password);
  const { POST } = await import("@/app/api/parent/children/[studentId]/entitlements/[entitlementId]/makeup/route");
  const res = await POST(
    await makeRequest(`/api/parent/children/${studentA1}/entitlements/${entSkippedId}/makeup?academyId=${ACADEMY_A_ID}`, {
      method: "POST", ...auth(s, c, `qa-class-${randomUUID()}`), body: { destinationOccurrenceId: occClassBId },
    }),
    { params: Promise.resolve({ studentId: studentA1, entitlementId: entSkippedId }) },
  );
  expect(res.status).toBe(409);
});

// --- PAR-QA-05 (studentId in the URL is ignored by skip, move and makeup).
test("PAR-QA-05: move with a studentId the parent is not linked to returns 404, not a change", async () => {
  const { s, c } = await login(parentA.email, parentA.password);
  const { POST } = await import("@/app/api/parent/children/[studentId]/entitlements/[entitlementId]/move/route");
  const stranger = randomUUID();
  const res = await POST(
    await makeRequest(`/api/parent/children/${stranger}/entitlements/${entActiveId}/move?academyId=${ACADEMY_A_ID}`, {
      method: "POST", ...auth(s, c, `qa-path-${randomUUID()}`),
      body: { destinationOccurrenceId: occ2Id, expectedCurrentOccurrenceId: occ1Id },
    }),
    { params: Promise.resolve({ studentId: stranger, entitlementId: entActiveId }) },
  );
  expect(res.status).toBe(404);
  const row = await db.query<{ assigned_occurrence_id: string }>(`SELECT assigned_occurrence_id FROM session_entitlements WHERE id = $1;`, [entActiveId]);
  expect(row.rows[0]!.assigned_occurrence_id).toBe(occ1Id);
});

// --- PAR-QA-06 (unpublished videos must not reach the parent).
test("PAR-QA-06: parent video list excludes unpublished videos", async () => {
  await db.query(
    `INSERT INTO student_training_videos (id, student_id, uploaded_by, title, youtube_url, is_published) VALUES ($1, $2, $3, 'QA-draft video', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', false);`,
    [randomUUID(), studentA1, parentA.id],
  );
  const { s } = await login(parentA.email, parentA.password);
  const { GET } = await import("@/app/api/parent/students/[id]/videos/route");
  const res = await GET(
    await makeRequest(`/api/parent/students/${studentA1}/videos?academyId=${ACADEMY_A_ID}`, { cookies: { [sessionCookieName()]: s } }),
    { params: Promise.resolve({ id: studentA1 }) },
  );
  expect(res.status).toBe(200);
  const json = (await res.json()) as { videos: { title: string; isPublished: boolean }[] };
  expect(json.videos.filter((v) => !v.isPublished)).toEqual([]);
});

// --- PAR-QA-07 (dashboard repeats one upcoming session per entitlement).
test("PAR-QA-07: dashboard lists each upcoming session once when two entitlements share it", async () => {
  // Both active entitlements are assigned to occ1 (2027-06-16).
  await db.query(`UPDATE session_entitlements SET status = 'active', assigned_occurrence_id = $2 WHERE id = $1;`, [entAwaitingId, occ1Id]);
  const { s } = await login(parentA.email, parentA.password);
  const { GET } = await import("@/app/api/parent/dashboard/summary/route");
  const res = await GET(
    await makeRequest(`/api/parent/dashboard/summary?academyId=${ACADEMY_A_ID}`, { cookies: { [sessionCookieName()]: s } }),
  );
  expect(res.status).toBe(200);
  const json = (await res.json()) as { upcomingSessions: { occurrenceDate: string }[] };
  const rows = json.upcomingSessions.filter((u) => u.occurrenceDate === "2027-06-16");
  expect(rows.length).toBe(1);
});
