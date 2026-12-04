/**
 * API integration tests: coach-to-class assignment (admin) and the effect on
 * the coach portal, plus enrolment sync and seed-style ids.
 *
 * Runs against in-memory PgLite. Not real PostgreSQL.
 */

import { test, expect, beforeEach, afterEach } from "bun:test";
import { randomUUID } from "node:crypto";
import {
  setupTestDb,
  teardownTestDb,
  createTestUser,
  makeRequest,
  ACADEMY_A_ID,
  ACADEMY_B_ID,
  type TestUser,
} from "../_auth-helpers";
import type { DbClient } from "@/lib/db";
import { sessionCookieName } from "@/lib/auth/session";
import { csrfCookieName, CSRF_HEADER } from "@/lib/auth/csrf";

const SEED_CLASS_ID = "00000000-0000-0000-0000-000000000010";
const SEED_PLAN_ID = "00000000-0000-0000-0000-000000000020";
const OTHER_CLASS_ID = "00000000-0000-0000-0000-000000000011";

let db: DbClient;
let adminA: TestUser;
let coachA: TestUser;
let coachA2: TestUser;
let parentA: TestUser;
let coachB: TestUser;
let adminB: TestUser;
let classId: string;
let otherClassId: string;
let student1: string;
let student2: string;
let occurrenceId: string;

beforeEach(async () => {
  db = await setupTestDb();
  await db.query(`INSERT INTO academies (id, name, slug, timezone, is_active) VALUES ($1, 'A', 'a', 'Asia/Jakarta', true);`, [ACADEMY_A_ID]);
  await db.query(`INSERT INTO academies (id, name, slug, timezone, is_active) VALUES ($1, 'B', 'b', 'Asia/Jakarta', true);`, [ACADEMY_B_ID]);
  adminA = await createTestUser(db, { email: "admin-a@example.com", password: "password123", role: "admin", academyId: ACADEMY_A_ID });
  adminB = await createTestUser(db, { email: "admin-b@example.com", password: "password123", role: "admin", academyId: ACADEMY_B_ID });
  coachA = await createTestUser(db, { email: "coach-a@example.com", password: "password123", role: "coach", academyId: ACADEMY_A_ID });
  coachA2 = await createTestUser(db, { email: "coach-a2@example.com", password: "password123", role: "coach", academyId: ACADEMY_A_ID });
  parentA = await createTestUser(db, { email: "parent-a@example.com", password: "password123", role: "parent", academyId: ACADEMY_A_ID });
  coachB = await createTestUser(db, { email: "coach-b@example.com", password: "password123", role: "coach", academyId: ACADEMY_B_ID });

  classId = randomUUID();
  otherClassId = randomUUID();
  await db.query(`INSERT INTO classes (id, academy_id, name, capacity) VALUES ($1, $2, 'Semangat', 12);`, [classId, ACADEMY_A_ID]);
  await db.query(`INSERT INTO classes (id, academy_id, name, capacity) VALUES ($1, $2, 'Membara', 12);`, [otherClassId, ACADEMY_A_ID]);

  student1 = randomUUID();
  student2 = randomUUID();
  for (const [id, name] of [[student1, "QA-Siswa Satu"], [student2, "QA-Siswa Dua"]] as const) {
    await db.query(`INSERT INTO students (id, academy_id, full_name) VALUES ($1, $2, $3);`, [id, ACADEMY_A_ID, name]);
    await db.query(
      `INSERT INTO student_enrollments (id, student_id, class_id, effective_from) VALUES ($1, $2, $3, '2026-01-01');`,
      [randomUUID(), id, classId],
    );
  }

  // One planned session for the class, so the coach portal has something to show.
  const versionId = randomUUID();
  const slotId = randomUUID();
  occurrenceId = randomUUID();
  await db.query(`INSERT INTO schedule_versions (id, class_id, effective_from, status) VALUES ($1, $2, '2026-01-01', 'active');`, [versionId, classId]);
  await db.query(
    `INSERT INTO schedule_slots (id, schedule_version_id, weekday, start_time, end_time) VALUES ($1, $2, 6, '18:00', '19:30');`,
    [slotId, versionId],
  );
  await db.query(
    `INSERT INTO training_occurrences (id, academy_id, class_id, schedule_slot_id, schedule_version_id, occurrence_date, start_at, end_at, capacity)
     VALUES ($1, $2, $3, $4, $5, '2026-12-12', '2026-12-12T11:00:00Z', '2026-12-12T12:30:00Z', 12);`,
    [occurrenceId, ACADEMY_A_ID, classId, slotId, versionId],
  );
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
function auth(s: string, c: string) { return { cookies: { [sessionCookieName()]: s, [csrfCookieName()]: c }, headers: { [CSRF_HEADER]: c } }; }
function noAuth(s: string) { return { cookies: { [sessionCookieName()]: s } }; }
function noCsrf(s: string, c: string) { return { cookies: { [sessionCookieName()]: s, [csrfCookieName()]: c } }; }

async function assignmentRows(coachId: string, cls: string): Promise<Array<{ student_id: string; is_active: boolean }>> {
  const r = await db.query<{ student_id: string; is_active: boolean }>(
    `SELECT student_id, is_active FROM coach_student_assignments WHERE coach_user_id = $1 AND class_id = $2 ORDER BY student_id;`,
    [coachId, cls],
  );
  return r.rows as Array<{ student_id: string; is_active: boolean }>;
}

async function postAssign(s: string, c: string, cls: string, coachUserId: string) {
  const { POST } = await import("@/app/api/admin/classes/[id]/coaches/route");
  return POST(
    await makeRequest(`/api/admin/classes/${cls}/coaches?academyId=${ACADEMY_A_ID}`, { method: "POST", body: { coachUserId }, ...auth(s, c) }),
    { params: Promise.resolve({ id: cls }) },
  );
}

async function coachSeesOccurrences(coach: TestUser): Promise<string> {
  const { s, c } = await login(coach.email, coach.password);
  const { GET } = await import("@/app/api/coach/occurrences/route");
  const res = await GET(await makeRequest(`/api/coach/occurrences?academyId=${ACADEMY_A_ID}`, noAuth(s)));
  expect(res.status).toBe(200);
  return JSON.stringify(await res.json());
}

// === Assign / list / remove ============================================

test("Admin assigns a coach: one active row per enrolled student", async () => {
  const { s, c } = await login(adminA.email, adminA.password);
  const res = await postAssign(s, c, classId, coachA.id);
  expect(res.status).toBe(201);
  expect(await res.json()).toEqual({ assignedStudentCount: 2 });

  const rows = await assignmentRows(coachA.id, classId);
  expect(rows.map((r) => r.student_id).sort()).toEqual([student1, student2].sort());
  expect(rows.every((r) => r.is_active)).toBe(true);
});

test("Assigning the same coach twice is idempotent", async () => {
  const { s, c } = await login(adminA.email, adminA.password);
  expect((await postAssign(s, c, classId, coachA.id)).status).toBe(201);
  expect((await postAssign(s, c, classId, coachA.id)).status).toBe(201);
  expect(await assignmentRows(coachA.id, classId)).toHaveLength(2);
});

test("GET lists academy coaches and the coaches assigned to the class", async () => {
  const { s, c } = await login(adminA.email, adminA.password);
  await postAssign(s, c, classId, coachA.id);
  const { GET } = await import("@/app/api/admin/classes/[id]/coaches/route");
  const res = await GET(await makeRequest(`/api/admin/classes/${classId}/coaches?academyId=${ACADEMY_A_ID}`, noAuth(s)), { params: Promise.resolve({ id: classId }) });
  expect(res.status).toBe(200);
  const body = (await res.json()) as { coaches: Array<{ userId: string }>; assigned: Array<{ userId: string }> };
  expect(body.coaches.map((x) => x.userId).sort()).toEqual([coachA.id, coachA2.id].sort());
  expect(body.assigned.map((x) => x.userId)).toEqual([coachA.id]);
});

test("Assigned coach sees the class session in the coach portal", async () => {
  const before = await coachSeesOccurrences(coachA);
  expect(before.includes(occurrenceId)).toBe(false);

  const { s, c } = await login(adminA.email, adminA.password);
  expect((await postAssign(s, c, classId, coachA.id)).status).toBe(201);

  const after = await coachSeesOccurrences(coachA);
  expect(after.includes(occurrenceId)).toBe(true);
});

test("Remove deactivates the coach's rows and hides the session", async () => {
  const { s, c } = await login(adminA.email, adminA.password);
  await postAssign(s, c, classId, coachA.id);

  const { DELETE } = await import("@/app/api/admin/classes/[id]/coaches/route");
  const res = await DELETE(
    await makeRequest(`/api/admin/classes/${classId}/coaches?academyId=${ACADEMY_A_ID}`, { method: "DELETE", body: { coachUserId: coachA.id }, ...auth(s, c) }),
    { params: Promise.resolve({ id: classId }) },
  );
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ deactivatedCount: 2 });
  expect((await assignmentRows(coachA.id, classId)).every((r) => !r.is_active)).toBe(true);
  expect((await coachSeesOccurrences(coachA)).includes(occurrenceId)).toBe(false);
});

test("Removing a coach who is not assigned returns 404", async () => {
  const { s, c } = await login(adminA.email, adminA.password);
  const { DELETE } = await import("@/app/api/admin/classes/[id]/coaches/route");
  const res = await DELETE(
    await makeRequest(`/api/admin/classes/${classId}/coaches?academyId=${ACADEMY_A_ID}`, { method: "DELETE", body: { coachUserId: coachA2.id }, ...auth(s, c) }),
    { params: Promise.resolve({ id: classId }) },
  );
  expect(res.status).toBe(404);
});

// === Authorization =====================================================

test("A coach cannot assign coaches (403)", async () => {
  const { s, c } = await login(coachA.email, coachA.password);
  const res = await postAssign(s, c, classId, coachA2.id);
  expect(res.status).toBe(403);
  expect(await assignmentRows(coachA2.id, classId)).toHaveLength(0);
});

test("A parent cannot list the class coaches (403)", async () => {
  const { s } = await login(parentA.email, parentA.password);
  const { GET } = await import("@/app/api/admin/classes/[id]/coaches/route");
  const res = await GET(await makeRequest(`/api/admin/classes/${classId}/coaches?academyId=${ACADEMY_A_ID}`, noAuth(s)), { params: Promise.resolve({ id: classId }) });
  expect(res.status).toBe(403);
});

test("Assigning a coach from another academy is rejected (404) and writes nothing", async () => {
  const { s, c } = await login(adminA.email, adminA.password);
  const res = await postAssign(s, c, classId, coachB.id);
  expect(res.status).toBe(404);
  const r = await db.query<{ c: number }>(`SELECT COUNT(*)::int AS c FROM coach_student_assignments WHERE coach_user_id = $1;`, [coachB.id]);
  expect((r.rows[0] as { c: number }).c).toBe(0);
});

test("Admin of another academy cannot assign in this academy's class (403)", async () => {
  const { s, c } = await login(adminB.email, adminB.password);
  const res = await postAssign(s, c, classId, coachA.id);
  expect(res.status).toBe(403);
  expect(await assignmentRows(coachA.id, classId)).toHaveLength(0);
});

test("Write without CSRF token is rejected (403)", async () => {
  const { s, c } = await login(adminA.email, adminA.password);
  const { POST } = await import("@/app/api/admin/classes/[id]/coaches/route");
  const res = await POST(
    await makeRequest(`/api/admin/classes/${classId}/coaches?academyId=${ACADEMY_A_ID}`, { method: "POST", body: { coachUserId: coachA.id }, ...noCsrf(s, c) }),
    { params: Promise.resolve({ id: classId }) },
  );
  expect(res.status).toBe(403);
  expect(await assignmentRows(coachA.id, classId)).toHaveLength(0);
});

// === Enrolment sync ====================================================

test("A student enrolled into an assigned class gets the class coaches; leaving deactivates them", async () => {
  const { s, c } = await login(adminA.email, adminA.password);
  await postAssign(s, c, classId, coachA.id);

  const newStudent = randomUUID();
  await db.query(`INSERT INTO students (id, academy_id, full_name) VALUES ($1, $2, 'QA-Siswa Tiga');`, [newStudent, ACADEMY_A_ID]);
  const { POST: enroll } = await import("@/app/api/admin/students/[id]/enrollments/route");
  const enrollRes = await enroll(
    await makeRequest(`/api/admin/students/${newStudent}/enrollments?academyId=${ACADEMY_A_ID}`, { method: "POST", body: { classId, effectiveFrom: "2026-02-01" }, ...auth(s, c) }),
    { params: Promise.resolve({ id: newStudent }) },
  );
  expect(enrollRes.status).toBe(201);
  const rowsAfterEnroll = await db.query<{ c: number }>(
    `SELECT COUNT(*)::int AS c FROM coach_student_assignments WHERE coach_user_id = $1 AND student_id = $2 AND class_id = $3 AND is_active = true;`,
    [coachA.id, newStudent, classId],
  );
  expect((rowsAfterEnroll.rows[0] as { c: number }).c).toBe(1);

  const { POST: end } = await import("@/app/api/admin/students/[id]/enrollments/end/route");
  const endRes = await end(
    await makeRequest(`/api/admin/students/${newStudent}/enrollments/end?academyId=${ACADEMY_A_ID}`, { method: "POST", body: { effectiveTo: "2026-03-01" }, ...auth(s, c) }),
    { params: Promise.resolve({ id: newStudent }) },
  );
  expect(endRes.status).toBe(200);
  const rowsAfterEnd = await db.query<{ c: number }>(
    `SELECT COUNT(*)::int AS c FROM coach_student_assignments WHERE coach_user_id = $1 AND student_id = $2 AND is_active = true;`,
    [coachA.id, newStudent],
  );
  expect((rowsAfterEnd.rows[0] as { c: number }).c).toBe(0);
});

test("Transfer moves the coach rows from the old class to the new class", async () => {
  const { s, c } = await login(adminA.email, adminA.password);
  await postAssign(s, c, classId, coachA.id);
  // coachA2 covers the destination class through another student.
  const anchor = randomUUID();
  await db.query(`INSERT INTO students (id, academy_id, full_name) VALUES ($1, $2, 'QA-Siswa Anchor');`, [anchor, ACADEMY_A_ID]);
  await db.query(`INSERT INTO student_enrollments (id, student_id, class_id, effective_from) VALUES ($1, $2, $3, '2026-01-01');`, [randomUUID(), anchor, otherClassId]);
  expect((await postAssign(s, c, otherClassId, coachA2.id)).status).toBe(201);

  const { POST: transfer } = await import("@/app/api/admin/students/[id]/transfer/route");
  const res = await transfer(
    await makeRequest(`/api/admin/students/${student1}/transfer?academyId=${ACADEMY_A_ID}`, { method: "POST", body: { newClassId: otherClassId, effectiveFrom: "2026-02-01" }, ...auth(s, c) }),
    { params: Promise.resolve({ id: student1 }) },
  );
  expect(res.status).toBe(200);

  const oldRow = await db.query<{ is_active: boolean }>(`SELECT is_active FROM coach_student_assignments WHERE coach_user_id = $1 AND student_id = $2 AND class_id = $3;`, [coachA.id, student1, classId]);
  expect((oldRow.rows[0] as { is_active: boolean }).is_active).toBe(false);
  const newRow = await db.query<{ is_active: boolean }>(`SELECT is_active FROM coach_student_assignments WHERE coach_user_id = $1 AND student_id = $2;`, [coachA2.id, student1]);
  expect((newRow.rows[0] as { is_active: boolean }).is_active).toBe(true);
});

// === Seed-style ids (FILL-01, FILL-02) =================================

test("Admin actions accept seed-style class and package plan ids", async () => {
  await db.query(`INSERT INTO classes (id, academy_id, name, capacity) VALUES ($1, $2, 'Seed Semangat', 12);`, [SEED_CLASS_ID, ACADEMY_A_ID]);
  await db.query(`INSERT INTO classes (id, academy_id, name, capacity) VALUES ($1, $2, 'Seed Membara', 12);`, [OTHER_CLASS_ID, ACADEMY_A_ID]);
  await db.query(`INSERT INTO package_plans (id, academy_id, name, session_count) VALUES ($1, $2, 'Seed 4 sesi', 4);`, [SEED_PLAN_ID, ACADEMY_A_ID]);
  const { s, c } = await login(adminA.email, adminA.password);

  const { GET: getClass } = await import("@/app/api/admin/classes/[id]/route");
  const classRes = await getClass(await makeRequest(`/api/admin/classes/${SEED_CLASS_ID}?academyId=${ACADEMY_A_ID}`, noAuth(s)), { params: Promise.resolve({ id: SEED_CLASS_ID }) });
  expect(classRes.status).toBe(200);

  const assignRes = await postAssign(s, c, SEED_CLASS_ID, coachA.id);
  expect(assignRes.status).toBe(201);

  const { PATCH: patchPlan } = await import("@/app/api/admin/package-plans/[id]/route");
  const planRes = await patchPlan(
    await makeRequest(`/api/admin/package-plans/${SEED_PLAN_ID}?academyId=${ACADEMY_A_ID}`, { method: "PATCH", body: { name: "Seed 4 sesi" }, ...auth(s, c) }),
    { params: Promise.resolve({ id: SEED_PLAN_ID }) },
  );
  expect(planRes.status).toBe(200);
});
