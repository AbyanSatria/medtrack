import React from "react";
import { Badge } from "@/components/ui/badge";
import {
  QUEUE_STATUS_LABELS,
  type InsuranceType,
  type QueueStatus,
} from "@/types/meditrack";

export function PaymentMethodBadge({
  method,
  bpjsNumber,
  showDisclaimer = false,
}: {
  method: InsuranceType;
  bpjsNumber?: string | null;
  showDisclaimer?: boolean;
}) {
  if (method === "bpjs_simulasi") {
    return (
      <div className="inline-flex flex-col gap-0.5">
        <Badge className="w-fit border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100">
          Simulasi BPJS
        </Badge>
        {bpjsNumber ? (
          <span className="select-text cursor-text font-mono text-[11px] text-slate-500">
            No: {bpjsNumber}
          </span>
        ) : null}
        {showDisclaimer ? (
          <span className="text-[10px] font-medium text-amber-700">
            Mode Simulasi BPJS - Non-Integrasi
          </span>
        ) : null}
      </div>
    );
  }

  return (
    <Badge
      variant="outline"
      className="w-fit border-slate-300 bg-slate-50 text-slate-700"
    >
      Umum
    </Badge>
  );
}

export function QueueStatusBadge({ status }: { status: QueueStatus }) {
  const styles: Record<QueueStatus, string> = {
    waiting: "border-amber-200 bg-amber-50 text-amber-800",
    called: "border-sky-200 bg-sky-50 text-sky-800",
    in_progress: "border-indigo-200 bg-indigo-50 text-indigo-800",
    completed: "border-emerald-200 bg-emerald-50 text-emerald-800",
    cancelled: "border-rose-200 bg-rose-50 text-rose-700",
  };

  return (
    <Badge variant="outline" className={styles[status]}>
      {QUEUE_STATUS_LABELS[status]}
    </Badge>
  );
}
