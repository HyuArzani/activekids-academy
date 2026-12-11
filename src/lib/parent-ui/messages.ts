/**
 * One mapping from an API failure to the Indonesian text a parent sees.
 *
 * The parent UI never shows `error.message` from the API or an "HTTP <status>"
 * string. Those are developer text. Callers pass the HTTP status and the
 * machine `detail` (or `code`) from the error body; this file returns the copy.
 * Unknown detail codes and unknown statuses get the neutral message.
 * Pure, so it can run in the browser and in unit tests.
 */

import { HISTORY_LOCK_DAYS } from "@/lib/domain/attendance-policy";

export const PARENT_NEUTRAL_ERROR = "Terjadi kesalahan. Silakan coba lagi.";
export const PARENT_NETWORK_ERROR = "Kesalahan jaringan — tidak dapat terhubung ke server.";
export const PARENT_SESSION_EXPIRED = "Sesi Anda sudah berakhir. Silakan masuk kembali.";

const DETAIL_MESSAGES = new Map<string, string>(Object.entries({
  history_locked: `Sesi ini sudah terkunci. Perubahan jadwal ditutup ${HISTORY_LOCK_DAYS} hari setelah tanggal sesi.`,
  skip_allowance_exceeded: "Batas lewati untuk paket ini sudah terpakai.",
  past_occurrence: "Sesi sudah dimulai atau selesai, jadwal tidak bisa diubah.",
  class_mismatch: "Sesi tujuan bukan dari kelas paket ini. Pilih sesi dari kelas yang sama.",
  destination_full: "Sesi tujuan sudah penuh. Pilih sesi lain.",
  occurrence_not_planned: "Sesi tujuan tidak lagi tersedia. Muat ulang jadwal, lalu coba lagi.",
  obsolete_version: "Sesi tujuan berasal dari jadwal lama. Muat ulang jadwal, lalu pilih sesi lain.",
  invalid_status: "Sesi ini sudah tidak aktif. Muat ulang jadwal.",
  no_assignment: "Sesi ini belum punya jadwal. Muat ulang jadwal.",
  stale_assignment: "Jadwal sesi sudah berubah. Muat ulang jadwal, lalu coba lagi.",
  idempotency_key_reuse: "Permintaan bentrok dengan permintaan sebelumnya. Silakan coba lagi.",
  move_limit_exceeded: "Batas pindah untuk sesi ini sudah terpakai.",
  retryable: "Server sedang sibuk. Silakan coba lagi.",
}));

/** Parent-facing text for a failed request. Pass the status and `detail`/`code` from the body. */
export function parentErrorMessage(input: {
  status: number | null;
  detail?: string | null;
  code?: string | null;
}): string {
  const { status, detail, code } = input;
  if (status === null) return PARENT_NETWORK_ERROR;
  const byDetail = detail ? DETAIL_MESSAGES.get(detail) : undefined;
  if (byDetail) return byDetail;
  if (status === 401) return PARENT_SESSION_EXPIRED;
  if (status === 403) {
    if (code === "CSRF_INVALID") return "Permintaan ditolak. Muat ulang halaman, lalu coba lagi.";
    return "Aksi ini belum bisa dilakukan. Muat ulang jadwal, lalu coba lagi.";
  }
  if (status === 404) return "Data tidak ditemukan. Muat ulang halaman, lalu coba lagi.";
  if (status === 422) return "Permintaan tidak valid. Silakan coba lagi.";
  if (status === 429) return "Terlalu banyak permintaan. Tunggu sebentar, lalu coba lagi.";
  if (status >= 500) return "Server sedang bermasalah. Silakan coba lagi nanti.";
  return PARENT_NEUTRAL_ERROR;
}

/** Read a failed Response and return the parent-facing text. Never throws. */
export async function parentErrorFromResponse(res: Response): Promise<string> {
  let detail: string | null = null;
  let code: string | null = null;
  try {
    const body = (await res.json()) as { error?: { detail?: unknown; code?: unknown } };
    if (typeof body?.error?.detail === "string") detail = body.error.detail;
    if (typeof body?.error?.code === "string") code = body.error.code;
  } catch {
    // Body is not JSON; status alone decides the text.
  }
  return parentErrorMessage({ status: res.status, detail, code });
}
