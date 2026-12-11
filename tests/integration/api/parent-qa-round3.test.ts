/**
 * QA Pass 2, round 3 (parent pages). Tries to break fix round 2 item 1
 * (a parent cannot skip or move a started session), item 3 (skipAvailable
 * matches the real refusal) and item 4 (one 404 body), and checks that a
 * makeup for a skipped entitlement still works.
 * PgLite-backed (see tests/integration/_auth-helpers.ts). No Supabase.
 */

import { test, expect, beforeEach, afterEach, spyOn } from "bun:test";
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
let classA: string;
let versionA: string;
let slotA: string;
let studentA1: string;
let studentA2: string;
let pkgA1: string;
let pkgA2: string;
let futureOcc: string;
let futureOcc2: string;

/** Jakarta (+07:00) text for an instant, as a timestamptz literal. */
function wibText(ms: number): string {
  const shifted = new Date(ms + 7 * 3600000).toISOString(); // YYYY-MM-DDTHH:MM:SS.sssZ
  return `${shifted.slice(0, 10)} ${shifted.slice(11, 19)}+07:00`;
}

function dayOf(ms: number): string {
  return new Date(ms + 7 * 3600000).toISOString().slice(0, 10);
}

async function addOccurrence(startMs: number, capacity = 12): Promise<string> {
  const id = randomUUID();
  await db.query(
    `INSERT INTO training_occurrences (id, academy_id, class_id, schedule_slot_id, schedule_version_id, occurrence_date, start_at, end_at, status, capacity) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'planned', $9);`,
    [id, ACADEMY_A_ID, classA, slotA, versionA, dayOf(startMs), wibText(startMs), wibText(startMs + 3600000), capacity],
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
  parentA = await createTestUser(db, { email: "qa-r3-parent-a@example.com", password: "password123", role: "parent", academyId: ACADEMY_A_ID });

  classA = randomUUID();
  await db.query(`INSERT INTO classes (id, academy_id, name, capacity) VALUES ($1, $2, 'QA Class R3', 12);`, [classA, ACADEMY_A_ID]);
  versionA = randomUUID();
  await db.query(`INSERT INTO schedule_versions (id, class_id, effective_from, status) VALUES ($1, $2, '2026-01-01', 'active');`, [versionA, classA]);
  slotA = randomUUID();
  await db.query(`INSERT INTO schedule_slots (id, schedule_version_id, weekday, start_time, end_time) VALUES ($1, $2, 2, '15:00', '16:00');`, [slotA, versionA]);

  studentA1 = randomUUID();
  await db.query(`INSERT INTO students (id, academy_id, full_name) VALUES ($1, $2, 'QA-Child R3 one');`, [studentA1, ACADEMY_A_ID]);
  await db.query(`INSERT INTO guardian_student_links (id, guardian_user_id, student_id, is_primary) VALUES ($1, $2, $3, true);`, [randomUUID(), parentA.id, studentA1]);
  await db.query(`INSERT INTO student_enrollments (id, student_id, class_id, effective_from) VALUES ($1, $2, $3, '2026-01-01');`, [randomUUID(), studentA1, classA]);

  // Second child of the SAME parent.
  studentA2 = randomUUID();
  await db.query(`INSERT INTO students (id, academy_id, full_name) VALUES ($1, $2, 'QA-Child R3 two');`, [studentA2, ACADEMY_A_ID]);
  await db.query(`INSERT INTO guardian_student_links (id, guardian_user_id, student_id, is_primary) VALUES ($1, $2, $3, false);`, [randomUUID(), parentA.id, studentA2]);
  await db.query(`INSERT INTO student_enrollments (id, student_id, class_id, effective_from) VALUES ($1, $2, $3, '2026-01-01');`, [randomUUID(), studentA2, classA]);

  const planId = randomUUID();
  await db.query(`INSERT INTO package_plans (id, academy_id, name, session_count) VALUES ($1, $2, 'QA Plan R3', 8);`, [planId, ACADEMY_A_ID]);
  pkgA1 = randomUUID();
  await db.query(`INSERT INTO student_packages (id, student_id, package_plan_id, class_id_at_purchase, skip_allowance) VALUES ($1, $2, $3, $4, 1);`, [pkgA1, studentA1, planId, classA]);
  pkgA2 = randomUUID();
  await db.query(`INSERT INTO student_packages (id, student_id, package_plan_id, class_id_at_purchase, skip_allowance) VALUES ($1, $2, $3, $4, 1);`, [pkgA2, studentA2, planId, classA]);

  futureOcc = await addOccurrence(Date.now() + 3 * 86400000);
  futureOcc2 = await addOccurrence(Date.now() + 4 * 86400000);
});

afterEach(async () => {
  teardownDateMock();
  await teardownTestDb();
});

let dateSpy: ReturnType<typeof spyOn> | null = null;
function setNow(ms: number): void {
  if (dateSpy) dateSpy.mockRestore();
  dateSpy = spyOn(Date, "now").mockImplementation(() => ms);
}
function teardownDateMock(): void {
  if (dateSpy) dateSpy.mockRestore();
  dateSpy = null;
}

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

async function skipRoute(child: string, entitlementId: string, key: string, ck: { s: string; c: string }, body: unknown = {}) {
  const { POST } = await import("@/app/api/parent/children/[studentId]/entitlements/[entitlementId]/skip/route");
  return POST(
    await postRequest(`/api/parent/children/${child}/entitlements/${entitlementId}/skip?academyId=${ACADEMY_A_ID}`, body, key, ck),
    { params: Promise.resolve({ studentId: child, entitlementId }) },
  );
}

async function moveRoute(child: string, entitlementId: string, expectedCurrent: string, destination: string, key: string, ck: { s: string; c: string }) {
  const { POST } = await import("@/app/api/parent/children/[studentId]/entitlements/[entitlementId]/move/route");
  return POST(
    await postRequest(
      `/api/parent/children/${child}/entitlements/${entitlementId}/move?academyId=${ACADEMY_A_ID}`,
      { destinationOccurrenceId: destination, expectedCurrentOccurrenceId: expectedCurrent },
      key,
      ck,
    ),
    { params: Promise.resolve({ studentId: child, entitlementId }) },
  );
}

async function makeupRoute(child: string, entitlementId: string, destination: string, key: string, ck: { s: string; c: string }) {
  const { POST } = await import("@/app/api/parent/children/[studentId]/entitlements/[entitlementId]/makeup/route");
  return POST(
    await postRequest(`/api/parent/children/${child}/entitlements/${entitlementId}/makeup?academyId=${ACADEMY_A_ID}`, { destinationOccurrenceId: destination }, key, ck),
    { params: Promise.resolve({ studentId: child, entitlementId }) },
  );
}

async function state(id: string): Promise<{ status: string; assigned_occurrence_id: string | null; skip_used: boolean }> {
  const r = await db.query<{ status: string; assigned_occurrence_id: string | null; skip_used: boolean }>(
    `SELECT status, assigned_occurrence_id, skip_used FROM session_entitlements WHERE id = $1;`, [id],
  );
  return r.rows[0]!;
}

async function eventCount(id: string, type?: string): Promise<number> {
  const r = type
    ? await db.query<{ c: number }>(`SELECT COUNT(*)::int AS c FROM entitlement_events WHERE entitlement_id = $1 AND event_type = $2;`, [id, type])
    : await db.query<{ c: number }>(`SELECT COUNT(*)::int AS c FROM entitlement_events WHERE entitlement_id = $1;`, [id]);
  return r.rows[0]!.c;
}

async function errorDetail(res: Response): Promise<string | undefined> {
  return ((await res.json()) as { error: { detail?: string } }).error.detail;
}

// === Item 1: boundaries and edge cases ======================================

test("R3-1: skip at exactly start_at == now is refused (409 past_occurrence), nothing changes", async () => {
  const start = Math.floor(Date.now() / 1000) * 1000 + 3600000; // whole second, one hour ahead
  const occ = await addOccurrence(start);
  const ent = await addEntitlement(pkgA1, 1, "active", occ);
  const ck = await sessionCookies(parentA.email, parentA.password);
  setNow(start);
  const res = await skipRoute(studentA1, ent, "r3-eq-skip", ck);
  expect(res.status).toBe(409);
  expect(await errorDetail(res)).toBe("past_occurrence");
  expect(await state(ent)).toEqual({ status: "active", assigned_occurrence_id: occ, skip_used: false });
  expect(await eventCount(ent)).toBe(0);
});

test("R3-2: skip one millisecond before start_at is accepted (boundary is exact)", async () => {
  const start = Math.floor(Date.now() / 1000) * 1000 + 3600000;
  const occ = await addOccurrence(start);
  const ent = await addEntitlement(pkgA1, 1, "active", occ);
  const ck = await sessionCookies(parentA.email, parentA.password);
  setNow(start - 1);
  const res = await skipRoute(studentA1, ent, "r3-before-skip", ck);
  expect(res.status).toBe(200);
  expect(await state(ent)).toEqual({ status: "skipped", assigned_occurrence_id: null, skip_used: true });
});

test("R3-3: move at exactly start_at == now (source) is refused, nothing changes", async () => {
  const start = Math.floor(Date.now() / 1000) * 1000 + 3600000;
  const occ = await addOccurrence(start);
  const ent = await addEntitlement(pkgA1, 1, "active", occ);
  const ck = await sessionCookies(parentA.email, parentA.password);
  setNow(start);
  const res = await moveRoute(studentA1, ent, occ, futureOcc, "r3-eq-move", ck);
  expect(res.status).toBe(409);
  expect(await errorDetail(res)).toBe("past_occurrence");
  expect(await state(ent)).toEqual({ status: "active", assigned_occurrence_id: occ, skip_used: false });
  expect(await eventCount(ent, "normal_moved")).toBe(0);
});

test("R3-4: a session that started one hour ago (stored as +07:00 text) cannot be skipped or moved", async () => {
  const occ = await addOccurrence(Date.now() - 3600000);
  const ent = await addEntitlement(pkgA1, 1, "active", occ);
  const ck = await sessionCookies(parentA.email, parentA.password);

  const skip = await skipRoute(studentA1, ent, "r3-hour-skip", ck);
  expect(skip.status).toBe(409);
  expect(await errorDetail(skip)).toBe("past_occurrence");

  const move = await moveRoute(studentA1, ent, occ, futureOcc, "r3-hour-move", ck);
  expect(move.status).toBe(409);
  expect(await errorDetail(move)).toBe("past_occurrence");

  expect(await state(ent)).toEqual({ status: "active", assigned_occurrence_id: occ, skip_used: false });
  expect(await eventCount(ent)).toBe(0);
  const used = await db.query<{ c: number }>(`SELECT COUNT(*)::int AS c FROM session_entitlements WHERE student_package_id = $1 AND skip_used = TRUE;`, [pkgA1]);
  expect(used.rows[0]!.c).toBe(0);
});

test("R3-5: attended session two days ago: skip is refused with exactly 409 past_occurrence (not any 4xx)", async () => {
  const occ = await addOccurrence(Date.now() - 2 * 86400000);
  await db.query(
    `INSERT INTO attendance_records (id, training_occurrence_id, student_id, status, recorded_by) VALUES ($1, $2, $3, 'present', $4);`,
    [randomUUID(), occ, studentA1, parentA.id],
  );
  const ent = await addEntitlement(pkgA1, 1, "active", occ);
  const ck = await sessionCookies(parentA.email, parentA.password);
  const res = await skipRoute(studentA1, ent, "r3-attended-skip", ck);
  expect(res.status).toBe(409);
  expect(await errorDetail(res)).toBe("past_occurrence");
  expect(await state(ent)).toEqual({ status: "active", assigned_occurrence_id: occ, skip_used: false });
});

test("R3-6: no-op move (destination equals current) on a started session returns noOp and changes nothing", async () => {
  const occ = await addOccurrence(Date.now() - 3600000);
  const ent = await addEntitlement(pkgA1, 1, "active", occ);
  const before = await eventCount(ent);
  const ck = await sessionCookies(parentA.email, parentA.password);
  const res = await moveRoute(studentA1, ent, occ, occ, "r3-noop-started", ck);
  // Observed: the early no-op return runs before the started check.
  const body = (await res.json()) as { noOp?: boolean; moveCountUsed?: number };
  expect(res.status).toBe(200);
  expect(body.noOp).toBe(true);
  expect(body.moveCountUsed).toBe(0);
  expect(await state(ent)).toEqual({ status: "active", assigned_occurrence_id: occ, skip_used: false });
  expect(await eventCount(ent, "normal_moved")).toBe(0);
  expect(await eventCount(ent)).toBe(before);
});

test("R3-7: move whose destination is future but whose source started is refused", async () => {
  const occ = await addOccurrence(Date.now() - 3600000);
  const ent = await addEntitlement(pkgA1, 1, "active", occ);
  const ck = await sessionCookies(parentA.email, parentA.password);
  const res = await moveRoute(studentA1, ent, occ, futureOcc, "r3-src-started", ck);
  expect(res.status).toBe(409);
  expect(await errorDetail(res)).toBe("past_occurrence");
  expect(await state(ent)).toEqual({ status: "active", assigned_occurrence_id: occ, skip_used: false });
});

test("R3-8: move to a destination that has started (source future) is refused with past_occurrence", async () => {
  const startedDest = await addOccurrence(Date.now() - 3600000);
  const ent = await addEntitlement(pkgA1, 1, "active", futureOcc2);
  const ck = await sessionCookies(parentA.email, parentA.password);
  const res = await moveRoute(studentA1, ent, futureOcc2, startedDest, "r3-dest-started", ck);
  expect(res.status).toBe(409);
  expect(await errorDetail(res)).toBe("past_occurrence");
  expect(await state(ent)).toEqual({ status: "active", assigned_occurrence_id: futureOcc2, skip_used: false });
});

test("R3-9: idempotent replay after the session started returns the stored result and changes nothing", async () => {
  const start = Math.floor(Date.now() / 1000) * 1000 + 3600000;
  const occ = await addOccurrence(start);
  const ent = await addEntitlement(pkgA1, 1, "active", occ);
  const ck = await sessionCookies(parentA.email, parentA.password);
  setNow(start - 60000);
  const first = await skipRoute(studentA1, ent, "r3-replay-key", ck);
  expect(first.status).toBe(200);
  setNow(start + 60000); // the session has now started
  const replay = await skipRoute(studentA1, ent, "r3-replay-key", ck);
  expect(replay.status).toBe(200);
  expect(await state(ent)).toEqual({ status: "skipped", assigned_occurrence_id: null, skip_used: true });
  expect(await eventCount(ent, "skip_requested")).toBe(1);
  // Same key, different body: refused.
  const other = await skipRoute(studentA1, ent, "r3-replay-key", ck, { reason: "different" });
  expect(other.status).toBe(409);
  expect(await errorDetail(other)).toBe("idempotency_key_reuse");
});

test("R3-10: makeup for a skipped entitlement whose original session started still works (future destination)", async () => {
  const startedOcc = await addOccurrence(Date.now() - 3600000);
  const ent = await addEntitlement(pkgA1, 1, "skipped", startedOcc, true);
  const ck = await sessionCookies(parentA.email, parentA.password);
  const res = await makeupRoute(studentA1, ent, futureOcc, "r3-makeup-after-start", ck);
  expect(res.status).toBe(200);
  expect(await state(ent)).toEqual({ status: "active", assigned_occurrence_id: futureOcc, skip_used: true });
});

test("R3-11: makeup into a destination that has started is refused (past_occurrence)", async () => {
  const startedDest = await addOccurrence(Date.now() - 3600000);
  const ent = await addEntitlement(pkgA1, 1, "skipped", null, true);
  const ck = await sessionCookies(parentA.email, parentA.password);
  const res = await makeupRoute(studentA1, ent, startedDest, "r3-makeup-started-dest", ck);
  expect(res.status).toBe(409);
  expect(await errorDetail(res)).toBe("past_occurrence");
  expect(await state(ent)).toEqual({ status: "skipped", assigned_occurrence_id: null, skip_used: true });
});

// === Item 3: skipAvailable agrees with the real refusal ======================

test("R3-12 (changed by D-06): skipAvailable is true and a second skip in the same package succeeds", async () => {
  const ck = await sessionCookies(parentA.email, parentA.password);
  const entOk = await addEntitlement(pkgA1, 1, "active", futureOcc);
  const { GET } = await import("@/app/api/parent/children/[studentId]/schedule/route");
  const rows = async () => ((await (await GET(
    await makeRequest(`/api/parent/children/${studentA1}/schedule?academyId=${ACADEMY_A_ID}`, { cookies: { [sessionCookieName()]: ck.s } }),
    { params: Promise.resolve({ studentId: studentA1 }) },
  )).json()) as { schedule: { entitlementId: string; skipAvailable: boolean }[] }).schedule;

  expect((await rows()).find((r) => r.entitlementId === entOk)!.skipAvailable).toBe(true);
  const ok = await skipRoute(studentA1, entOk, "r3-avail-true", ck);
  expect(ok.status).toBe(200);

  // No skip limit (owner decision D-06): a second future session still shows true and can be skipped.
  const entNo = await addEntitlement(pkgA1, 2, "active", futureOcc2);
  expect((await rows()).find((r) => r.entitlementId === entNo)!.skipAvailable).toBe(true);
  const no = await skipRoute(studentA1, entNo, "r3-avail-false", ck);
  expect(no.status).toBe(200);
  expect(await state(entNo)).toEqual({ status: "skipped", assigned_occurrence_id: null, skip_used: true });
});

// === Item 4: same 404 for every wrong-child or unknown combination ===========

test("R3-13: a sibling's entitlement under the other child's URL gives the same 404 body as an unknown id", async () => {
  // Entitlement belongs to child 2; URL names child 1 (same parent, so access is granted).
  const sibling = await addEntitlement(pkgA2, 1, "active", futureOcc);
  const ck = await sessionCookies(parentA.email, parentA.password);
  const { GET } = await import("@/app/api/parent/children/[studentId]/entitlements/[entitlementId]/eligible-occurrences/route");
  const call = async (id: string) => GET(
    await makeRequest(`/api/parent/children/${studentA1}/entitlements/${id}/eligible-occurrences?academyId=${ACADEMY_A_ID}`, { cookies: { [sessionCookieName()]: ck.s } }),
    { params: Promise.resolve({ studentId: studentA1, entitlementId: id }) },
  );
  const sib = await call(sibling);
  const unknown = await call(randomUUID());
  expect(sib.status).toBe(404);
  expect(unknown.status).toBe(404);
  expect(await sib.text()).toBe(await unknown.text());
});

test("R3-14: skip, move and makeup with a sibling's entitlement under the wrong child URL all give 404", async () => {
  const sibling = await addEntitlement(pkgA2, 1, "active", futureOcc);
  const skippedSibling = await addEntitlement(pkgA2, 2, "skipped", null, true);
  const ck = await sessionCookies(parentA.email, parentA.password);
  const s = await skipRoute(studentA1, sibling, "r3-sib-skip", ck);
  const m = await moveRoute(studentA1, sibling, futureOcc, futureOcc2, "r3-sib-move", ck);
  const k = await makeupRoute(studentA1, skippedSibling, futureOcc2, "r3-sib-makeup", ck);
  expect(s.status).toBe(404);
  expect(m.status).toBe(404);
  expect(k.status).toBe(404);
  expect(await state(sibling)).toEqual({ status: "active", assigned_occurrence_id: futureOcc, skip_used: false });
});
