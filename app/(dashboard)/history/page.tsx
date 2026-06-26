"use client";
import { useEffect, useState } from "react";
import { formatINR } from "@/lib/money";
import { Pill, PageTitle } from "@/components/ui";

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

type Item = { id: string; employee: { name: string }; netPay: number; payoutStatus: string; payslipUrl: string | null };
type Run = { id: string; month: number; year: number; status: string; totalNet: number; items: Item[] };

export default function HistoryPage() {
  const [runs, setRuns] = useState<Run[]>([]);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/runs").then((r) => r.ok && r.json()).then((d) => d && setRuns(d));
  }, []);

  return (
    <div>
      <PageTitle>History</PageTitle>
      <div className="space-y-4">
        {runs.map((run) => (
          <div key={run.id} className="nb-card p-4">
            <button className="w-full flex items-center justify-between gap-3 flex-wrap"
              onClick={() => setOpen(open === run.id ? null : run.id)}>
              <span className="font-head font-bold text-lg">{MONTHS[run.month - 1]} {run.year}</span>
              <span className="flex items-center gap-3">
                <span className="font-bold">{formatINR(run.totalNet)}</span>
                <Pill status={run.status} />
              </span>
            </button>
            {open === run.id && (
              <table className="w-full text-sm mt-4">
                <tbody>
                  {run.items.map((it) => (
                    <tr key={it.id} className="border-t-2 border-ink/20">
                      <td className="p-2 font-bold">{it.employee.name}</td>
                      <td className="p-2">{formatINR(it.netPay)}</td>
                      <td className="p-2"><Pill status={it.payoutStatus} /></td>
                      <td className="p-2">{it.payslipUrl && <a className="underline" href={it.payslipUrl} target="_blank">Payslip</a>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        ))}
        {runs.length === 0 && <p className="text-ink/50">No runs yet.</p>}
      </div>
    </div>
  );
}
