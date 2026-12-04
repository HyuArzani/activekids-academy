/**
 * QA account provisioning. LOCAL / DEV DATABASES ONLY.
 *
 * Creates (or resets) three fixed test logins and one linked test student,
 * then writes their credentials to the QA_ lines of `.env` so the QA agent
 * can sign in. Passwords are random and are never printed.
 *
 *   qa+admin@example.com   role admin
 *   qa+coach@example.com   role coach, assigned to the QA student
 *   qa+parent@example.com  role parent, primary guardian of the QA student
 *
 * Usage:  bun run --bun scripts/provision-qa-accounts.ts
 *
 * Safe to re-run: it only ever touches the three emails above and the
 * student named "QA-Siswa Uji". Re-running rotates the passwords.
 * Refuses to run when NODE_ENV=production.
 */

import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { loadEnv } from "@/lib/env";
import { getDb } from "@/lib/db";
import { hashPassword, paramsToJson, verifyPassword } from "@/lib/auth/password";

const ACADEMY_SLUG = "default";
const STUDENT_NAME = "QA-Siswa Uji";
const ACCOUNTS = [
  { key: "ADMIN", role: "admin", email: "qa+admin@example.com", name: "QA-Admin" },
  { key: "COACH", role: "coach", email: "qa+coach@example.com", name: "QA-Coach" },
  { key: "PARENT", role: "parent", email: "qa+parent@example.com", name: "QA-Orang Tua" },
] as const;

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

async function main() {
  const env = loadEnv();
  if (env.NODE_ENV === "production") fail("Refusing to create QA accounts when NODE_ENV=production.");
  if (!/^postgres(?:ql)?:\/\//i.test(env.DATABASE_URL)) fail("DATABASE_URL must point at PostgreSQL.");
  if (env.TEST_DATABASE_URL.trim()) fail("Unset TEST_DATABASE_URL first; it takes precedence over DATABASE_URL.");

  const db = getDb();
  const creds: Record<string, { email: string; password: string }> = {};
  try {
    const academy = await db.query<{ id: string }>(
      "SELECT id FROM academies WHERE slug = $1 AND is_active = true LIMIT 1;",
      [ACADEMY_SLUG],
    );
    const academyId = academy.rows[0]?.id;
    if (!academyId) fail("No seeded academy found. Run `bun run db:seed` first.");

    const prepared: (typeof ACCOUNTS[number] & { password: string; hash: string })[] = [];
    for (const account of ACCOUNTS) {
      const password = randomBytes(15).toString("base64url");
      const hash = await hashPassword(password);
      if (!(await verifyPassword(password, hash))) fail("Password hash self-check failed.");
      prepared.push({ ...account, password, hash });
    }

    await db.withTxSerializable(async (tx) => {
      const userIds: Record<string, string> = {};
      for (const a of prepared) {
        const existing = await tx.query<{ id: string }>(
          "SELECT id FROM users WHERE lower(email) = $1 FOR UPDATE;",
          [a.email],
        );
        let userId = existing.rows[0]?.id;
        if (!userId) {
          userId = randomUUID();
          await tx.query(
            "INSERT INTO users (id, email, full_name, status, must_change_password) VALUES ($1, $2, $3, 'active', false);",
            [userId, a.email, a.name],
          );
        } else {
          await tx.query(
            `UPDATE users SET status = 'active', must_change_password = false,
                    failed_login_count = 0, locked_until = NULL, updated_at = now()
              WHERE id = $1;`,
            [userId],
          );
        }
        await tx.query(
          `INSERT INTO user_credentials (user_id, argon2id_hash, argon2_params)
           VALUES ($1, $2, $3)
           ON CONFLICT (user_id) DO UPDATE SET
             argon2id_hash = EXCLUDED.argon2id_hash,
             argon2_params = EXCLUDED.argon2_params,
             updated_at = now();`,
          [userId, a.hash, JSON.stringify(paramsToJson())],
        );
        await tx.query(
          `INSERT INTO academy_memberships (id, user_id, academy_id, role, status)
           VALUES ($1, $2, $3, $4, 'active')
           ON CONFLICT (user_id, academy_id, role) DO UPDATE SET status = 'active', updated_at = now();`,
          [randomUUID(), userId, academyId, a.role],
        );
        userIds[a.key] = userId;
      }

      // One test student so the parent and coach portals have something to show.
      const student = await tx.query<{ id: string }>(
        "SELECT id FROM students WHERE academy_id = $1 AND full_name = $2 LIMIT 1;",
        [academyId, STUDENT_NAME],
      );
      let studentId = student.rows[0]?.id;
      if (!studentId) {
        studentId = randomUUID();
        await tx.query(
          "INSERT INTO students (id, academy_id, full_name, date_of_birth, gender) VALUES ($1, $2, $3, '2016-01-15', 'unspecified');",
          [studentId, academyId, STUDENT_NAME],
        );
      }

      const cls = await tx.query<{ id: string }>(
        "SELECT id FROM classes WHERE academy_id = $1 AND is_active = true ORDER BY created_at LIMIT 1;",
        [academyId],
      );
      const classId = cls.rows[0]?.id ?? null;
      if (classId) {
        const enrolled = await tx.query(
          "SELECT 1 FROM student_enrollments WHERE student_id = $1 AND effective_to IS NULL LIMIT 1;",
          [studentId],
        );
        if (enrolled.rows.length === 0) {
          await tx.query(
            "INSERT INTO student_enrollments (id, student_id, class_id, effective_from) VALUES ($1, $2, $3, CURRENT_DATE);",
            [randomUUID(), studentId, classId],
          );
        }
      }

      const hasPrimary = await tx.query(
        "SELECT 1 FROM guardian_student_links WHERE student_id = $1 AND is_primary = true LIMIT 1;",
        [studentId],
      );
      await tx.query(
        `INSERT INTO guardian_student_links (id, guardian_user_id, student_id, is_primary, relationship, contact_phone)
         VALUES ($1, $2, $3, $4, 'guardian', '628000000001')
         ON CONFLICT (guardian_user_id, student_id) DO NOTHING;`,
        [randomUUID(), userIds.PARENT, studentId, hasPrimary.rows.length === 0],
      );
      await tx.query(
        `INSERT INTO coach_student_assignments (id, coach_user_id, student_id, class_id, is_active)
         VALUES ($1, $2, $3, $4, true)
         ON CONFLICT (coach_user_id, student_id) DO UPDATE SET is_active = true, updated_at = now();`,
        [randomUUID(), userIds.COACH, studentId, classId],
      );
    });

    for (const a of prepared) creds[a.key] = { email: a.email, password: a.password };
  } finally {
    await db.close();
  }

  // Rewrite the QA_ block of .env; every other line is kept as is.
  const envPath = join(process.cwd(), ".env");
  const kept = readFileSync(envPath, "utf8")
    .split(/\r?\n/)
    .filter((line) => !/^\s*QA_[A-Z_]+=/.test(line) && !line.startsWith("# QA test accounts"));
  while (kept.length && kept.at(-1)?.trim() === "") kept.pop();
  const block = ["", "# QA test accounts (written by scripts/provision-qa-accounts.ts; local/dev only)"];
  for (const key of ["ADMIN", "COACH", "PARENT"]) {
    const account = creds[key];
    if (!account) fail(`Missing credentials for ${key}.`);
    block.push(`QA_${key}_EMAIL=${account.email}`, `QA_${key}_PASSWORD=${account.password}`);
  }
  writeFileSync(envPath, [...kept, ...block, ""].join("\n"), "utf8");

  console.info("QA_PROVISION_OK: admin, coach, parent accounts ready; QA_ lines written to .env.");
  console.info(`Test student: ${STUDENT_NAME} (linked to the QA parent and QA coach).`);
}

main().catch((err) => {
  console.error("QA provisioning failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
