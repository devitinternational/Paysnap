"use client";
import { useEffect, useState, useCallback } from "react";
import { formatINR, rupeesToPaise, paiseToRupees } from "@/lib/money";
import { Pill, Disclaimer, PageTitle } from "@/components/ui";

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

type Item = {
  id: string;
  employee: { name: string; rzpFundAccountId: string | null; bankAccount: string | null; upiVpa: string | null };
  monthlyGross: number;
  lopDays: number;
  overtimeHours: number;
  bonus: number;
  reimbursements: number;
  manualDeduction: number;
  netPay: number;
  payoutStatus: string;
  payoutFailReason: string | null;
  payslipUrl: string | null;
};
type Run = { id: string; month: number; year: number; status: string; totalNet: number; items: Item[] };

export default function RunPage() {
  const now = new Date();
  const [month] = useState(now.getMonth() + 1);
  const [year] = useState(now.getFullYear());
  const [run, setRun] = useState<Run | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/runs/by/${month}/${year}`);
    if (res.ok) setRun(await res.json());
  }, [month, year]);

  useEffect(() => { load(); }, [load]);

  const locked = run ? ["PAYING", "PAID"].includes(run.status) : false;

  // Save an edited input field (paise fields take rupees from the UI).
  async function saveField(item: Item, field: string, raw: string) {
    const moneyFields = ["bonus", "reimbursements", "manualDeduction"];
    const value = moneyFields.includes(field) ? rupeesToPaise(raw) : Number(raw) || 0;
    await fetch(`/api/runs/${run!.id}/items/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [field]: value }),
    });
  }

  async function act(path: string, body?: unknown) {
    setBusy(true);
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    setBusy(false);
    if (res.ok) setRun(await res.json());
    else alert((await res.json()).error || "Error");
  }

  if (!run) return <p className="p-6">Loading run…</p>;

  const liveTotal = run.items.filter((i) => i.netPay > 0).reduce((s, i) => s + i.netPay, 0);
  const hasSimProcessing = run.items.some((i) => i.payoutStatus === "PROCESSING");

  return (
    <div>
      <PageTitle action={<Pill status={run.status} />}>
        {MONTHS[month - 1]} {year} payroll
      </PageTitle>

      <div className="nb-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-paper border-b-[3px] border-ink text-left">
              <th className="p-3">Employee</th>
              <th className="p-3">LOP days</th>
              <th className="p-3">OT hrs</th>
              <th className="p-3">Bonus ₹</th>
              <th className="p-3">Reimb ₹</th>
              <th className="p-3">Deduct ₹</th>
              <th className="p-3 text-right">Net pay</th>
              <th className="p-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {run.items.map((it) => {
              const payable = it.netPay > 0;
              const noTarget = !it.employee.bankAccount && !it.employee.upiVpa;
              return (
                <tr key={it.id} className="border-b-2 border-ink/20">
                  <td className="p-3 font-bold">
                    {it.employee.name}
                    <div className="text-xs text-ink/50 font-normal">{formatINR(it.monthlyGross)}/mo</div>
                    {noTarget && <div className="text-xs text-danger font-bold">No bank/UPI</div>}
                  </td>
                  {(["lopDays", "overtimeHours", "bonus", "reimbursements", "manualDeduction"] as const).map((f) => {
                    const money = ["bonus", "reimbursements", "manualDeduction"].includes(f);
                    const def = money ? paiseToRupees(it[f] as number) : String(it[f]);
                    return (
                      <td key={f} className="p-2">
                        <input
                          className="nb-input w-20 py-1 text-sm disabled:opacity-50"
                          defaultValue={money && it[f] === 0 ? "" : def}
                          disabled={locked}
                          onBlur={(e) => saveField(it, f, e.target.value)}
                        />
                      </td>
                    );
                  })}
                  <td className={`p-3 text-right font-head font-bold ${payable ? "" : "text-danger"}`}>
                    {formatINR(it.netPay)}
                    {!payable && <div className="text-xs">blocked</div>}
                  </td>
                  <td className="p-3">
                    <Pill status={it.payoutStatus} />
                    {it.payoutFailReason && <div className="text-xs text-danger mt-1">{it.payoutFailReason}</div>}
                    {it.payoutStatus === "FAILED" && (
                      <button className="nb-btn bg-secondary text-white text-xs py-0.5 mt-1"
                        onClick={() => act(`/api/runs/${run.id}/items/${it.id}/retry`)} disabled={busy}>
                        Retry
                      </button>
                    )}
                    {it.payslipUrl && (
                      <a className="block text-xs underline mt-1" href={it.payslipUrl} target="_blank">Payslip</a>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Sticky grand-total footer */}
      <div className="nb-card mt-6 p-4 flex items-center justify-between flex-wrap gap-4 sticky bottom-4">
        <div>
          <div className="text-xs uppercase tracking-wide text-ink/60">Grand total</div>
          <div className="font-head font-bold text-3xl">{formatINR(run.status === "DRAFT" ? liveTotal : run.totalNet)}</div>
        </div>
        <div className="flex gap-3">
          {!locked && (
            <button className="nb-btn bg-white" disabled={busy}
              onClick={() => act(`/api/runs/${run.id}/compute`)}>
              {busy ? "…" : "Run Payroll"}
            </button>
          )}
          {run.status === "FINALIZED" && (
            <button className="nb-btn bg-success" disabled={busy}
              onClick={() => act(`/api/runs/${run.id}/pay`)}>
              Pay All
            </button>
          )}
          {hasSimProcessing && (
            <button className="nb-btn bg-primary text-white" disabled={busy}
              onClick={() => act(`/api/runs/${run.id}/simulate`, { result: "paid" })}>
              Simulate webhook → Paid
            </button>
          )}
        </div>
      </div>
      <Disclaimer />
    </div>
  );
}
