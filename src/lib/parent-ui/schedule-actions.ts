/**
 * Which actions a schedule row offers a parent, and why a row offers none.
 * Pure: the inputs are the row fields the schedule API already sends, plus
 * `past` (startAt has passed, from isPastSession).
 *
 * Rules and their code:
 *   move: status 'active', an assigned occurrence, not started
 *     (entitlements.ts moveEntitlement, source side).
 *   skip: the move rule, and `skipAvailable` from the server
 *     (entitlements.ts parentSkipEntitlement; the server also refuses it).
 *   makeup: status 'skipped' or 'awaiting_makeup' (assignMakeupCore).
 */

export interface ScheduleRowState {
  status: string;
  occurrenceId: string | null;
  past: boolean;
  /** From the schedule API. Undefined is treated as available. */
  skipAvailable?: boolean;
}

export const SKIP_ALLOWANCE_USED_TEXT = "Lewati sesi untuk paket ini sudah terpakai.";

/** Move button: an active, assigned, not yet started session. */
export function canSkipOrMove(row: ScheduleRowState): boolean {
  return row.status === "active" && row.occurrenceId !== null && !row.past;
}

/** Skip button: the move rule, and the package still has a skip left. */
export function canSkip(row: ScheduleRowState): boolean {
  return canSkipOrMove(row) && row.skipAvailable !== false;
}

/** One line under a movable row whose package has no skip left. Null otherwise. */
export function skipUnavailableReason(row: ScheduleRowState): string | null {
  return canSkipOrMove(row) && row.skipAvailable === false ? SKIP_ALLOWANCE_USED_TEXT : null;
}

export function canMakeup(row: ScheduleRowState): boolean {
  return row.status === "skipped" || row.status === "awaiting_makeup";
}

/** One line for a row with no skip, move or makeup button. Null when a button exists. */
export function noActionReason(row: ScheduleRowState): string | null {
  if (canSkipOrMove(row) || canMakeup(row)) return null;
  if (row.status === "active" && row.occurrenceId === null) {
    return "Sesi ini belum dijadwalkan. Muat ulang jadwal nanti.";
  }
  if (row.status === "active" && row.past) {
    return "Sesi sudah dimulai atau selesai, jadwal tidak bisa diubah.";
  }
  return "Jadwal sesi ini tidak bisa diubah dari aplikasi.";
}
