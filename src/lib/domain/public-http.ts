/**
 * HTTP helpers shared by the public (unauthenticated) API routes.
 *
 * Server-only: uses the AppError classes. Pure rules live in
 * `public-validation.ts`.
 */
import { NextResponse } from "next/server";
import { toSafeResponse } from "@/lib/errors";
import { PUBLIC_BODY_MAX_BYTES } from "./public-validation";

export function isJsonContentType(header: string | null): boolean {
  const mediaType = (header ?? "").split(";")[0] ?? "";
  return mediaType.trim().toLowerCase() === "application/json";
}

/**
 * Reads the request body as text, stopping as soon as it exceeds `maxBytes`.
 * Returns null when the body is too large. The Content-Length header is
 * checked first so most oversized requests are refused before any read.
 */
export async function readBodyText(
  request: Request,
  maxBytes: number = PUBLIC_BODY_MAX_BYTES,
): Promise<string | null> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declared) && declared > maxBytes) return null;
  if (!request.body) return "";

  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let total = 0;
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
  return text + decoder.decode();
}

/** Error response in the shared shape, with Indonesian messages for generic failures. */
export function publicErrorResponse(err: unknown): NextResponse {
  const safe = toSafeResponse(err);
  const { code, detail } = safe.body.error;
  let message = safe.body.error.message;

  if (code === "UPSTREAM_ERROR") {
    message = "Pendaftaran belum dapat diproses. Coba lagi beberapa saat.";
  } else if (code === "INTERNAL") {
    message = "Terjadi kesalahan. Coba lagi beberapa saat.";
  } else if (code === "CONFLICT" && detail === "retryable") {
    message = "Pendaftaran sedang diproses. Coba lagi sebentar.";
  } else if (code === "CONFLICT" && detail !== "idempotency_key_reuse") {
    message = "Pendaftaran tidak dapat diproses. Muat ulang halaman dan coba lagi.";
  }

  const response = NextResponse.json(
    { error: { code, message, ...(detail && detail !== "retryable" ? { detail } : {}) } },
    { status: safe.status },
  );
  if (code === "CONFLICT" && detail === "retryable") {
    response.headers.set("Retry-After", "1");
  }
  return response;
}

export function publicJsonError(
  status: number,
  code: string,
  message: string,
  detail?: string,
): NextResponse {
  return NextResponse.json(
    { error: { code, message, ...(detail ? { detail } : {}) } },
    { status },
  );
}
