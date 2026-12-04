/**
 * POST /api/public/register
 *
 * Public, unauthenticated parent registration submission. Creates a
 * 'pending' application only — does NOT create student/guardian/package/
 * entitlement/payment/account.
 *
 * Rate limited by IP (reuses the existing login_attempts infrastructure).
 *
 * Idempotency: optional idempotencyKey. Same key + same body → return
 * original. Same key + different body → 409.
 *
 * The `source` is server-controlled ('website') — never trusted from the
 * client. Future Google Forms integration uses a separate authenticated
 * server-side endpoint.
 *
 * The client cannot set: status, academyId (validated to exist), reviewedBy,
 * studentId, or other privileged fields.
 *
 * Errors: 415 when the content type is not application/json, 413 when the
 * body is over 32 KB, 422 for validation (Indonesian messages), 404 when the
 * academy does not exist. All error codes come from the shared error set.
 */
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { submitRegistration } from "@/lib/domain/registration";
import { getDb } from "@/lib/db";
import { getClientIp } from "@/lib/auth/client-ip";
import {
  indonesianIssueDetail,
  isUuidShape,
  normalizeIndonesianPhone,
  PHONE_RULE_MESSAGE,
  PUBLIC_BODY_MAX_BYTES,
} from "@/lib/domain/public-validation";
import {
  isJsonContentType,
  publicErrorResponse,
  publicJsonError,
  readBodyText,
} from "@/lib/domain/public-http";

const registerSchema = z.object({
  academyId: z.string().refine(isUuidShape, { error: "ID akademi tidak valid." }),
  parentFullName: z.string().trim().min(1).max(200),
  parentPhone: z.string().max(50).refine((v) => normalizeIndonesianPhone(v) !== null, {
    error: PHONE_RULE_MESSAGE,
  }),
  parentEmail: z.email().max(200).optional(),
  preferredContact: z.enum(["phone", "email", "whatsapp"]).optional(),
  childFullName: z.string().trim().min(1).max(200),
  childDateOfBirth: z.iso.date().optional(),
  classPreference: z.string().max(200).nullable().optional(),
  preferredDay: z.string().max(50).nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
  idempotencyKey: z.string().min(1).max(100).optional(),
}).strict(); // reject unknown fields — no source, status, studentId, etc.

/**
 * IP extraction uses the shared `getClientIp()` helper
 * (src/lib/auth/client-ip.ts), which is deployment-aware:
 *   - On Netlify: only `x-nf-client-connection-ip` is trusted.
 *     `X-Real-IP` is ignored (Netlify provides no overwrite guarantee).
 *   - Off Netlify (Caddy self-hosted): `x-nf-client-connection-ip` is
 *     checked first, then `X-Real-IP` (Caddy overwrites it).
 *   - `X-Forwarded-For` is NEVER trusted on any deployment.
 *
 * When no trusted IP is available, the domain layer applies a small,
 * independent GLOBAL fallback cap (not a shared per-IP "unknown" bucket
 * — that would be a DoS vector against real per-IP users). See
 * registration.ts and rateLimit.ts (REGISTRATION_NO_TRUSTED_IP_BUCKET).
 * Other protections remain: idempotency keys, input validation,
 * request-size limits, database UNIQUE constraints.
 */

export async function POST(request: NextRequest): Promise<NextResponse> {
  const ip = getClientIp(request);

  if (!isJsonContentType(request.headers.get("content-type"))) {
    return publicJsonError(415, "VALIDATION_FAILED", "Permintaan harus berformat JSON.");
  }

  const text = await readBodyText(request, PUBLIC_BODY_MAX_BYTES);
  if (text === null) {
    return publicJsonError(413, "VALIDATION_FAILED", "Data pendaftaran terlalu besar.");
  }

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return publicJsonError(422, "VALIDATION_FAILED", "Data yang dikirim tidak dapat dibaca.");
  }

  const result = registerSchema.safeParse(body);
  if (!result.success) {
    return publicJsonError(
      422,
      "VALIDATION_FAILED",
      "Data pendaftaran belum lengkap atau tidak valid.",
      indonesianIssueDetail(result.error.issues),
    );
  }

  try {
    // The Zod schema allows nullable optionals (classPreference, preferredDay,
    // notes); the domain's SubmitRegistrationInput treats them as optional
    // strings. Null is treated as absent — the domain stores null as NULL.
    const input = {
      academyId: result.data.academyId,
      parentFullName: result.data.parentFullName,
      parentPhone: normalizeIndonesianPhone(result.data.parentPhone) ?? result.data.parentPhone,
      parentEmail: result.data.parentEmail,
      preferredContact: result.data.preferredContact,
      childFullName: result.data.childFullName,
      childDateOfBirth: result.data.childDateOfBirth,
      classPreference: result.data.classPreference ?? undefined,
      preferredDay: result.data.preferredDay ?? undefined,
      notes: result.data.notes ?? undefined,
      idempotencyKey: result.data.idempotencyKey,
    };
    const res = await submitRegistration(input, ip, getDb());
    return NextResponse.json(
      { applicationId: res.applicationId, replayed: res.replayed },
      { status: res.replayed ? 200 : 201 },
    );
  } catch (err) {
    return publicErrorResponse(err);
  }
}
