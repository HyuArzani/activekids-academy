/**
 * Shared id validation for database ids (route params, query params, bodies).
 *
 * Use `idSchema` instead of the Zod 4 uuid string validator. That validator
 * enforces the RFC 4122 version and variant bits, so ids that PostgreSQL
 * accepts but that are not RFC v4 (for example the seeded
 * `00000000-0000-0000-0000-000000000010`) were rejected. `z.guid()` accepts
 * any 8-4-4-4-12 hexadecimal string.
 *
 * No PostgreSQL extension is involved: the ids are plain `uuid` columns.
 */
import { z } from "zod";

/** Any 8-4-4-4-12 hexadecimal id. Rejects everything else. */
export const idSchema = z.guid();

/** Plain boolean check for code that does not use Zod. */
export function isIdShape(value: string): boolean {
  return idSchema.safeParse(value).success;
}
