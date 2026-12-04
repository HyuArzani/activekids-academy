/**
 * Domain: coach-to-class assignments.
 *
 * `coach_student_assignments` is the only coach scope in the schema. A row
 * links one coach to one student, optionally scoped to a class. A coach is
 * "assigned to a class" when there is an active row with that class_id. The
 * admin screen works at class level and the rows are written per enrolled
 * student:
 *
 *   - assignCoachToClass: creates or reactivates a row for every actively
 *     enrolled student of the class.
 *   - removeCoachFromClass: deactivates the coach's rows for that class.
 *   - Enrolment hooks (called inside the enrolment transaction):
 *       enrol / registration approval  -> add rows for the class's coaches
 *       transfer                       -> remove old class rows, add new
 *       end enrolment                  -> deactivate rows for that class
 *
 * Limitation (no migration): the link between a coach and a class lives only
 * in the student rows. When a class has no active student, no row exists and
 * the coach is no longer listed for that class. A dedicated class-coach table
 * would fix this; see docs/tasks/00-content-fill/fix-report.md.
 *
 * Authorization: admin of the academy only. A coach account must have an
 * active coach membership in the same academy; otherwise NOT_FOUND.
 *
 * All writes run in a SERIALIZABLE transaction and write an audit event.
 * Server-only. Never import from client code.
 */

import type { DbClient, TxClient } from "@/lib/db";
import { getDb } from "@/lib/db";
import { Err } from "@/lib/errors";
import { writeAudit } from "@/lib/audit/writer";
import type { Principal } from "@/lib/auth/principal";
import { requireRole } from "@/lib/auth/principal";
import { loadClassInAcademy, newId } from "./helpers";

export interface CoachSummary {
  userId: string;
  fullName: string | null;
  email: string;
}

/** Active coach memberships of the academy, by name. */
export async function listAcademyCoaches(
  principal: Principal,
  academyId: string,
  db: DbClient = getDb(),
): Promise<CoachSummary[]> {
  requireRole(principal, "admin", academyId);
  const result = await db.query<{ user_id: string; full_name: string | null; email: string }>(
    `SELECT u.id AS user_id, u.full_name, u.email
       FROM academy_memberships m
       JOIN users u ON u.id = m.user_id
      WHERE m.academy_id = $1 AND m.role = 'coach' AND m.status = 'active'
        AND u.status = 'active'
      ORDER BY u.full_name NULLS LAST, u.email;`,
    [academyId],
  );
  return result.rows.map((r) => ({ userId: r.user_id, fullName: r.full_name, email: r.email }));
}

/** Coaches currently assigned to a class (active rows for its students). */
export async function listClassCoaches(
  principal: Principal,
  academyId: string,
  classId: string,
  db: DbClient = getDb(),
): Promise<CoachSummary[]> {
  requireRole(principal, "admin", academyId);
  await loadClassInAcademy(db, classId, academyId);
  const result = await db.query<{ user_id: string; full_name: string | null; email: string }>(
    `SELECT DISTINCT u.id AS user_id, u.full_name, u.email
       FROM coach_student_assignments csa
       JOIN students s ON s.id = csa.student_id
       JOIN users u ON u.id = csa.coach_user_id
      WHERE csa.class_id = $1 AND csa.is_active = true AND s.academy_id = $2
      ORDER BY u.full_name NULLS LAST, u.email;`,
    [classId, academyId],
  );
  return result.rows.map((r) => ({ userId: r.user_id, fullName: r.full_name, email: r.email }));
}

/** Throws NOT_FOUND unless the user is an active coach of this academy. */
async function requireCoachInAcademy(db: DbClient | TxClient, coachUserId: string, academyId: string): Promise<void> {
  const result = await db.query<{ c: number }>(
    `SELECT COUNT(*)::int AS c
       FROM academy_memberships m
       JOIN users u ON u.id = m.user_id
      WHERE m.user_id = $1 AND m.academy_id = $2 AND m.role = 'coach'
        AND m.status = 'active' AND u.status = 'active';`,
    [coachUserId, academyId],
  );
  if ((result.rows[0] as { c: number } | undefined)?.c === 0) {
    throw Err.notFound("Pelatih tidak ditemukan di akademi ini.");
  }
}

/** Active students of a class (current enrolment, not archived). */
async function activeStudentIdsOfClass(db: DbClient | TxClient, classId: string, academyId: string): Promise<string[]> {
  const result = await db.query<{ student_id: string }>(
    `SELECT se.student_id
       FROM student_enrollments se
       JOIN students s ON s.id = se.student_id
      WHERE se.class_id = $1 AND se.effective_to IS NULL
        AND s.academy_id = $2 AND s.archived_at IS NULL;`,
    [classId, academyId],
  );
  return result.rows.map((r) => r.student_id);
}

/** Coach user ids currently assigned to a class (any active row). */
async function coachIdsOfClass(db: DbClient | TxClient, classId: string): Promise<string[]> {
  const result = await db.query<{ coach_user_id: string }>(
    `SELECT DISTINCT coach_user_id FROM coach_student_assignments
      WHERE class_id = $1 AND is_active = true;`,
    [classId],
  );
  return result.rows.map((r) => r.coach_user_id);
}

/** Create or reactivate one (coach, student) row scoped to the class. */
async function upsertAssignment(tx: TxClient, coachUserId: string, studentId: string, classId: string): Promise<void> {
  await tx.query(
    `INSERT INTO coach_student_assignments (id, coach_user_id, student_id, class_id, is_active)
     VALUES ($1, $2, $3, $4, true)
     ON CONFLICT (coach_user_id, student_id)
     DO UPDATE SET class_id = EXCLUDED.class_id, is_active = true, updated_at = now();`,
    [newId(), coachUserId, studentId, classId],
  );
}

// === Admin actions =========================================================

export async function assignCoachToClass(
  principal: Principal,
  academyId: string,
  classId: string,
  coachUserId: string,
  db: DbClient = getDb(),
): Promise<{ assignedStudentCount: number }> {
  requireRole(principal, "admin", academyId);
  await loadClassInAcademy(db, classId, academyId);
  await requireCoachInAcademy(db, coachUserId, academyId);

  return db.withTxSerializable(async (tx) => {
    const studentIds = await activeStudentIdsOfClass(tx, classId, academyId);
    for (const studentId of studentIds) {
      await upsertAssignment(tx, coachUserId, studentId, classId);
    }
    await writeAudit({
      tx,
      academyId,
      actorUserId: principal.userId,
      action: "coach_assignment.assign",
      targetType: "classes",
      targetId: classId,
      after: { coachUserId, assignedStudentCount: studentIds.length },
    });
    return { assignedStudentCount: studentIds.length };
  });
}

export async function removeCoachFromClass(
  principal: Principal,
  academyId: string,
  classId: string,
  coachUserId: string,
  db: DbClient = getDb(),
): Promise<{ deactivatedCount: number }> {
  requireRole(principal, "admin", academyId);
  await loadClassInAcademy(db, classId, academyId);
  await requireCoachInAcademy(db, coachUserId, academyId);

  return db.withTxSerializable(async (tx) => {
    const updated = await tx.query<{ id: string }>(
      `UPDATE coach_student_assignments csa
          SET is_active = false, updated_at = now()
         FROM students s
        WHERE s.id = csa.student_id AND s.academy_id = $1
          AND csa.coach_user_id = $2 AND csa.class_id = $3 AND csa.is_active = true
       RETURNING csa.id;`,
      [academyId, coachUserId, classId],
    );
    if (updated.rows.length === 0) {
      throw Err.notFound("Pelatih tidak terdaftar di kelas ini.");
    }
    await writeAudit({
      tx,
      academyId,
      actorUserId: principal.userId,
      action: "coach_assignment.remove",
      targetType: "classes",
      targetId: classId,
      before: { coachUserId },
      after: { deactivatedCount: updated.rows.length },
    });
    return { deactivatedCount: updated.rows.length };
  });
}

// === Enrolment hooks (called inside the enrolment transaction) ============

/**
 * A student joins a class: every coach currently assigned to the class gets
 * an active row for the student. Caller owns the transaction and the audit.
 */
export async function addClassCoachesForStudent(tx: TxClient, studentId: string, classId: string): Promise<number> {
  const coaches = await coachIdsOfClass(tx, classId);
  for (const coachUserId of coaches) {
    await upsertAssignment(tx, coachUserId, studentId, classId);
  }
  return coaches.length;
}

/**
 * A student leaves a class (end or transfer): the rows that tied the student
 * to that class are deactivated. Caller owns the transaction.
 */
export async function deactivateClassCoachesForStudent(tx: TxClient, studentId: string, classId: string): Promise<number> {
  const result = await tx.query<{ id: string }>(
    `UPDATE coach_student_assignments
        SET is_active = false, updated_at = now()
      WHERE student_id = $1 AND class_id = $2 AND is_active = true
      RETURNING id;`,
    [studentId, classId],
  );
  return result.rows.length;
}
