"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { AlertCircle, Loader2, RefreshCw } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CSRF_HEADER } from "@/lib/auth/csrf-constants";
import { formatSessionWhen } from "@/lib/parent-ui/format";
import { parentErrorMessage, PARENT_NETWORK_ERROR } from "@/lib/parent-ui/messages";

// === Types (match the actual API response) ===============================

// === Request state =======================================================

type ReqState =
  | { status: "idle" }
  | { status: "submitting" }
  | { status: "success" }
  | { status: "error"; message: string; detail?: string; retryable: boolean };

// === Component ===========================================================

interface SkipActionDialogProps {
  open: boolean;
  onClose: () => void;
  entitlementId: string;
  studentId: string;
  academyId: string;
  occurrenceDate: string | null;
  startAt: string | null;
  className: string | null;
  onSessionExpired: () => void;
  onSuccess: () => void;
}

export function SkipActionDialog({
  open,
  onClose,
  entitlementId,
  studentId,
  academyId,
  occurrenceDate,
  startAt,
  className,
  onSessionExpired,
  onSuccess,
}: SkipActionDialogProps) {
  // The idempotency key is generated once per mount (lazy initializer).
  // The parent uses a `key` prop that changes each time the dialog opens
  // for a new action, forcing a remount → fresh key. This avoids
  // setState-in-effect (cascading-render) and ensures each new action
  // gets a new key while retries preserve the same key.
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [reason, setReason] = useState("");
  const [reqState, setReqState] = useState<ReqState>({ status: "idle" });

  // Refs for use in async callbacks (stable across re-renders).
  const idempotencyKeyRef = useRef(idempotencyKey);
  useEffect(() => { idempotencyKeyRef.current = idempotencyKey; }, [idempotencyKey]);
  const reasonRef = useRef(reason);
  useEffect(() => { reasonRef.current = reason; }, [reason]);
  const openRef = useRef(open);
  useEffect(() => { openRef.current = open; }, [open]);

  const doSubmit = useCallback(async () => {
    const key = idempotencyKeyRef.current;
    const body = { reason: reasonRef.current || undefined };
    setReqState({ status: "submitting" });
    try {
      // Read the CSRF cookie (NOT HttpOnly — JS can read it).
      const csrfMatch = document.cookie
        .split("; ")
        .find((c) => c.startsWith("futsal_csrf="));
      const csrfToken = csrfMatch?.split("=")[1] ?? "";

      const res = await fetch(
        `/api/parent/children/${studentId}/entitlements/${entitlementId}/skip?academyId=${academyId}`,
        {
          method: "POST",
          credentials: "same-origin",
          headers: {
            "Content-Type": "application/json",
            [CSRF_HEADER]: csrfToken,
            "idempotency-key": key,
          },
          body: JSON.stringify(body),
        },
      );

      if (!openRef.current) return;

      // 401 — session expired.
      if (res.status === 401) {
        onSessionExpired();
        return;
      }

      // 200 — success (or replay of a successful request with the same key).
      // The dialog stays open with a confirmation until the parent closes it.
      if (res.status === 200) {
        setReqState({ status: "success" });
        onSuccess();
        return;
      }

      // Error — map the machine detail or status to Indonesian copy. The
      // server message is never shown.
      const errData = (await res.json().catch(() => null)) as
        | { error?: { code?: string; detail?: string } }
        | null;
      if (!openRef.current) return;
      const detail = errData?.error?.detail;
      const code = errData?.error?.code;
      setReqState({
        status: "error",
        message: parentErrorMessage({ status: res.status, detail, code }),
        detail,
        retryable: detail === "retryable",
      });
    } catch {
      // Network error — preserve the key + body for retry.
      if (!openRef.current) return;
      setReqState({ status: "error", message: PARENT_NETWORK_ERROR, retryable: true });
    }
  }, [studentId, entitlementId, academyId, onSessionExpired, onSuccess]);

  // Handle close — if submitting, don't close (prevent losing an in-flight request).
  const handleClose = useCallback(() => {
    if (reqState.status === "submitting") return;
    onClose();
  }, [reqState.status, onClose]);

  const submitting = reqState.status === "submitting";
  const showSuccess = reqState.status === "success";
  const showError = reqState.status === "error";
  const when = formatSessionWhen(startAt);

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) handleClose(); }}>
      <DialogContent
        className="sm:max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>Lewati Sesi</DialogTitle>
          <DialogDescription>
            {occurrenceDate && startAt ? "Sesi yang akan dilewati:" : "Konfirmasi lewati sesi ini."}
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-md border bg-muted/30 p-3">
          <p className="text-sm font-medium">{when ?? "Waktu sesi belum tersedia"}</p>
          <p className="text-sm text-muted-foreground">{className ?? "—"}</p>
        </div>

        {showSuccess ? (
          <div className="space-y-2 py-2" role="status">
            <p className="text-sm font-medium text-primary">Sesi sudah dilewati.</p>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">Lewati sesi belum bisa dibatalkan dari aplikasi.</p>
            <div className="space-y-2">
              <Label htmlFor="skip-reason">Alasan (opsional)</Label>
              <Textarea
                id="skip-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Contoh: sakit, urusan keluarga…"
                maxLength={500}
                rows={3}
                disabled={submitting}
              />
            </div>

            {showError && (
              <div role="alert" className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-3">
                <AlertCircle className="h-4 w-4 text-destructive flex-shrink-0 mt-0.5" aria-hidden />
                <div className="flex-1">
                  <p className="text-sm text-destructive">{(reqState as { message: string }).message}</p>
                  {(reqState as { retryable: boolean }).retryable && (
                    <Button
                      variant="outline"
                      className="mt-2 h-11 gap-2"
                      onClick={doSubmit}
                      disabled={submitting}
                    >
                      <RefreshCw className="h-4 w-4" aria-hidden /> Coba lagi
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {showSuccess ? (
          <DialogFooter>
            <Button variant="outline" className="h-11" onClick={onClose}>Tutup</Button>
          </DialogFooter>
        ) : (
          <DialogFooter className="gap-2">
            <Button variant="outline" className="h-11" onClick={handleClose} disabled={submitting}>
              Batal
            </Button>
            <Button className="h-11" onClick={doSubmit} disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Memproses…
                </>
              ) : (
                "Ya, lewati sesi"
              )}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
