/**
 * QA preflight. Confirms the dev server is up and that the three QA logins
 * in `.env` (QA_ADMIN_*, QA_COACH_*, QA_PARENT_*) actually work, before a QA
 * pass starts. Prints statuses only, never passwords or tokens.
 *
 * Usage:  bun run --bun scripts/qa-preflight.ts            (server on :3001)
 *         bun run --bun scripts/qa-preflight.ts http://localhost:3000
 *
 * Exit code 0 = every check passed. Non-zero = fix what the output names
 * (usually: run `bun run dev`, or `bun run --bun scripts/provision-qa-accounts.ts`).
 */

const base = (process.argv[2] ?? "http://localhost:3001").replace(/\/$/, "");
const ROLES = ["ADMIN", "COACH", "PARENT"] as const;
let failed = false;

function report(ok: boolean, label: string, detail = "") {
  if (!ok) failed = true;
  console.info(`${ok ? "OK  " : "FAIL"} ${label}${detail ? ` (${detail})` : ""}`);
}

function cookieHeader(res: Response): string {
  return res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
}

try {
  const home = await fetch(`${base}/domain`, { redirect: "manual" });
  report(home.status === 200, "dev server responds", `GET /domain -> ${home.status}`);
} catch {
  report(false, "dev server responds", `nothing listening at ${base}; run \`bun run dev\``);
  process.exit(1);
}

for (const role of ROLES) {
  const email = process.env[`QA_${role}_EMAIL`];
  const password = process.env[`QA_${role}_PASSWORD`];
  if (!email || !password) {
    report(false, `${role} credentials in .env`, `QA_${role}_EMAIL / QA_${role}_PASSWORD missing`);
    continue;
  }
  const login = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (login.status !== 200) {
    report(false, `${role} login`, `POST /api/auth/login -> ${login.status}`);
    continue;
  }
  const cookies = cookieHeader(login);
  const session = await fetch(`${base}/api/auth/session`, { headers: { cookie: cookies } });
  const body = (await session.json().catch(() => null)) as { principal?: Record<string, unknown> } | null;
  const text = JSON.stringify(body?.principal ?? {});
  const hasRole = text.includes(`"${role.toLowerCase()}"`);
  const mustChange = /"mustChangePassword":true|"must_change_password":true/.test(text);
  report(session.status === 200 && hasRole && !mustChange, `${role} login`, `${email}, session ${session.status}, role ${hasRole ? "present" : "MISSING"}${mustChange ? ", must change password" : ""}`);
  const academyId = /"academyId":"([0-9a-f-]{36})"/.exec(text)?.[1];
  if (role === "ADMIN" && academyId) console.info(`     academyId=${academyId}`);
  await fetch(`${base}/api/auth/logout`, { method: "POST", headers: { cookie: cookies } }).catch(() => undefined);
}

console.info(failed ? "QA_PREFLIGHT_FAILED" : "QA_PREFLIGHT_OK");
process.exit(failed ? 1 : 0);

export {};
