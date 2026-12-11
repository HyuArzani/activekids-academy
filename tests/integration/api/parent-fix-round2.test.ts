/**
 * Parent pages, fix round 2 (docs/tasks/02-parent-pages/fix-task-round2.md).
 * Item 1: a parent cannot skip or move a session that has started.
 * Item 2: skipped and awaiting-makeup rows are never cut by the schedule limit.
 * Item 3: schedule rows carry skipAvailable (allowance used or not).
 * Item 4: one 404 body for an unknown and another family's entitlement.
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
let adminA: TestUser;
let classA: string;
let versionA: string;
let slotA: string;
let studentA1: string;
let studentB1: string;
let pkgA: string;
let pkgB: string;
let occStarted: string;
let occOld: string;
let occFuture: string;
let occFuture2: string;

/** UTC calendar date `days` from today, as YYYY-MM-DD. */
function isoDay(days: number): string {
  return new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
}

async function addOccurrence(day: number, time = "08:00"): Promise<string> {
  const id = randomUUID();
  const d = isoDay(day);
  await db.query(
    `INSERT INTO training_occurrences (id, academy_id, class_id, schedule_slot_id, schedule_version_id, occurrence_date, start_at, end_at, status, capacity) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'planned', 12);`,
    [id, ACADEMY_A_ID, classA, slotA, versionA, d, `${d} ${time}:00+00`, `${d} 09:00:00+00`],
  );
  return id;
}

async function addEntitlement(pkg: string, sequence: number, status: string, occ: string | null, skipUsed = false): Promise<string> {
  const id = randomUUID();
  await db.query(
    `INSERT INTO session_entitlements (id, student_package_id, sequence, status, original_occurrence_id, assigned_occurrence_id, skip_used) VALUES ($1, $2, $3, $4, $5, $6, $7);`,
    [id, pkg, sequence, status, occ, status === "skipped" ? null : occ, skipUsed],
  );
  return id;
}

beforeEach(async () => {
  db = await setupTestDb();
  await db.query(`INSERT INTO academies (id, name, slug, timezone, is_active) VALUES ($1, 'A', 'a', 'Asia/Jakarta', true);`, [ACADEMY_A_ID]);
  parentA = await createTestUser(db, { email: "qa-r2b-parent-a@example.com", password: "password123", role: "parent", academyId: ACADEMY_A_ID });
  parentB = await createTestUser(db, { email: "qa-r2b-parent-b@example.com", password: "password123", role: "parent", academyId: ACADEMY_A_ID });
  adminA = await createTestUser(db, { email: "qa-r2b-admin-a@example.com", password: "password123", role: "admin", academyId: ACADEMY_A_ID });

  classA = randomUUID();
  await db.query(`INSERT INTO classes (id, academy_id, name, capacity) VALUES ($1, $2, 'QA Class R2b', 12);`, [classA, ACADEMY_A_ID]);
  versionA = randomUUID();
  await db.query(`INSERT INTO schedule_versions (id, class_id, effective_from, status) VALUES ($1, $2, '2026-01-01', 'active');`, [versionA, classA]);
  slotA = randomUUID();
  await db.query(`INSERT INTO schedule_slots (id, schedule_version_id, weekday, start_time, end_time) VALUES ($1, $2, 2, '15:00', '16:00');`, [slotA, versionA]);

  studentA1 = randomUUID();
  await db.query(`INSERT INTO students (id, academy_id, full_name) VALUES ($1, $2, 'QA-Child R2b');`, [studentA1, ACADEMY_A_ID]);
  await db.query(`INSERT INTO guardian_student_links (id, guardian_user_id, student_id, is_primary) VALUES ($1, $2, $3, true);`, [randomUUID(), parentA.id, studentA1]);
  await db.query(`INSERT INTO student_enrollments (id, student_id, class_id, effective_from) VALUES ($1, $2, $3, '2026-01-01');`, [randomUUID(), studentA1, classA]);

  // Another family: parent B's child, with a package of their own.
  studentB1 = randomUUID();
  await db.query(`INSERT INTO students (id, academy_id, full_name) VALUES ($1, $2, 'QA-Child R2b other');`, [studentB1, ACADEMY_A_ID]);
  await db.query(`INSERT INTO guardian_student_links (id, guardian_user_id, student_id, is_primary) VALUES ($1, $2, $3, true);`, [randomUUID(), parentB.id, studentB1]);
  await db.query(`INSERT INTO student_enrollments (id, student_id, class_id, effective_from) VALUES ($1, $2, $3, '2026-01-01');`, [randomUUID(), studentB1, classA]);

  const planId = randomUUID();
  await db.query(`INSERT INTO package_plans (id, academy_id, name, session_count) VALUES ($1, $2, 'QA Plan R2b', 8);`, [planId, ACADEMY_A_ID]);
  pkgA = randomUUID();
  await db.query(`INSERT INTO student_packages (id, student_id, package_plan_id, class_id_at_purchase, skip_allowance) VALUES ($1, $2, $3, $4, 1);`, [pkgA, studentA1, planId, classA]);
  pkgB = randomUUID();
  await db.query(`INSERT INTO student_packages (id, student_id, package_plan_id, class_id_at_purchase, skip_allowance) VALUES ($1, $2, $3, $4, 1);`, [pkgB, studentB1, planId, classA]);

  occStarted = await addOccurrence(-2);
  occOld = await addOccurrence(-10);
  occFuture = await addOccurrence(3);
  occFuture2 = await addOccurrence(4);
});

afterEach(async () => { await teardownTestDb(); });

async function sessionCookies(email: string, password: string): Promise<{ s: string; c: string }> {
  const { POST } = await import("@/app/api/auth/login/route");
  const res = await POST(await makeRequest("/api/auth/login", { method: "POST", body: { email, password } }));
  expect(res.status).toBe(200);
  const sc = res.headers.get("set-cookie") ?? "";
  return {
    s: new RegExp(`${sessionCookieName()}=([^;]+)`).exec(sc)![1]!,
    c: new RegExp(`${csrfCookieName()}=([^;]+)`).exec(sc)![1]!,
  };
}

function postRequest(path: string, body: unknown, key: string, ck: { s: string; c: string }) {
  return makeRequest(path, {
    method: "POST",
    body,
    headers: { [CSRF_HEADER]: ck.c, "idempotency-key": key },
    cookies: { [sessionCookieName()]: ck.s, [csrfCookieName()]: ck.c },
  });
}

async function skipRoute(entitlementId: string, key: string, ck: { s: string; c: string }) {
  const { POST } = await import("@/app/api/parent/children/[studentId]/entitlements/[entitlementId]/skip/route");
  return POST(
    await postRequest(`/api/parent/children/${studentA1}/entitlements/${entitlementId}/skip?academyId=${ACADEMY_A_ID}`, {}, key, ck),
    { params: Promise.resolve({ studentId: studentA1, entitlementId }) },
  );
}

async function moveRoute(entitlementId: string, expectedCurrent: string, destination: string, key: string, ck: { s: string; c: string }) {
  const { POST } = await import("@/app/api/parent/children/[studentId]/entitlements/[entitlementId]/move/route");
  return POST(
    await postRequest(
      `/api/parent/children/${studentA1}/entitlements/${entitlementId}/move?academyId=${ACADEMY_A_ID}`,
      { destinationOccurrenceId: destination, expectedCurrentOccurrenceId: expectedCurrent },
      key,
      ck,
    ),
    { params: Promise.resolve({ studentId: studentA1, entitlementId }) },
  );
}

async function entitlementState(id: string): Promise<{ status: string; assigned_occurrence_id: string | null; skip_used: boolean }> {
  const r = await db.query<{ status: string; assigned_occurrence_id: string | null; skip_used: boolean }>(
    `SELECT status, assigned_occurrence_id, skip_used FROM session_entitlements WHERE id = $1;`,
    [id],
  );
  return r.rows[0]!;
}

async function countEvents(id: string, type: string): Promise<number> {
  const r = await db.query<{ c: number }>(
    `SELECT COUNT(*)::int AS c FROM entitlement_events WHERE entitlement_id = $1 AND event_type = $2;`,
    [id, type],
  );
  return r.rows[0]!.c;
}

// === Item 1: a started session cannot be skipped or moved by a parent ======

test("item 1: a started session with attendance cannot be skipped (409 past_occurrence) and nothing changes", async () => {
  const ent = await addEntitlement(pkgA, 1, "active", occStarted);
  await db.query(
    `INSERT INTO attendance_records (id, training_occurrence_id, student_id, status, recorded_by) VALUES ($1, $2, $3, 'present', $4);`,
    [randomUUID(), occStarted, studentA1, parentA.id],
  );
  const ck = await sessionCookies(parentA.email, parentA.password);
  const res = await skipRoute(ent, "r2-started-skip", ck);
  expect(res.status).toBe(409);
  expect(((await res.json()) as { error: { detail?: string } }).error.detail).toBe("past_occurrence");

  expect(await entitlementState(ent)).toEqual({ status: "active", assigned_occurrence_id: occStarted, skip_used: false });
  expect(await countEvents(ent, "skip_requested")).toBe(0);
  // The package allowance is still unused: a future session can still be skipped.
  const skips = await db.query<{ c: number }>(`SELECT COUNT(*)::int AS c FROM session_entitlements WHERE student_package_id = $1 AND skip_used = TRUE;`, [pkgA]);
  expect(skips.rows[0]!.c).toBe(0);
});

test("item 1: a started session cannot be moved (409 past_occurrence) and nothing changes", async () => {
  const ent = await addEntitlement(pkgA, 1, "active", occStarted);
  const ck = await sessionCookies(parentA.email, parentA.password);
  const res = await moveRoute(ent, occStarted, occFuture, "r2-started-move", ck);
  expect(res.status).toBe(409);
  expect(((await res.json()) as { error: { detail?: string } }).error.detail).toBe("past_occurrence");

  expect(await entitlementState(ent)).toEqual({ status: "active", assigned_occurrence_id: occStarted, skip_used: false });
  expect(await countEvents(ent, "normal_moved")).toBe(0);
});

test("item 1: an old session (outside the seven-day lock) keeps history_locked for skip and move", async () => {
  const ent = await addEntitlement(pkgA, 1, "active", occOld);
  const ck = await sessionCookies(parentA.email, parentA.password);

  const skip = await skipRoute(ent, "r2-old-skip", ck);
  expect(skip.status).toBe(403);
  expect(((await skip.json()) as { error: { detail?: string } }).error.detail).toBe("history_locked");

  const move = await moveRoute(ent, occOld, occFuture, "r2-old-move", ck);
  expect(move.status).toBe(403);
  expect(((await move.json()) as { error: { detail?: string } }).error.detail).toBe("history_locked");

  expect(await entitlementState(ent)).toEqual({ status: "active", assigned_occurrence_id: occOld, skip_used: false });
});

test("item 1: a future session can still be skipped, and a future session can still be moved", async () => {
  const ent = await addEntitlement(pkgA, 1, "active", occFuture);
  const other = await addEntitlement(pkgA, 2, "active", occFuture2);
  const ck = await sessionCookies(parentA.email, parentA.password);

  const skip = await skipRoute(ent, "r2-future-skip", ck);
  expect(skip.status).toBe(200);
  expect(await entitlementState(ent)).toEqual({ status: "skipped", assigned_occurrence_id: null, skip_used: true });

  // Move a different, future session (the package allowance does not block moves).
  const move = await moveRoute(other, occFuture2, occFuture, "r2-future-move", ck);
  expect(move.status).toBe(200);
  expect(await entitlementState(other)).toEqual({ status: "active", assigned_occurrence_id: occFuture, skip_used: false });
  expect(await countEvents(other, "normal_moved")).toBe(1);
});

test("item 1: admin domain skip is unchanged and still accepts a started session", async () => {
  // Admin rules are not changed by the parent rule. entitlements.test.ts covers
  // the admin path in depth; this checks the started-session case for admin.
  const ent = await addEntitlement(pkgA, 1, "active", occStarted);
  const { extractPrincipal } = await import("@/lib/auth/principal");
  const { skipEntitlement } = await import("@/lib/domain/entitlements");
  const { s } = await sessionCookies(adminA.email, adminA.password);
  const principal = (await extractPrincipal(await makeRequest("/api/auth/session", { cookies: { [sessionCookieName()]: s } }), db))!.principal;
  await skipEntitlement(principal, ACADEMY_A_ID, { entitlementId: ent }, db);
  expect(await entitlementState(ent)).toEqual({ status: "skipped", assigned_occurrence_id: null, skip_used: true });
});

// === Items 2 and 3: the schedule rows ======================================

async function scheduleRows(): Promise<{ entitlementId: string; status: string; skipAvailable: boolean; occurrenceId: string | null; skipAllowance?: unknown }[]> {
  const ck = await sessionCookies(parentA.email, parentA.password);
  const { GET } = await import("@/app/api/parent/children/[studentId]/schedule/route");
  const res = await GET(
    await makeRequest(`/api/parent/children/${studentA1}/schedule?academyId=${ACADEMY_A_ID}`, { cookies: { [sessionCookieName()]: ck.s } }),
    { params: Promise.resolve({ studentId: studentA1 }) },
  );
  expect(res.status).toBe(200);
  return ((await res.json()) as { schedule: never[] }).schedule;
}

test("item 3: skipAvailable is true while the package allowance is unused", async () => {
  const ent = await addEntitlement(pkgA, 1, "active", occFuture);
  const row = (await scheduleRows()).find((r) => r.entitlementId === ent)!;
  expect(row.skipAvailable).toBe(true);
  expect(row.occurrenceId).toBe(occFuture);
  // The allowance count is not sent.
  expect(row.skipAllowance).toBeUndefined();
});

test("D-06: skipAvailable stays true after an earlier skip in the package (no skip limit)", async () => {
  // An earlier skipped entitlement in the package no longer blocks a new skip.
  await addEntitlement(pkgA, 2, "skipped", occFuture2, true);
  const ent = await addEntitlement(pkgA, 1, "active", occFuture);
  const row = (await scheduleRows()).find((r) => r.entitlementId === ent)!;
  expect(row.skipAvailable).toBe(true);
  expect(row.status).toBe("active");
  expect(row.occurrenceId).toBe(occFuture);
});

test("item 2: skipped rows are listed even with more than 100 dated rows, and come first", async () => {
  // 105 dated rows on one occurrence (raise its capacity for the fixture), plus two skipped rows.
  await db.query(`UPDATE training_occurrences SET capacity = 200 WHERE id = $1;`, [occFuture]);
  for (let i = 0; i < 105; i++) {
    await addEntitlement(pkgA, 100 + i, "active", occFuture);
  }
  const skipped1 = await addEntitlement(pkgA, 300, "skipped", null, true);
  const skipped2 = await addEntitlement(pkgA, 301, "awaiting_makeup", null);

  const rows = await scheduleRows();
  // Every skipped and awaiting-makeup row is returned.
  expect(rows.some((r) => r.entitlementId === skipped1 && r.status === "skipped")).toBe(true);
  expect(rows.some((r) => r.entitlementId === skipped2 && r.status === "awaiting_makeup")).toBe(true);
  // The other rows are limited to 100; the two action rows are added to them.
  expect(rows.length).toBe(102);
  expect(rows.filter((r) => r.status === "active").length).toBe(100);
  // Action rows come first.
  expect(rows.slice(0, 2).map((r) => r.status).sort()).toEqual(["awaiting_makeup", "skipped"]);
});

// === Item 4: one 404 for another family's and an unknown entitlement =======

test("item 4: eligible-occurrences gives the same 404 body for another family's entitlement and an unknown one", async () => {
  const otherEnt = await addEntitlement(pkgB, 1, "active", occFuture);
  const ck = await sessionCookies(parentA.email, parentA.password);
  const { GET } = await import("@/app/api/parent/children/[studentId]/entitlements/[entitlementId]/eligible-occurrences/route");
  const call = async (entitlementId: string) =>
    GET(
      await makeRequest(`/api/parent/children/${studentA1}/entitlements/${entitlementId}/eligible-occurrences?academyId=${ACADEMY_A_ID}`, { cookies: { [sessionCookieName()]: ck.s } }),
      { params: Promise.resolve({ studentId: studentA1, entitlementId }) },
    );

  const other = await call(otherEnt);
  const unknown = await call(randomUUID());
  expect(other.status).toBe(404);
  expect(unknown.status).toBe(404);
  const otherBody = await other.json();
  const unknownBody = await unknown.json();
  expect(otherBody).toEqual(unknownBody);
  expect((otherBody as { error: { message: string } }).error.message).toBe("Entitlement not found.");
});
