"use client";

import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { AlertCircle, Loader2, RefreshCw, ArrowRight } from "lucide-react";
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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Badge } from "@/components/ui/badge";
import { CSRF_HEADER } from "@/lib/auth/csrf-constants";
import { formatDateTime, formatSessionWhen } from "@/lib/parent-ui/format";
import { parentErrorFromResponse, parentErrorMessage, PARENT_NETWORK_ERROR } from "@/lib/parent-ui/messages";

// === Types (match the actual API responses) ===============================

interface EligibleOccurrence {
  id: string;
  occurrenceDate: string;
  startAt: string;
  endAt: string;
  className: string;
  capacity: number;
  activeCount: number;
  availableSeats: number;
}

type ReqState =
  | { status: "idle" }
  | { status: "submitting" }
  | { status: "success"; whenText: string | null }
  | { status: "error"; message: string; detail?: string; retryable: boolean };

type DestState =
  | { status: "loading" }
  | { status: "success"; occurrences: EligibleOccurrence[] }
  | { status: "error"; message: string };

// === Component ===========================================================

interface MoveActionDialogProps {
  open: boolean;
  onClose: () => void;
  entitlementId: string;
  studentId: string;
  academyId: string;
  /** The current occurrence ID (from the schedule entry's occurrenceId). */
  expectedCurrentOccurrenceId: string;
  occurrenceDate: string | null;
  startAt: string | null;
  className: string | null;
  onSessionExpired: () => void;
  onSuccess: () => void;
}

export function MoveActionDialog({
  open,
  onClose,
  entitlementId,
  studentId,
  academyId,
  expectedCurrentOccurrenceId,
  startAt,
  className,
  onSessionExpired,
  onSuccess,
}: MoveActionDialogProps) {
  // Idempotency key: one per mount (fresh per new action via key prop remount).
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [reason, setReason] = useState("");
  const [reqState, setReqState] = useState<ReqState>({ status: "idle" });
  // Lazy initializer: "loading" on each fresh mount (key prop forces remount
  // for each new action). Avoids setState-in-effect (cascading-render).
  const [destState, setDestState] = useState<DestState>(() => ({ status: "loading" }));
  const [selectedDestId, setSelectedDestId] = useState<string | null>(null);

  // Refs for async callbacks.
  const idempotencyKeyRef = useRef(idempotencyKey);
  useEffect(() => { idempotencyKeyRef.current = idempotencyKey; }, [idempotencyKey]);
  const reasonRef = useRef(reason);
  useEffect(() => { reasonRef.current = reason; }, [reason]);
  const selectedDestRef = useRef(selectedDestId);
  useEffect(() => { selectedDestRef.current = selectedDestId; }, [selectedDestId]);
  const openRef = useRef(open);
  useEffect(() => { openRef.current = open; }, [open]);
  const expectedRef = useRef(expectedCurrentOccurrenceId);
  useEffect(() => { expectedRef.current = expectedCurrentOccurrenceId; }, [expectedCurrentOccurrenceId]);

  // Fetch eligible occurrences when the dialog opens.
  const eligibleUrl = useMemo(
    () => `/api/parent/children/${studentId}/entitlements/${entitlementId}/eligible-occurrences?academyId=${academyId}`,
    [studentId, entitlementId, academyId],
  );

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    // State is already "loading" via the lazy initializer (fresh on each
    // remount from key prop). No need to setState here — avoids cascading-render.
    void (async () => {
      try {
        const res = await fetch(eligibleUrl, { credentials: "same-origin" });
        if (cancelled) return;
        if (res.status === 401) {
          if (!cancelled) onSessionExpired();
          return;
        }
        if (!res.ok) {
          const message = await parentErrorFromResponse(res);
          if (cancelled) return;
          setDestState({ status: "error", message });
          return;
        }
        const data = (await res.json()) as { occurrences?: EligibleOccurrence[] };
        if (cancelled) return;
        setDestState({ status: "success", occurrences: data.occurrences ?? [] });
      } catch {
        if (cancelled) return;
        setDestState({ status: "error", message: PARENT_NETWORK_ERROR });
      }
    })();
    return () => { cancelled = true; };
  }, [open, eligibleUrl, onSessionExpired]);

  // Retry eligible-occurrences fetch.
  const refetchDest = useCallback(async () => {
    setDestState({ status: "loading" });
    try {
      const res = await fetch(eligibleUrl, { credentials: "same-origin" });
      if (res.status === 401) { onSessionExpired(); return; }
      if (!res.ok) {
        setDestState({ status: "error", message: await parentErrorFromResponse(res) });
        return;
      }
      const data = (await res.json()) as { occurrences?: EligibleOccurrence[] };
      setDestState({ status: "success", occurrences: data.occurrences ?? [] });
    } catch {
      setDestState({ status: "error", message: PARENT_NETWORK_ERROR });
    }
  }, [eligibleUrl, onSessionExpired]);

  const doSubmit = useCallback(async () => {
    const key = idempotencyKeyRef.current;
    const destId = selectedDestRef.current;
    if (!destId) return;
    const body = {
      destinationOccurrenceId: destId,
      expectedCurrentOccurrenceId: expectedRef.current,
      reason: reasonRef.current || undefined,
    };
    setReqState({ status: "submitting" });
    try {
      const csrfMatch = document.cookie
        .split("; ")
        .find((c) => c.startsWith("futsal_csrf="));
      const csrfToken = csrfMatch?.split("=")[1] ?? "";

      const res = await fetch(
        `/api/parent/children/${studentId}/entitlements/${entitlementId}/move?academyId=${academyId}`,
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

      if (res.status === 401) { onSessionExpired(); return; }

      if (res.status === 200) {
        const dest = destState.status === "success" ? destState.occurrences.find((o) => o.id === destId) : undefined;
        setReqState({ status: "success", whenText: formatSessionWhen(dest?.startAt ?? null) });
        onSuccess();
        return;
      }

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
      if (!openRef.current) return;
      setReqState({ status: "error", message: PARENT_NETWORK_ERROR, retryable: true });
    }
  }, [studentId, entitlementId, academyId, onSessionExpired, onSuccess, destState]);

  const handleClose = useCallback(() => {
    if (reqState.status === "submitting") return;
    onClose();
  }, [reqState.status, onClose]);

  const submitting = reqState.status === "submitting";
  const showSuccess = reqState.status === "success";
  const showError = reqState.status === "error";
  const currentWhen = formatSessionWhen(startAt);
  const selectedOcc = destState.status === "success" ? destState.occurrences.find((o) => o.id === selectedDestId) : null;
  const selectedWhen = selectedOcc ? formatSessionWhen(selectedOcc.startAt) : null;
  const canSubmit = selectedDestId !== null && !submitting && destState.status === "success";

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) handleClose(); }}>
      <DialogContent className="sm:max-w-lg max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Pindahkan Sesi</DialogTitle>
          <DialogDescription>
            Pilih sesi tujuan untuk memindahkan jadwal latihan ini.
          </DialogDescription>
        </DialogHeader>

        {showSuccess ? (
          <div className="space-y-2 py-2" role="status">
            <p className="text-sm font-medium text-primary">Sesi sudah dipindahkan.</p>
            {reqState.whenText && (
              <p className="text-sm text-muted-foreground">Sesi baru: {reqState.whenText}</p>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {/* Current session info */}
            <div className="rounded-md border bg-muted/30 p-3">
              <p className="text-xs font-medium text-muted-foreground">Sesi saat ini</p>
              <p className="text-sm font-medium">{currentWhen ?? "Waktu sesi belum tersedia"}</p>
              <p className="text-sm text-muted-foreground">{className ?? "—"}</p>
            </div>

            {/* Destination picker */}
            <div className="space-y-2">
              <Label id="move-dest-label">Pilih sesi tujuan</Label>
              {destState.status === "loading" && (
                <div className="flex items-center gap-2 p-3 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Memuat daftar sesi…
                </div>
              )}
              {destState.status === "error" && (
                <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="h-4 w-4 text-destructive flex-shrink-0 mt-0.5" aria-hidden />
                    <div className="flex-1">
                      <p className="text-sm text-destructive">{destState.message}</p>
                      <Button variant="outline" className="mt-2 h-11 gap-2" onClick={refetchDest}>
                        <RefreshCw className="h-4 w-4" aria-hidden /> Muat ulang
                      </Button>
                    </div>
                  </div>
                </div>
              )}
              {destState.status === "success" && destState.occurrences.length === 0 && (
                <div className="p-4 text-center text-sm text-muted-foreground">
                  Tidak ada sesi tujuan yang tersedia.
                </div>
              )}
              {destState.status === "success" && destState.occurrences.length > 0 && (
                <RadioGroup
                  aria-labelledby="move-dest-label"
                  value={selectedDestId ?? ""}
                  onValueChange={setSelectedDestId}
                  disabled={submitting}
                  className="space-y-2"
                >
                  {destState.occurrences.map((occ) => {
                    const dt = formatDateTime(occ.startAt);
                    const full = occ.availableSeats === 0;
                    return (
                      <label
                        key={occ.id}
                        htmlFor={`occ-${occ.id}`}
                        className={`flex items-start gap-3 rounded-lg border p-3 cursor-pointer transition-colors hover:bg-muted/30 ${selectedDestId === occ.id ? "border-primary bg-primary/5" : ""} ${full ? "opacity-50 cursor-not-allowed" : ""}`}
                      >
                        <RadioGroupItem value={occ.id} id={`occ-${occ.id}`} disabled={full} className="mt-1" />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-medium">{dt.date} {dt.time}</p>
                            <Badge variant={full ? "destructive" : "secondary"} className="text-xs">
                              {full ? "Penuh" : `${occ.availableSeats} kursi`}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground">{occ.className}</p>
                        </div>
                      </label>
                    );
                  })}
                </RadioGroup>
              )}
            </div>

            {/* Selected destination confirmation: what will happen, before the confirm button */}
            {selectedOcc && selectedWhen && (
              <div className="flex items-center gap-2 rounded-md border bg-muted/30 p-3 text-sm">
                <span className="text-muted-foreground">{currentWhen ?? "—"}</span>
                <ArrowRight className="h-4 w-4 flex-shrink-0 text-muted-foreground" aria-hidden />
                <span className="font-medium">{selectedWhen}</span>
              </div>
            )}

            {/* Optional reason */}
            <div className="space-y-2">
              <Label htmlFor="move-reason">Alasan (opsional)</Label>
              <Textarea
                id="move-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Contoh: jadwal bentrok…"
                maxLength={500}
                rows={2}
                disabled={submitting}
              />
            </div>

            {/* Error display */}
            {showError && (
              <div role="alert" className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-3">
                <AlertCircle className="h-4 w-4 text-destructive flex-shrink-0 mt-0.5" aria-hidden />
                <div className="flex-1">
                  <p className="text-sm text-destructive">{(reqState as { message: string }).message}</p>
                  {(reqState as { retryable: boolean }).retryable && (
                    <Button variant="outline" className="mt-2 h-11 gap-2" onClick={doSubmit} disabled={submitting}>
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
          <DialogFooter className="sticky bottom-0 gap-2 bg-background pt-2">
            <Button variant="outline" className="h-11" onClick={handleClose} disabled={submitting}>Batal</Button>
            <Button className="h-11" onClick={doSubmit} disabled={!canSubmit}>
              {submitting ? (
                <><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Memproses…</>
              ) : (
                "Pindahkan sesi"
              )}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
