import { ReactNode } from "react";

const PILL: Record<string, string> = {
  PENDING: "bg-white",
  QUEUED: "bg-pending",
  PROCESSING: "bg-pending",
  PAID: "bg-success",
  FAILED: "bg-danger text-white",
  REVERSED: "bg-danger text-white",
  DRAFT: "bg-white",
  FINALIZED: "bg-primary text-white",
  PAYING: "bg-pending",
  PARTIALLY_PAID: "bg-danger text-white",
  ACTIVE: "bg-success",
  INACTIVE: "bg-white",
};

export function Pill({ status }: { status: string }) {
  return <span className={`nb-pill ${PILL[status] ?? "bg-white"}`}>{status.replace(/_/g, " ")}</span>;
}

export function Disclaimer() {
  return (
    <p className="text-xs text-ink/60 mt-4 max-w-2xl">
      Paysnap computes pay from the inputs and settings you provide and is not a registered tax or
      compliance service. You remain responsible for statutory compliance.
    </p>
  );
}

export function PageTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-end justify-between mb-6 flex-wrap gap-3">
      <h1 className="font-head font-bold text-3xl">{children}</h1>
      {action}
    </div>
  );
}
