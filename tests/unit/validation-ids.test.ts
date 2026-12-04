/**
 * Unit tests for the shared database id schema (src/lib/validation/ids.ts).
 *
 * Seeded ids such as 00000000-0000-0000-0000-000000000010 are valid
 * PostgreSQL uuids but not RFC 4122 v4. The schema must accept them.
 */
import { describe, expect, test } from "bun:test";
import { idSchema, isIdShape } from "@/lib/validation/ids";

describe("idSchema", () => {
  test.each([
    ["seed-style class id", "00000000-0000-0000-0000-000000000010"],
    ["seed-style package plan id", "00000000-0000-0000-0000-000000000021"],
    ["seed-style academy id", "00000000-0000-0000-0000-000000000001"],
    ["RFC v4 id", "9b24ff78-43b7-409c-a605-abdd4dfd00e3"],
    ["upper-case hex", "9B24FF78-43B7-409C-A605-ABDD4DFD00E3"],
  ])("accepts %s", (_label, value) => {
    expect(idSchema.safeParse(value).success).toBe(true);
    expect(isIdShape(value)).toBe(true);
  });

  test.each([
    ["empty string", ""],
    ["plain word", "not-a-uuid"],
    ["non-hex character", "00000000-0000-0000-0000-00000000001g"],
    ["missing hyphen", "00000000000000000000000000000010"],
    ["too short", "00000000-0000-0000-0000-00000000010"],
    ["too long", "00000000-0000-0000-0000-0000000000100"],
    ["surrounding braces", "{00000000-0000-0000-0000-000000000010}"],
    ["surrounding whitespace", " 00000000-0000-0000-0000-000000000010 "],
    ["SQL fragment", "00000000-0000-0000-0000-000000000010' OR '1'='1"],
  ])("rejects %s", (_label, value) => {
    expect(idSchema.safeParse(value).success).toBe(false);
    expect(isIdShape(value)).toBe(false);
  });

  test("rejects non-strings", () => {
    expect(idSchema.safeParse(10).success).toBe(false);
    expect(idSchema.safeParse(null).success).toBe(false);
  });
});
