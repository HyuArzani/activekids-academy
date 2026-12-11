/**
 * Parent pages, fix round 1: pure rules and copy mapping.
 * Covers the time display (item 1), label fallbacks (item 12), the single
 * error mapping (item 10, 11), the schedule row rules (item 16), the list
 * check used by the empty states (item 9), and the session-date line (item 14).
 */
import { test, expect, describe } from "bun:test";
import {
  attendanceLabel,
  entitlementStatusLabel,
  formatDateTime,
  formatSessionWhen,
  isPastSession,
  moveTypeLabel,
  packageStatusLabel,
  UNKNOWN_LABEL,
} from "@/lib/parent-ui/format";
import {
  parentErrorFromResponse,
  parentErrorMessage,
  PARENT_NEUTRAL_ERROR,
  PARENT_NETWORK_ERROR,
  PARENT_SESSION_EXPIRED,
} from "@/lib/parent-ui/messages";
import { canMakeup, canSkipOrMove, noActionReason } from "@/lib/parent-ui/schedule-actions";
import { isEmptyListResponse } from "@/components/parent/FetchStateView";
import { HISTORY_LOCK_DAYS } from "@/lib/domain/attendance-policy";

describe("times shown to parents (item 1)", () => {
  test("a true UTC instant is shown in Jakarta time: 08:00Z is 15.00 WIB", () => {
    expect(formatDateTime("2027-06-16T08:00:00Z")).toEqual({ date: "16 Jun 2027", time: "15.00" });
  });

  test("session wording: weekday, date and time with WIB", () => {
    expect(formatSessionWhen("2027-06-16T08:00:00Z")).toBe("Rabu, 16 Juni 2027 pukul 15.00 WIB");
  });

  test("formatSessionWhen returns null for a missing or invalid value", () => {
    expect(formatSessionWhen(null)).toBeNull();
    expect(formatSessionWhen("not a date")).toBeNull();
  });

  test("isPastSession compares the real instant", () => {
    expect(isPastSession("2000-01-01T08:00:00Z")).toBe(true);
    expect(isPastSession("2999-01-01T08:00:00Z")).toBe(false);
    expect(isPastSession(null)).toBe(false);
  });
});

describe("label helpers never show a raw value (item 12)", () => {
  test("unknown values show the neutral label", () => {
    expect(attendanceLabel("bogus").label).toBe(UNKNOWN_LABEL);
    expect(entitlementStatusLabel("bogus")).toBe(UNKNOWN_LABEL);
    expect(moveTypeLabel("bogus").label).toBe(UNKNOWN_LABEL);
    expect(packageStatusLabel("bogus")).toBe(UNKNOWN_LABEL);
  });

  test("known values map to Indonesian labels", () => {
    expect(attendanceLabel("present").label).toBe("Hadir");
    expect(attendanceLabel("absent").label).toBe("Tidak Hadir");
    expect(entitlementStatusLabel("awaiting_makeup")).toBe("Menunggu Makeup");
    expect(packageStatusLabel("active")).toBe("Aktif");
  });

  test("late attendance is not shown in the destructive colour", () => {
    expect(attendanceLabel("late")).toEqual({ label: "Terlambat", variant: "secondary" });
  });
});

describe("one mapping from API failures to parent copy (items 10, 11)", () => {
  test("network failure, session expired, not found, too many requests, server error", () => {
    expect(parentErrorMessage({ status: null })).toBe(PARENT_NETWORK_ERROR);
    expect(parentErrorMessage({ status: 401 })).toBe(PARENT_SESSION_EXPIRED);
    expect(parentErrorMessage({ status: 404 })).toContain("tidak ditemukan");
    expect(parentErrorMessage({ status: 429 })).toContain("Terlalu banyak");
    expect(parentErrorMessage({ status: 500 })).toContain("Server sedang bermasalah");
    expect(parentErrorMessage({ status: 503 })).toContain("Server sedang bermasalah");
  });

  test("a history lock says so, and the number of days comes from the policy", () => {
    const text = parentErrorMessage({ status: 403, detail: "history_locked" });
    expect(text).toContain("terkunci");
    expect(text).toContain(`${HISTORY_LOCK_DAYS} hari`);
    expect(HISTORY_LOCK_DAYS).toBe(7);
  });

  test("a 403 without a known detail is the generic access message, not a lock", () => {
    expect(parentErrorMessage({ status: 403 })).toBe("Aksi ini belum bisa dilakukan. Muat ulang jadwal, lalu coba lagi.");
  });

  test("every action detail code has its own Indonesian copy", () => {
    const codes = [
      "skip_allowance_exceeded", "past_occurrence", "class_mismatch", "destination_full",
      "occurrence_not_planned", "obsolete_version", "invalid_status", "stale_assignment",
      "idempotency_key_reuse", "move_limit_exceeded", "no_assignment", "retryable",
    ];
    for (const detail of codes) {
      const text = parentErrorMessage({ status: 409, detail });
      expect(text).not.toBe(PARENT_NEUTRAL_ERROR);
      expect(text).not.toContain("HTTP");
    }
  });

  test("an unknown detail or a conflict without detail gets the neutral message", () => {
    expect(parentErrorMessage({ status: 409, detail: "something_new" })).toBe("Terjadi kesalahan. Silakan coba lagi.");
    expect(parentErrorMessage({ status: 409 })).toBe(PARENT_NEUTRAL_ERROR);
  });

  test("parentErrorFromResponse reads the detail and never returns the server message", async () => {
    const res = new Response(
      JSON.stringify({ error: { code: "FORBIDDEN", message: "Scheduling history is locked seven days after the occurrence.", detail: "history_locked" } }),
      { status: 403, headers: { "content-type": "application/json" } },
    );
    const text = await parentErrorFromResponse(res);
    expect(text).toContain("terkunci");
    expect(text).not.toContain("Scheduling");
  });

  test("a non-JSON failure body gives the status-based copy, never the body or HTTP status text", async () => {
    const res = new Response("Internal Server Error", { status: 500 });
    const text = await parentErrorFromResponse(res);
    expect(text).toContain("Server sedang bermasalah");
    expect(text).not.toContain("Internal");
    expect(text).not.toContain("HTTP");
  });

  test("a conflict whose body has an English message and no detail shows neutral copy", async () => {
    const res = new Response(JSON.stringify({ error: { code: "CONFLICT", message: "Cannot move to a past or already-started occurrence." } }), { status: 409 });
    const text = await parentErrorFromResponse(res);
    expect(text).toBe(PARENT_NEUTRAL_ERROR);
  });
});

describe("empty state check (item 9)", () => {
  test("an object whose list fields are all empty is empty", () => {
    expect(isEmptyListResponse({ attendance: [] })).toBe(true);
    expect(isEmptyListResponse({ schedule: [] })).toBe(true);
    expect(isEmptyListResponse([])).toBe(true);
    expect(isEmptyListResponse(null)).toBe(true);
  });

  test("a non-empty list is not empty, and an object with no list is not empty", () => {
    expect(isEmptyListResponse({ attendance: [{ id: "a" }] })).toBe(false);
    expect(isEmptyListResponse([{ id: "a" }])).toBe(false);
    expect(isEmptyListResponse({ note: "x" })).toBe(false);
  });
});

describe("schedule row actions and the reason when there is none (item 16)", () => {
  test("an active future row with an assignment can skip or move, and shows no reason", () => {
    const row = { status: "active", occurrenceId: "occ", past: false };
    expect(canSkipOrMove(row)).toBe(true);
    expect(noActionReason(row)).toBeNull();
  });

  test("a started or finished active row says the session can no longer change", () => {
    const row = { status: "active", occurrenceId: "occ", past: true };
    expect(canSkipOrMove(row)).toBe(false);
    expect(noActionReason(row)).toBe("Sesi sudah dimulai atau selesai, jadwal tidak bisa diubah.");
  });

  test("an active row without an assignment says it is not scheduled yet", () => {
    const row = { status: "active", occurrenceId: null, past: false };
    expect(noActionReason(row)).toBe("Sesi ini belum dijadwalkan. Muat ulang jadwal nanti.");
  });

  test("a skipped or awaiting-makeup row offers makeup, so it has no reason line", () => {
    expect(canMakeup({ status: "skipped", occurrenceId: null, past: true })).toBe(true);
    expect(noActionReason({ status: "awaiting_makeup", occurrenceId: null, past: false })).toBeNull();
  });

  test("a completed or cancelled row says it cannot be changed from the app", () => {
    expect(noActionReason({ status: "completed", occurrenceId: "occ", past: true })).toBe("Jadwal sesi ini tidak bisa diubah dari aplikasi.");
  });
});

describe("timestamps are formatted in Jakarta (item 18)", () => {
  test("a purchase time just after midnight UTC shows the Jakarta day", () => {
    // 2026-12-10T18:00Z is 2026-12-11 01:00 WIB.
    expect(formatDateTime("2026-12-10T18:00:00Z").date).toBe("11 Des 2026");
  });
});
