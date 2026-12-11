/**
 * Parent pages, fix round 2: the schedule row rules and the parent copy.
 * Pure functions, no database.
 */

import { test, expect, describe } from "bun:test";
import {
  canSkip,
  canSkipOrMove,
  skipUnavailableReason,
  SKIP_ALLOWANCE_USED_TEXT,
} from "@/lib/parent-ui/schedule-actions";
import { parentErrorMessage, PARENT_NETWORK_ERROR } from "@/lib/parent-ui/messages";

const future = { status: "active", occurrenceId: "occ-1", past: false };

describe("skip availability on a schedule row (item 3)", () => {
  test("skip and move are both offered when the allowance is unused", () => {
    expect(canSkipOrMove({ ...future, skipAvailable: true })).toBe(true);
    expect(canSkip({ ...future, skipAvailable: true })).toBe(true);
    expect(skipUnavailableReason({ ...future, skipAvailable: true })).toBeNull();
  });

  test("an absent skipAvailable is treated as available", () => {
    expect(canSkip(future)).toBe(true);
    expect(skipUnavailableReason(future)).toBeNull();
  });

  test("used allowance hides skip, keeps move, and shows the reason line", () => {
    const row = { ...future, skipAvailable: false };
    expect(canSkip(row)).toBe(false);
    expect(canSkipOrMove(row)).toBe(true);
    expect(skipUnavailableReason(row)).toBe("Lewati sesi untuk paket ini sudah terpakai.");
    expect(SKIP_ALLOWANCE_USED_TEXT).toBe("Lewati sesi untuk paket ini sudah terpakai.");
  });

  test("the reason line appears only for a movable row", () => {
    expect(skipUnavailableReason({ ...future, past: true, skipAvailable: false })).toBeNull();
    expect(skipUnavailableReason({ status: "skipped", occurrenceId: null, past: false, skipAvailable: false })).toBeNull();
    expect(skipUnavailableReason({ status: "active", occurrenceId: null, past: false, skipAvailable: false })).toBeNull();
  });

  test("a started session offers neither skip nor move", () => {
    const started = { ...future, past: true, skipAvailable: true };
    expect(canSkip(started)).toBe(false);
    expect(canSkipOrMove(started)).toBe(false);
  });
});

describe("parent copy for a started session (item 1)", () => {
  test("past_occurrence reads correctly for a skip and for a move", () => {
    expect(parentErrorMessage({ status: 409, detail: "past_occurrence" })).toBe(
      "Sesi sudah dimulai atau selesai, jadwal tidak bisa diubah.",
    );
  });
});

describe("one network-error message (item 5)", () => {
  test("the shared constant is the Indonesian network text", () => {
    expect(PARENT_NETWORK_ERROR).toBe("Kesalahan jaringan — tidak dapat terhubung ke server.");
    expect(parentErrorMessage({ status: null })).toBe(PARENT_NETWORK_ERROR);
  });
});
