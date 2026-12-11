/**
 * QA Pass 2, round 2 (parent pages). Covers gaps in the fix round 1 tests:
 * - PAR-QA-01 for the attendance, package and report time fields (round 1
 *   asserted only schedule, eligible occurrences and dashboard values).
 * - PAR-QA-06 scope: the admin video list must still return unpublished rows
 *   and uploadedBy (the parent list was narrowed, not the shared function).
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
let adminA: TestUser;
let classA: string;
let versionA: string;
let slotA: string;
let studentA1: string;
let occ1Id: string;
let pkgId: string;

beforeEach(async () => {
  db = await setupTestDb();
  await db.query(`INSERT INTO academies (id, name, slug, timezone, is_active) VALUES ($1, 'A', 'a', 'Asia/Jakarta', true);`, [ACADEMY_A_ID]);
  parentA = await createTestUser(db, { email: "qa-r2-parent-a@example.com", password: "password123", role: "parent", academyId: ACADEMY_A_ID });
  adminA = await createTestUser(db, { email: "qa-r2-admin-a@example.com", password: "password123", role: "admin", academyId: ACADEMY_A_ID });

  classA = randomUUID();
  await db.query(`INSERT INTO classes (id, academy_id, name, capacity) VALUES ($1, $2, 'QA Class A', 12);`, [classA, ACADEMY_A_ID]);
  studentA1 = randomUUID();
  await db.query(`INSERT INTO students (id, academy_id, full_name) VALUES ($1, $2, 'QA-Child R2');`, [studentA1, ACADEMY_A_ID]);
  await db.query(`INSERT INTO guardian_student_links (id, guardian_user_id, student_id, is_primary) VALUES ($1, $2, $3, true);`, [randomUUID(), parentA.id, studentA1]);
  await db.query(`INSERT INTO student_enrollments (id, student_id, class_id, effective_from) VALUES ($1, $2, $3, '2026-01-01');`, [randomUUID(), studentA1, classA]);

  versionA = randomUUID();
  await db.query(`INSERT INTO schedule_versions (id, class_id, effective_from, status) VALUES ($1, $2, '2026-01-01', 'active');`, [versionA, classA]);
  slotA = randomUUID();
  await db.query(`INSERT INTO schedule_slots (id, schedule_version_id, weekday, start_time, end_time) VALUES ($1, $2, 2, '15:00', '16:00');`, [slotA, versionA]);

  // 15:00 WIB on 2027-06-16 is 08:00 UTC.
  occ1Id = randomUUID();
  await db.query(
    `INSERT INTO training_occurrences (id, academy_id, class_id, schedule_slot_id, schedule_version_id, occurrence_date, start_at, end_at, status, capacity) VALUES ($1, $2, $3, $4, $5, '2027-06-16', '2027-06-16 08:00:00+00', '2027-06-16 09:00:00+00', 'planned', 12);`,
    [occ1Id, ACADEMY_A_ID, classA, slotA, versionA],
  );

  const planId = randomUUID();
  await db.query(`INSERT INTO package_plans (id, academy_id, name, session_count) VALUES ($1, $2, 'QA Standard 8', 8);`, [planId, ACADEMY_A_ID]);
  pkgId = randomUUID();
  await db.query(`INSERT INTO student_packages (id, student_id, package_plan_id, class_id_at_purchase, skip_allowance, purchased_at) VALUES ($1, $2, $3, $4, 1, '2027-06-01 03:00:00+07');`, [pkgId, studentA1, planId, classA]);
});

afterEach(async () => { await teardownTestDb(); });

async function login(email: string, pw: string): Promise<string> {
  const { POST } = await import("@/app/api/auth/login/route");
  const res = await POST(await makeRequest("/api/auth/login", { method: "POST", body: { email, password: pw } }));
  expect(res.status).toBe(200);
  const sc = res.headers.get("set-cookie") ?? "";
  return new RegExp(`${sessionCookieName()}=([^;]+)`).exec(sc)![1]!;
}

const UTC_Z = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

// --- PAR-QA-01 for the attendance, package and report time fields -----------

test("times: attendance startAt is the real UTC instant (15:00 WIB = 08:00Z)", async () => {
  await db.query(
    `INSERT INTO attendance_records (id, training_occurrence_id, student_id, status, recorded_by) VALUES ($1, $2, $3, 'present', $4);`,
    [randomUUID(), occ1Id, studentA1, parentA.id],
  );
  const s = await login(parentA.email, parentA.password);
  const { GET } = await import("@/app/api/parent/children/[studentId]/attendance/route");
  const res = await GET(
    await makeRequest(`/api/parent/children/${studentA1}/attendance?academyId=${ACADEMY_A_ID}`, { cookies: { [sessionCookieName()]: s } }),
    { params: Promise.resolve({ studentId: studentA1 }) },
  );
  expect(res.status).toBe(200);
  const json = (await res.json()) as { attendance: { startAt: string }[] };
  expect(json.attendance.length).toBe(1);
  expect(json.attendance[0]!.startAt).toBe("2027-06-16T08:00:00Z");
});

test("times: package purchasedAt is a full UTC timestamp (2027-06-01 03:00 WIB = 2027-05-31T20:00Z)", async () => {
  const s = await login(parentA.email, parentA.password);
  const { GET } = await import("@/app/api/parent/children/[studentId]/packages/route");
  const res = await GET(
    await makeRequest(`/api/parent/children/${studentA1}/packages?academyId=${ACADEMY_A_ID}`, { cookies: { [sessionCookieName()]: s } }),
    { params: Promise.resolve({ studentId: studentA1 }) },
  );
  expect(res.status).toBe(200);
  const json = (await res.json()) as { packages: { packageId: string; purchasedAt: string }[] };
  expect(json.packages[0]!.packageId).toBe(pkgId);
  expect(json.packages[0]!.purchasedAt).toBe("2027-05-31T20:00:00Z");
  expect(json.packages[0]!.purchasedAt).toMatch(UTC_Z);
});

test("times: report publishedAt is a full UTC timestamp (2027-06-01 03:00 WIB = 2027-05-31T20:00Z)", async () => {
  const semesterId = randomUUID();
  await db.query(
    `INSERT INTO semesters (id, academy_id, name, start_date, end_date) VALUES ($1, $2, 'QA Semester R2', '2027-01-01', '2027-06-30');`,
    [semesterId, ACADEMY_A_ID],
  );
  await db.query(
    `INSERT INTO student_reports (id, student_id, semester_id, author_user_id, body, published_at) VALUES ($1, $2, $3, $4, 'QA-report body', '2027-06-01 03:00:00+07');`,
    [randomUUID(), studentA1, semesterId, adminA.id],
  );
  const s = await login(parentA.email, parentA.password);
  const { GET } = await import("@/app/api/parent/children/[studentId]/reports/route");
  const res = await GET(
    await makeRequest(`/api/parent/children/${studentA1}/reports?academyId=${ACADEMY_A_ID}`, { cookies: { [sessionCookieName()]: s } }),
    { params: Promise.resolve({ studentId: studentA1 }) },
  );
  expect(res.status).toBe(200);
  const json = (await res.json()) as { reports: { publishedAt: string }[] };
  expect(json.reports.length).toBe(1);
  expect(json.reports[0]!.publishedAt).toBe("2027-05-31T20:00:00Z");
});

// --- PAR-QA-07: two children in one session give two dashboard rows ---------

test("dashboard: two children in the same session give two rows, one per child", async () => {
  const studentA2 = randomUUID();
  await db.query(`INSERT INTO students (id, academy_id, full_name) VALUES ($1, $2, 'QA-Child R2 second');`, [studentA2, ACADEMY_A_ID]);
  await db.query(`INSERT INTO guardian_student_links (id, guardian_user_id, student_id, is_primary) VALUES ($1, $2, $3, false);`, [randomUUID(), parentA.id, studentA2]);
  await db.query(`INSERT INTO student_enrollments (id, student_id, class_id, effective_from) VALUES ($1, $2, $3, '2026-01-01');`, [randomUUID(), studentA2, classA]);
  const planId = randomUUID();
  await db.query(`INSERT INTO package_plans (id, academy_id, name, session_count) VALUES ($1, $2, 'QA Standard 4', 4);`, [planId, ACADEMY_A_ID]);
  const pkgA2 = randomUUID();
  await db.query(`INSERT INTO student_packages (id, student_id, package_plan_id, class_id_at_purchase, skip_allowance) VALUES ($1, $2, $3, $4, 1);`, [pkgA2, studentA2, planId, classA]);
  // Both children have an active seat on the same future session (occ1).
  await db.query(`INSERT INTO session_entitlements (id, student_package_id, sequence, status, original_occurrence_id, assigned_occurrence_id) VALUES ($1, $2, 1, 'active', $3, $3);`, [randomUUID(), pkgId, occ1Id]);
  await db.query(`INSERT INTO session_entitlements (id, student_package_id, sequence, status, original_occurrence_id, assigned_occurrence_id) VALUES ($1, $2, 1, 'active', $3, $3);`, [randomUUID(), pkgA2, occ1Id]);

  const s = await login(parentA.email, parentA.password);
  const { GET } = await import("@/app/api/parent/dashboard/summary/route");
  const res = await GET(await makeRequest(`/api/parent/dashboard/summary?academyId=${ACADEMY_A_ID}`, { cookies: { [sessionCookieName()]: s } }));
  expect(res.status).toBe(200);
  const json = (await res.json()) as { upcomingSessions: { studentId: string; occurrenceDate: string; startAt: string }[] };
  const rows = json.upcomingSessions.filter((u) => u.occurrenceDate === "2027-06-16");
  expect(rows.length).toBe(2);
  expect(new Set(rows.map((r) => r.studentId))).toEqual(new Set([studentA1, studentA2]));
  expect(rows.every((r) => r.startAt === "2027-06-16T08:00:00Z")).toBe(true);
});

// --- PAR-QA-16 (new in round 2): the schedule LIMIT 30 hides a skipped session

test("PAR-QA-16: a skipped session stays visible on the schedule when the child has more than 30 entitlements", async () => {
  // Thirty dated entitlements (the query orders dated rows first, newest first)
  // plus one skipped entitlement, which has no occurrence and sorts last.
  // Fixture: occ1 holds 12 seats (the capacity trigger refuses a 13th). This test needs 30 dated rows on it.
  await db.query(`UPDATE training_occurrences SET capacity = 40 WHERE id = $1;`, [occ1Id]);
  for (let i = 0; i < 30; i++) {
    await db.query(
      `INSERT INTO session_entitlements (id, student_package_id, sequence, status, original_occurrence_id, assigned_occurrence_id) VALUES ($1, $2, $3, 'active', $4, $4);`,
      [randomUUID(), pkgId, 100 + i, occ1Id],
    );
  }
  const skippedId = randomUUID();
  await db.query(
    `INSERT INTO session_entitlements (id, student_package_id, sequence, status, original_occurrence_id, assigned_occurrence_id, skip_used) VALUES ($1, $2, 200, 'skipped', $3, NULL, true);`,
    [skippedId, pkgId, occ1Id],
  );
  const s = await login(parentA.email, parentA.password);
  const { GET } = await import("@/app/api/parent/children/[studentId]/schedule/route");
  const res = await GET(
    await makeRequest(`/api/parent/children/${studentA1}/schedule?academyId=${ACADEMY_A_ID}`, { cookies: { [sessionCookieName()]: s } }),
    { params: Promise.resolve({ studentId: studentA1 }) },
  );
  expect(res.status).toBe(200);
  const json = (await res.json()) as { schedule: { entitlementId: string; status: string }[] };
  // Expected: the skipped session (which needs a makeup) is on the list.
  expect(json.schedule.some((e) => e.entitlementId === skippedId && e.status === "skipped")).toBe(true);
});

// --- PAR-QA-15 (new in round 2): a parent can skip an attended session ------

test("PAR-QA-15: a parent cannot skip a session that already started and has attendance", async () => {
  // A session that started two days ago (inside the 7-day lock), marked present.
  const d = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10);
  const pastOcc = randomUUID();
  await db.query(
    `INSERT INTO training_occurrences (id, academy_id, class_id, schedule_slot_id, schedule_version_id, occurrence_date, start_at, end_at, status, capacity) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'planned', 12);`,
    [pastOcc, ACADEMY_A_ID, classA, slotA, versionA, d, `${d} 08:00:00+00`, `${d} 09:00:00+00`],
  );
  await db.query(
    `INSERT INTO attendance_records (id, training_occurrence_id, student_id, status, recorded_by) VALUES ($1, $2, $3, 'present', $4);`,
    [randomUUID(), pastOcc, studentA1, parentA.id],
  );
  const ent = randomUUID();
  await db.query(
    `INSERT INTO session_entitlements (id, student_package_id, sequence, status, original_occurrence_id, assigned_occurrence_id) VALUES ($1, $2, 1, 'active', $3, $3);`,
    [ent, pkgId, pastOcc],
  );
  const { POST: loginPost } = await import("@/app/api/auth/login/route");
  const lr = await loginPost(await makeRequest("/api/auth/login", { method: "POST", body: { email: parentA.email, password: parentA.password } }));
  const sc = lr.headers.get("set-cookie") ?? "";
  const s = new RegExp(`${sessionCookieName()}=([^;]+)`).exec(sc)![1]!;
  const c = new RegExp(`${csrfCookieName()}=([^;]+)`).exec(sc)![1]!;
  const { POST } = await import("@/app/api/parent/children/[studentId]/entitlements/[entitlementId]/skip/route");
  const res = await POST(
    await makeRequest(`/api/parent/children/${studentA1}/entitlements/${ent}/skip?academyId=${ACADEMY_A_ID}`, {
      method: "POST", body: {}, headers: { [CSRF_HEADER]: c, "idempotency-key": "qa-r2-attended-skip" }, cookies: { [sessionCookieName()]: s, [csrfCookieName()]: c },
    }),
    { params: Promise.resolve({ studentId: studentA1, entitlementId: ent }) },
  );
  const row = await db.query<{ status: string }>(`SELECT status FROM session_entitlements WHERE id = $1;`, [ent]);
  // Expected: refused (any 4xx), and the entitlement is still active on the session it attended.
  expect(res.status).toBeGreaterThanOrEqual(400);
  expect((row.rows[0] as { status: string }).status).toBe("active");
});

// --- PAR-QA-06 scope: the admin list is unchanged ---------------------------

test("admin video list still returns unpublished rows and uploadedBy", async () => {
  await db.query(
    `INSERT INTO student_training_videos (id, student_id, uploaded_by, title, youtube_url, is_published) VALUES ($1, $2, $3, 'QA-admin-published', 'https://youtu.be/dQw4w9WgXcQ', true);`,
    [randomUUID(), studentA1, adminA.id],
  );
  await db.query(
    `INSERT INTO student_training_videos (id, student_id, uploaded_by, title, youtube_url, is_published) VALUES ($1, $2, $3, 'QA-admin-draft', 'https://youtu.be/dQw4w9WgXcQ', false);`,
    [randomUUID(), studentA1, adminA.id],
  );
  const s = await login(adminA.email, adminA.password);
  const { GET } = await import("@/app/api/admin/students/[id]/videos/route");
  const res = await GET(
    await makeRequest(`/api/admin/students/${studentA1}/videos?academyId=${ACADEMY_A_ID}`, { cookies: { [sessionCookieName()]: s } }),
    { params: Promise.resolve({ id: studentA1 }) },
  );
  expect(res.status).toBe(200);
  const json = (await res.json()) as { videos: { title: string; isPublished: boolean; uploadedBy?: string }[] };
  const titles = json.videos.map((v) => v.title).sort();
  expect(titles).toEqual(["QA-admin-draft", "QA-admin-published"]);
  expect(json.videos.every((v) => typeof v.uploadedBy === "string")).toBe(true);
  expect(json.videos.find((v) => v.title === "QA-admin-draft")!.isPublished).toBe(false);
});
