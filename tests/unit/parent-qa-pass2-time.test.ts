/**
 * QA Pass 2 (parent pages): PAR-QA-01 (FILL-08).
 * The parent API used to send Asia/Jakarta wall-clock time with a literal
 * "Z" ("…T15:00:00Z" for a class at 15:00 WIB), and the parent UI showed it
 * 7 hours late. The fix was made in the API: it now sends the real UTC
 * instant ("…T08:00:00Z" for 15:00 WIB). The observer changed this test's
 * input from the old wall-clock value to the real instant; the expectation
 * (what the parent sees) is unchanged. The API side is covered by
 * tests/integration/api/parent-fix-round1.test.ts.
 */
import { test, expect } from "bun:test";
import { formatDateTime } from "@/lib/parent-ui/format";

test("PAR-QA-01: a 15:00 Jakarta class shows 15.00 to the parent, not 22.00", () => {
  const { time } = formatDateTime("2027-06-16T08:00:00Z");
  expect(time).toBe("15.00");
});
