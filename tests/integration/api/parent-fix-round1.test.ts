/**
 * Parent pages, fix round 1 (docs/tasks/02-parent-pages/fix-task.md).
 * Behaviour tests for the rules the QA pass found wrong: times in UTC, makeup
 * rules, the studentId in the URL, published-only videos, the dashboard limit,
 * auth before validation, the history lock detail, and list limits.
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
let parentB: TestUser;
let studentA1: string;
let studentA2: string;
let classA: string;
let classB: string;
let versionA: string;
let slotA: string;
let pkgId: string;
let entActiveId: string;
let entSkippedId: string;
let occ1Id: string;
let occ2Id: string;
let occPastId: string;
let occClassBId: string;

beforeEach(async () => {
  db = await setupTestDb();
  await db.query(`INSERT INTO academies (id, name, slug, timezone, is_active) VALUES ($1, 'A', 'a', 'Asia/Jakarta', true);`, [ACADEMY_A_ID]);
  parentA = await createTestUser(db, { email: "qa-fix1-parent-a@example.com", password: "password123", role: "parent", academyId: ACADEMY_A_ID });
  parentB = await createTestUser(db, { email: "qa-fix1-parent-b@example.com", password: "password123", role: "parent", academyId: ACADEMY_A_ID });

  classA = randomUUID();
  await db.query(`INSERT INTO classes (id, academy_id, name, capacity) VALUES ($1, $2, 'QA Class A', 12);`, [classA, ACADEMY_A_ID]);
  classB = randomUUID();
  await db.query(`INSERT INTO classes (id, academy_id, name, capacity) VALUES ($1, $2, 'QA Class B', 12);`, [classB, ACADEMY_A_ID]);

  studentA1 = randomUUID();
  await db.query(`INSERT INTO students (id, academy_id, full_name) VALUES ($1, $2, 'QA-Child A1');`, [studentA1, ACADEMY_A_ID]);
  await db.query(`INSERT INTO guardian_student_links (id, guardian_user_id, student_id, is_primary) VALUES ($1, $2, $3, true);`, [randomUUID(), parentA.id, studentA1]);
  await db.query(`INSERT INTO student_enrollments (id, student_id, class_id, effective_from) VALUES ($1, $2, $3, '2026-01-01');`, [randomUUID(), studentA1, classA]);

  // A second child of the same parent, with no packages. Used to show that
  // "not this student" on a URL is refused even for a linked child.
  studentA2 = randomUUID();
  await db.query(`INSERT INTO students (id, academy_id, full_name) VALUES ($1, $2, 'QA-Child A2');`, [studentA2, ACADEMY_A_ID]);
  await db.query(`INSERT INTO guardian_student_links (id, guardian_user_id, student_id, is_primary) VALUES ($1, $2, $3, false);`, [randomUUID(), parentA.id, studentA2]);

  versionA = randomUUID();
  await db.query(`INSERT INTO schedule_versions (id, class_id, effective_from, status) VALUES ($1, $2, '2026-01-01', 'active');`, [versionA, classA]);
  slotA = randomUUID();
  await db.query(`INSERT INTO schedule_slots (id, schedule_version_id, weekday, start_time, end_time) VALUES ($1, $2, 2, '15:00', '16:00');`, [slotA, versionA]);

  const versionB = randomUUID();
  await db.query(`INSERT INTO schedule_versions (id, class_id, effective_from, status) VALUES ($1, $2, '2026-01-01', 'active');`, [versionB, classB]);
  const slotB = randomUUID();
  await db.query(`INSERT INTO schedule_slots (id, schedule_version_id, weekday, start_time, end_time) VALUES ($1, $2, 6, '15:00', '16:00');`, [slotB, versionB]);

  // Future occurrences are stored as explicit UTC instants: 15:00 WIB = 08:00Z.
  occ1Id = randomUUID();
  occ2Id = randomUUID();
  occPastId = randomUUID();
  occClassBId = randomUUID();
  const occ = (id: string, cls: string, slot: string, ver: string, date: string, start: string, end: string) =>
    db.query(
      `INSERT INTO training_occurrences (id, academy_id, class_id, schedule_slot_id, schedule_version_id, occurrence_date, start_at, end_at, status, capacity) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'planned', 12);`,
      [id, ACADEMY_A_ID, cls, slot, ver, date, start, end],
    );
  await occ(occ1Id, classA, slotA, versionA, "2027-06-16", "2027-06-16 08:00:00+00", "2027-06-16 09:00:00+00");
  await occ(occ2Id, classA, slotA, versionA, "2027-06-23", "2027-06-23 08:00:00+00", "2027-06-23 09:00:00+00");
  await occ(occPastId, classA, slotA, versionA, "2026-06-02", "2026-06-02 08:00:00+00", "2026-06-02 09:00:00+00");
  await occ(occClassBId, classB, slotB, versionB, "2027-06-19", "2027-06-19 08:00:00+00", "2027-06-19 09:00:00+00");

  const planId = randomUUID();
  await db.query(`INSERT INTO package_plans (id, academy_id, name, session_count) VALUES ($1, $2, 'QA Standard 8', 8);`, [planId, ACADEMY_A_ID]);
  pkgId = randomUUID();
  await db.query(`INSERT INTO student_packages (id, student_id, package_plan_id, class_id_at_purchase, skip_allowance) VALUES ($1, $2, $3, $4, 1);`, [pkgId, studentA1, planId, classA]);

  entActiveId = randomUUID();
  await db.query(`INSERT INTO session_entitlements (id, student_package_id, sequence, status, original_occurrence_id, assigned_occurrence_id) VALUES ($1, $2, 1, 'active', $3, $3);`, [entActiveId, pkgId, occ1Id]);
  entSkippedId = randomUUID();
  await db.query(`INSERT INTO session_entitlements (id, student_package_id, sequence, status, original_occurrence_id, assigned_occurrence_id, skip_used) VALUES ($1, $2, 2, 'skipped', $3, NULL, true);`, [entSkippedId, pkgId, occ1Id]);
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

// === Times (PAR-QA-01) ====================================================

test("times: schedule, eligible occurrences and dashboard send true UTC instants ending in Z", async () => {
  const { s } = await login(parentA.email, parentA.password);
  const { GET: schedule } = await import("@/app/api/parent/children/[studentId]/schedule/route");
  const res = await schedule(
    await makeRequest(`/api/parent/children/${studentA1}/schedule?academyId=${ACADEMY_A_ID}`, { cookies: { [sessionCookieName()]: s } }),
    { params: Promise.resolve({ studentId: studentA1 }) },
  );
  expect(res.status).toBe(200);
  const body = (await res.json()) as { schedule: { entitlementId: string; startAt: string | null }[] };
  const row = body.schedule.find((r) => r.entitlementId === entActiveId);
  // 15:00 WIB on 2027-06-16 is 08:00 UTC.
  expect(row!.startAt).toBe("2027-06-16T08:00:00Z");

  const { GET: eligible } = await import("@/app/api/parent/children/[studentId]/entitlements/[entitlementId]/eligible-occurrences/route");
  const el = await eligible(
    await makeRequest(`/api/parent/children/${studentA1}/entitlements/${entSkippedId}/eligible-occurrences?academyId=${ACADEMY_A_ID}`, { cookies: { [sessionCookieName()]: s } }),
    { params: Promise.resolve({ studentId: studentA1, entitlementId: entSkippedId }) },
  );
  const eb = (await el.json()) as { occurrences: { id: string; startAt: string; endAt: string }[] };
  const occ2 = eb.occurrences.find((o) => o.id === occ2Id);
  expect(occ2!.startAt).toBe("2027-06-23T08:00:00Z");
  expect(occ2!.endAt).toBe("2027-06-23T09:00:00Z");

  const { GET: summary } = await import("@/app/api/parent/dashboard/summary/route");
  const sres = await summary(await makeRequest(`/api/parent/dashboard/summary?academyId=${ACADEMY_A_ID}`, { cookies: { [sessionCookieName()]: s } }));
  const sb = (await sres.json()) as { upcomingSessions: { occurrenceDate: string; startAt: string }[] };
  expect(sb.upcomingSessions.find((u) => u.occurrenceDate === "2027-06-16")!.startAt).toBe("2027-06-16T08:00:00Z");
});

// === Dashboard: one row per child and session; the limit counts sessions =====

test("dashboard: upcoming sessions are distinct per child and session, and the limit of 10 counts sessions", async () => {
  // Nine more future occurrences, each with two active entitlements of studentA1.
  let seq = 10;
  for (let i = 0; i < 9; i++) {
    const occId = randomUUID();
    const date = `2027-07-${String(i + 1).padStart(2, "0")}`;
    await db.query(
      `INSERT INTO training_occurrences (id, academy_id, class_id, schedule_slot_id, schedule_version_id, occurrence_date, start_at, end_at, status, capacity) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'planned', 12);`,
      [occId, ACADEMY_A_ID, classA, slotA, versionA, date, `${date} 08:00:00+00`, `${date} 09:00:00+00`],
    );
    for (let k = 0; k < 2; k++) {
      await db.query(
        `INSERT INTO session_entitlements (id, student_package_id, sequence, status, original_occurrence_id, assigned_occurrence_id) VALUES ($1, $2, $3, 'active', $4, $4);`,
        [randomUUID(), pkgId, seq++, occId],
      );
    }
  }
  const { s } = await login(parentA.email, parentA.password);
  const { GET } = await import("@/app/api/parent/dashboard/summary/route");
  const res = await GET(await makeRequest(`/api/parent/dashboard/summary?academyId=${ACADEMY_A_ID}`, { cookies: { [sessionCookieName()]: s } }));
  expect(res.status).toBe(200);
  const json = (await res.json()) as { upcomingSessions: { studentId: string; occurrenceDate: string }[] };
  const keys = json.upcomingSessions.map((u) => `${u.studentId}|${u.occurrenceDate}`);
  expect(keys.length).toBe(10);
  expect(new Set(keys).size).toBe(keys.length);
  // The earliest session comes first.
  expect(json.upcomingSessions[0]!.occurrenceDate).toBe("2027-06-16");
});

// === Makeup rules (PAR-QA-03, 04) ========================================

test("makeup: a future occurrence of the package's class is still accepted (control)", async () => {
  const { s, c } = await login(parentA.email, parentA.password);
  const { POST } = await import("@/app/api/parent/children/[studentId]/entitlements/[entitlementId]/makeup/route");
  const res = await POST(
    await makeRequest(`/api/parent/children/${studentA1}/entitlements/${entSkippedId}/makeup?academyId=${ACADEMY_A_ID}`, {
      method: "POST", ...auth(s, c, `fix1-ok-${randomUUID()}`), body: { destinationOccurrenceId: occ2Id },
    }),
    { params: Promise.resolve({ studentId: studentA1, entitlementId: entSkippedId }) },
  );
  expect(res.status).toBe(200);
  const row = await db.query<{ status: string; assigned_occurrence_id: string }>(`SELECT status, assigned_occurrence_id FROM session_entitlements WHERE id = $1;`, [entSkippedId]);
  expect(row.rows[0]!.status).toBe("active");
  expect(row.rows[0]!.assigned_occurrence_id).toBe(occ2Id);
});

test("makeup: a past destination is refused with past_occurrence and nothing changes", async () => {
  const { s, c } = await login(parentA.email, parentA.password);
  const { POST } = await import("@/app/api/parent/children/[studentId]/entitlements/[entitlementId]/makeup/route");
  const res = await POST(
    await makeRequest(`/api/parent/children/${studentA1}/entitlements/${entSkippedId}/makeup?academyId=${ACADEMY_A_ID}`, {
      method: "POST", ...auth(s, c, `fix1-past-${randomUUID()}`), body: { destinationOccurrenceId: occPastId },
    }),
    { params: Promise.resolve({ studentId: studentA1, entitlementId: entSkippedId }) },
  );
  expect(res.status).toBe(409);
  expect(((await res.json()) as { error: { detail?: string } }).error.detail).toBe("past_occurrence");
  const row = await db.query<{ status: string }>(`SELECT status FROM session_entitlements WHERE id = $1;`, [entSkippedId]);
  expect(row.rows[0]!.status).toBe("skipped");
});

test("makeup: another class is refused with class_mismatch", async () => {
  const { s, c } = await login(parentA.email, parentA.password);
  const { POST } = await import("@/app/api/parent/children/[studentId]/entitlements/[entitlementId]/makeup/route");
  const res = await POST(
    await makeRequest(`/api/parent/children/${studentA1}/entitlements/${entSkippedId}/makeup?academyId=${ACADEMY_A_ID}`, {
      method: "POST", ...auth(s, c, `fix1-class-${randomUUID()}`), body: { destinationOccurrenceId: occClassBId },
    }),
    { params: Promise.resolve({ studentId: studentA1, entitlementId: entSkippedId }) },
  );
  expect(res.status).toBe(409);
  expect(((await res.json()) as { error: { detail?: string } }).error.detail).toBe("class_mismatch");
});

// === URL studentId (PAR-QA-05) ===========================================

test("skip: a linked child who does not own the entitlement gets 404 and nothing is skipped", async () => {
  const { s, c } = await login(parentA.email, parentA.password);
  const { POST } = await import("@/app/api/parent/children/[studentId]/entitlements/[entitlementId]/skip/route");
  const res = await POST(
    await makeRequest(`/api/parent/children/${studentA2}/entitlements/${entActiveId}/skip?academyId=${ACADEMY_A_ID}`, {
      method: "POST", ...auth(s, c, `fix1-skip-${randomUUID()}`), body: {},
    }),
    { params: Promise.resolve({ studentId: studentA2, entitlementId: entActiveId }) },
  );
  expect(res.status).toBe(404);
  const row = await db.query<{ status: string }>(`SELECT status FROM session_entitlements WHERE id = $1;`, [entActiveId]);
  expect(row.rows[0]!.status).toBe("active");
});

test("makeup: the URL student must own the entitlement (404, not a change)", async () => {
  const { s, c } = await login(parentA.email, parentA.password);
  const { POST } = await import("@/app/api/parent/children/[studentId]/entitlements/[entitlementId]/makeup/route");
  const res = await POST(
    await makeRequest(`/api/parent/children/${studentA2}/entitlements/${entSkippedId}/makeup?academyId=${ACADEMY_A_ID}`, {
      method: "POST", ...auth(s, c, `fix1-mk-${randomUUID()}`), body: { destinationOccurrenceId: occ2Id },
    }),
    { params: Promise.resolve({ studentId: studentA2, entitlementId: entSkippedId }) },
  );
  expect(res.status).toBe(404);
  const row = await db.query<{ status: string }>(`SELECT status FROM session_entitlements WHERE id = $1;`, [entSkippedId]);
  expect(row.rows[0]!.status).toBe("skipped");
});

test("skip: a malformed studentId in the URL is 422, not a 500 and not a change", async () => {
  const { s, c } = await login(parentA.email, parentA.password);
  const { POST } = await import("@/app/api/parent/children/[studentId]/entitlements/[entitlementId]/skip/route");
  const res = await POST(
    await makeRequest(`/api/parent/children/not-an-id/entitlements/${entActiveId}/skip?academyId=${ACADEMY_A_ID}`, {
      method: "POST", ...auth(s, c, `fix1-bad-${randomUUID()}`), body: {},
    }),
    { params: Promise.resolve({ studentId: "not-an-id", entitlementId: entActiveId }) },
  );
  expect(res.status).toBe(422);
});

// === History lock detail (PAR-UX-02) ====================================

test("move: a session in the locked history returns 403 with detail history_locked", async () => {
  const lockedEnt = randomUUID();
  await db.query(
    `INSERT INTO session_entitlements (id, student_package_id, sequence, status, original_occurrence_id, assigned_occurrence_id) VALUES ($1, $2, 20, 'active', $3, $3);`,
    [lockedEnt, pkgId, occPastId],
  );
  const { s, c } = await login(parentA.email, parentA.password);
  const { POST } = await import("@/app/api/parent/children/[studentId]/entitlements/[entitlementId]/move/route");
  const res = await POST(
    await makeRequest(`/api/parent/children/${studentA1}/entitlements/${lockedEnt}/move?academyId=${ACADEMY_A_ID}`, {
      method: "POST", ...auth(s, c, `fix1-lock-${randomUUID()}`),
      body: { destinationOccurrenceId: occ2Id, expectedCurrentOccurrenceId: occPastId },
    }),
    { params: Promise.resolve({ studentId: studentA1, entitlementId: lockedEnt }) },
  );
  expect(res.status).toBe(403);
  expect(((await res.json()) as { error: { detail?: string } }).error.detail).toBe("history_locked");
});

test("skip: a session in the locked history returns 403 with detail history_locked", async () => {
  const lockedEnt = randomUUID();
  await db.query(
    `INSERT INTO session_entitlements (id, student_package_id, sequence, status, original_occurrence_id, assigned_occurrence_id) VALUES ($1, $2, 21, 'active', $3, $3);`,
    [lockedEnt, pkgId, occPastId],
  );
  const { s, c } = await login(parentA.email, parentA.password);
  const { POST } = await import("@/app/api/parent/children/[studentId]/entitlements/[entitlementId]/skip/route");
  const res = await POST(
    await makeRequest(`/api/parent/children/${studentA1}/entitlements/${lockedEnt}/skip?academyId=${ACADEMY_A_ID}`, {
      method: "POST", ...auth(s, c, `fix1-slock-${randomUUID()}`), body: {},
    }),
    { params: Promise.resolve({ studentId: studentA1, entitlementId: lockedEnt }) },
  );
  expect(res.status).toBe(403);
  expect(((await res.json()) as { error: { detail?: string } }).error.detail).toBe("history_locked");
});

// === Auth before validation (PAR-QA-11) ==================================

test("write routes: no session gives 401 even with no Idempotency-Key and a malformed id", async () => {
  const { POST: skip } = await import("@/app/api/parent/children/[studentId]/entitlements/[entitlementId]/skip/route");
  const res1 = await skip(
    await makeRequest(`/api/parent/children/bad/entitlements/bad/skip?academyId=${ACADEMY_A_ID}`, { method: "POST", body: {} }),
    { params: Promise.resolve({ studentId: "bad", entitlementId: "bad" }) },
  );
  expect(res1.status).toBe(401);

  const { POST: move } = await import("@/app/api/parent/children/[studentId]/entitlements/[entitlementId]/move/route");
  const res2 = await move(
    await makeRequest(`/api/parent/children/${studentA1}/entitlements/${entActiveId}/move?academyId=${ACADEMY_A_ID}`, { method: "POST", body: {} }),
    { params: Promise.resolve({ studentId: studentA1, entitlementId: entActiveId }) },
  );
  expect(res2.status).toBe(401);

  const { POST: makeup } = await import("@/app/api/parent/children/[studentId]/entitlements/[entitlementId]/makeup/route");
  const res3 = await makeup(
    await makeRequest(`/api/parent/children/${studentA1}/entitlements/${entSkippedId}/makeup?academyId=${ACADEMY_A_ID}`, { method: "POST", body: {} }),
    { params: Promise.resolve({ studentId: studentA1, entitlementId: entSkippedId }) },
  );
  expect(res3.status).toBe(401);
});

test("write routes: with a session but no Idempotency-Key the answer is still 422 (validation after auth)", async () => {
  const { s, c } = await login(parentA.email, parentA.password);
  const { POST } = await import("@/app/api/parent/children/[studentId]/entitlements/[entitlementId]/skip/route");
  const res = await POST(
    await makeRequest(`/api/parent/children/${studentA1}/entitlements/${entActiveId}/skip?academyId=${ACADEMY_A_ID}`, {
      method: "POST", ...auth(s, c), body: {},
    }),
    { params: Promise.resolve({ studentId: studentA1, entitlementId: entActiveId }) },
  );
  expect(res.status).toBe(422);
});

// === Videos (PAR-QA-06, 12; item 8) ======================================

test("videos: the parent response has no uploadedBy and only published rows", async () => {
  await db.query(
    `INSERT INTO student_training_videos (id, student_id, uploaded_by, title, youtube_url, is_published, notes) VALUES ($1, $2, $3, 'QA-published', 'https://youtu.be/dQw4w9WgXcQ', true, 'catatan');`,
    [randomUUID(), studentA1, parentA.id],
  );
  await db.query(
    `INSERT INTO student_training_videos (id, student_id, uploaded_by, title, youtube_url, is_published) VALUES ($1, $2, $3, 'QA-draft', 'https://youtu.be/dQw4w9WgXcQ', false);`,
    [randomUUID(), studentA1, parentA.id],
  );
  const { s } = await login(parentA.email, parentA.password);
  const { GET } = await import("@/app/api/parent/students/[id]/videos/route");
  const res = await GET(
    await makeRequest(`/api/parent/students/${studentA1}/videos?academyId=${ACADEMY_A_ID}`, { cookies: { [sessionCookieName()]: s } }),
    { params: Promise.resolve({ id: studentA1 }) },
  );
  expect(res.status).toBe(200);
  const json = (await res.json()) as { videos: Record<string, unknown>[] };
  expect(json.videos.map((v) => v.title)).toEqual(["QA-published"]);
  expect(json.videos[0]).not.toHaveProperty("uploadedBy");
});

test("videos: a student the parent is not linked to and an unknown student get the same 404", async () => {
  const { s: sb } = await login(parentB.email, parentB.password);
  const { GET } = await import("@/app/api/parent/students/[id]/videos/route");
  const unlinked = await GET(
    await makeRequest(`/api/parent/students/${studentA1}/videos?academyId=${ACADEMY_A_ID}`, { cookies: { [sessionCookieName()]: sb } }),
    { params: Promise.resolve({ id: studentA1 }) },
  );
  const unknownId = randomUUID();
  const { s: sa } = await login(parentA.email, parentA.password);
  const unknown = await GET(
    await makeRequest(`/api/parent/students/${unknownId}/videos?academyId=${ACADEMY_A_ID}`, { cookies: { [sessionCookieName()]: sa } }),
    { params: Promise.resolve({ id: unknownId }) },
  );
  expect(unlinked.status).toBe(404);
  expect(unknown.status).toBe(404);
  const m1 = ((await unlinked.json()) as { error: { message: string } }).error.message;
  const m2 = ((await unknown.json()) as { error: { message: string } }).error.message;
  expect(m1).toBe(m2);
});

test("videos: a malformed student id is 422", async () => {
  const { s } = await login(parentA.email, parentA.password);
  const { GET } = await import("@/app/api/parent/students/[id]/videos/route");
  const res = await GET(
    await makeRequest(`/api/parent/students/not-an-id/videos?academyId=${ACADEMY_A_ID}`, { cookies: { [sessionCookieName()]: s } }),
    { params: Promise.resolve({ id: "not-an-id" }) },
  );
  expect(res.status).toBe(422);
});

test("videos: at most 100 published videos are returned, newest first", async () => {
  for (let i = 0; i < 101; i++) {
    await db.query(
      `INSERT INTO student_training_videos (id, student_id, uploaded_by, title, youtube_url, is_published, created_at) VALUES ($1, $2, $3, $4, 'https://youtu.be/dQw4w9WgXcQ', true, now() - ($5 || ' minutes')::interval);`,
      [randomUUID(), studentA1, parentA.id, `QA-video-${i}`, String(i)],
    );
  }
  const { s } = await login(parentA.email, parentA.password);
  const { GET } = await import("@/app/api/parent/students/[id]/videos/route");
  const res = await GET(
    await makeRequest(`/api/parent/students/${studentA1}/videos?academyId=${ACADEMY_A_ID}`, { cookies: { [sessionCookieName()]: s } }),
    { params: Promise.resolve({ id: studentA1 }) },
  );
  const json = (await res.json()) as { videos: { title: string }[] };
  expect(json.videos.length).toBe(100);
  expect(json.videos[0]!.title).toBe("QA-video-0");
});

// === Packages limit (item 6) =============================================

test("packages: the parent list is cut at 100 rows (105 exist) and keeps the newest first", async () => {
  // The fixture package is bought now; 104 older packages are added. 105 rows
  // exist, so the limit must cut 5. Without the LIMIT this returns 105.
  const planId = randomUUID();
  await db.query(`INSERT INTO package_plans (id, academy_id, name, session_count) VALUES ($1, $2, 'QA Limit Plan', 4);`, [planId, ACADEMY_A_ID]);
  for (let i = 0; i < 104; i++) {
    await db.query(
      `INSERT INTO student_packages (id, student_id, package_plan_id, class_id_at_purchase, skip_allowance, purchased_at) VALUES ($1, $2, $3, $4, 1, $5);`,
      [randomUUID(), studentA1, planId, classA, new Date(Date.UTC(2001, 0, 1) + i * 60000).toISOString()],
    );
  }
  const { s } = await login(parentA.email, parentA.password);
  const { GET } = await import("@/app/api/parent/children/[studentId]/packages/route");
  const res = await GET(
    await makeRequest(`/api/parent/children/${studentA1}/packages?academyId=${ACADEMY_A_ID}`, { cookies: { [sessionCookieName()]: s } }),
    { params: Promise.resolve({ studentId: studentA1 }) },
  );
  expect(res.status).toBe(200);
  const json = (await res.json()) as { packages: { packageId: string; entitlements: unknown[] }[] };
  expect(json.packages.length).toBe(100);
  expect(json.packages[0]!.packageId).toBe(pkgId);
  expect(json.packages[0]!.entitlements.length).toBe(2);
});

test("reports: the parent list is cut at 100 rows (101 published exist)", async () => {
  for (let i = 0; i < 101; i++) {
    const semesterId = randomUUID();
    await db.query(
      `INSERT INTO semesters (id, academy_id, name, start_date, end_date) VALUES ($1, $2, $3, '2000-01-01', '2000-06-30');`,
      [semesterId, ACADEMY_A_ID, `QA Limit Semester ${i}`],
    );
    await db.query(
      `INSERT INTO student_reports (id, student_id, semester_id, author_user_id, body, published_at) VALUES ($1, $2, $3, $4, 'QA-limit body', now());`,
      [randomUUID(), studentA1, semesterId, parentA.id],
    );
  }
  const { s } = await login(parentA.email, parentA.password);
  const { GET } = await import("@/app/api/parent/children/[studentId]/reports/route");
  const res = await GET(
    await makeRequest(`/api/parent/children/${studentA1}/reports?academyId=${ACADEMY_A_ID}`, { cookies: { [sessionCookieName()]: s } }),
    { params: Promise.resolve({ studentId: studentA1 }) },
  );
  expect(res.status).toBe(200);
  const json = (await res.json()) as { reports: unknown[] };
  expect(json.reports.length).toBe(100);
});
