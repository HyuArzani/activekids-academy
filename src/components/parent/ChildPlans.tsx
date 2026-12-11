"use client";

/**
 * ChildPlans — parent view of training plans shared by the coach.
 * Only plans the coach explicitly marked "visible to parents" appear.
 */

import { useState, useEffect } from "react";
import { Loader2, AlertCircle, ClipboardList, Eye, RefreshCw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate, formatDateTime } from "@/lib/parent-ui/format";
import { parentErrorFromResponse, PARENT_NETWORK_ERROR, PARENT_SESSION_EXPIRED } from "@/lib/parent-ui/messages";

interface PlanDto {
  id: string;
  occurrenceId: string;
  occurrenceDate: string;
  className: string;
  title: string;
  content: string;
  visibleToParents: boolean;
  updatedAt: string;
}

const PLANS_ERROR = "Rencana latihan belum bisa dimuat.";

/** One result per (student, academy, attempt). A result for another student is ignored. */
type PlansResult =
  | { key: string; status: "success"; plans: PlanDto[] }
  | { key: string; status: "error"; message: string };

export function ChildPlans({ studentId, academyId, onSessionExpired }: { studentId: string; academyId: string; onSessionExpired: () => void }) {
  const key = `${studentId}|${academyId}`;
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<PlansResult | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(`/api/parent/children/${studentId}/plans?academyId=${academyId}`, { credentials: "same-origin" });
        if (cancelled) return;
        if (res.status === 401) { onSessionExpired(); return; }
        if (!res.ok) {
          setResult({ key, status: "error", message: await parentErrorFromResponse(res) });
          return;
        }
        const data = (await res.json()) as { plans?: PlanDto[] };
        if (cancelled) return;
        setResult({ key, status: "success", plans: data.plans ?? [] });
      } catch {
        if (cancelled) return;
        setResult({ key, status: "error", message: PARENT_NETWORK_ERROR });
      }
    })();
    return () => { cancelled = true; };
  }, [key, studentId, academyId, onSessionExpired, attempt]);

  // A result counts only for the current student and academy; until it
  // arrives the tab shows the loading line.
  const current = result && result.key === key ? result : null;

  if (current?.status === "error") {
    return (
      <Card className="border-destructive/40">
        <CardContent className="flex flex-col items-start gap-3 py-6 text-sm text-destructive">
          <p className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4" aria-hidden /> {PLANS_ERROR}
          </p>
          <p className="text-xs text-muted-foreground">{current.message}</p>
          {current.message !== PARENT_SESSION_EXPIRED && (
            <Button variant="outline" size="sm" className="min-h-11 gap-2 px-4" onClick={() => { setResult(null); setAttempt((n) => n + 1); }}>
              <RefreshCw className="h-4 w-4" aria-hidden /> Coba lagi
            </Button>
          )}
        </CardContent>
      </Card>
    );
  }
  if (!current) {
    return (
      <div className="flex items-center justify-center py-8 text-sm text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> Memuat…
      </div>
    );
  }
  const plans = current.plans;
  if (plans.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          Belum ada rencana latihan yang dibagikan pelatih untuk anak Anda.
        </CardContent>
      </Card>
    );
  }
  return (
    <div className="space-y-3">
      {plans.map((plan) => {
        const dt = formatDateTime(plan.updatedAt);
        return (
          <Card key={plan.id}>
            <CardHeader className="pb-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <ClipboardList className="h-4 w-4" aria-hidden /> {plan.title}
                  </CardTitle>
                  <CardDescription>
                    {plan.className} · {formatDate(plan.occurrenceDate)}
                  </CardDescription>
                </div>
                <Badge variant="outline" className="gap-1">
                  <Eye className="h-3 w-3" aria-hidden /> Dibagikan pelatih
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <pre className="whitespace-pre-wrap break-words font-sans text-sm text-foreground/90">{plan.content}</pre>
              <p className="mt-2 text-xs text-muted-foreground">Diperbarui {dt.date}</p>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
