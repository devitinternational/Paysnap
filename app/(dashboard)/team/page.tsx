"use client";
import { useEffect, useState } from "react";
import { formatINR, rupeesToPaise } from "@/lib/money";
import { Pill, PageTitle } from "@/components/ui";

type Emp = {
  id: string; name: string; email: string; phone?: string; designation?: string;
  monthlyGross: number; bankAccount?: string; bankIfsc?: string; upiVpa?: string;
  rzpFundAccountId: string | null; status: string;
};

const EMPTY = { name: "", email: "", phone: "", designation: "", salary: "", bankAccount: "", bankIfsc: "", upiVpa: "" };

export default function TeamPage() {
  const [emps, setEmps] = useState<Emp[]>([]);
  const [form, setForm] = useState({ ...EMPTY });
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function load() {
    const res = await fetch("/api/employees");
    if (res.ok) setEmps(await res.json());
  }
  useEffect(() => { load(); }, []);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    const res = await fetch("/api/employees", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.name, email: form.email, phone: form.phone, designation: form.designation,
        monthlyGross: rupeesToPaise(form.salary),
        bankAccount: form.bankAccount || undefined, bankIfsc: form.bankIfsc || undefined,
        upiVpa: form.upiVpa || undefined,
      }),
    });
    setBusy(false);
    if (res.ok) { setForm({ ...EMPTY }); setOpen(false); load(); }
    else setErr((await res.json()).error || "Error");
  }

  async function deactivate(id: string) {
    await fetch(`/api/employees/${id}`, { method: "DELETE" });
    load();
  }

  return (
    <div>
      <PageTitle action={<button className="nb-btn bg-primary text-white" onClick={() => setOpen(!open)}>{open ? "Close" : "Add employee"}</button>}>
        Team
      </PageTitle>

      {open && (
        <form onSubmit={add} className="nb-card p-5 mb-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input className="nb-input" placeholder="Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          <input className="nb-input" placeholder="Email *" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          <input className="nb-input" placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          <input className="nb-input" placeholder="Designation" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} />
          <input className="nb-input" placeholder="Monthly salary (₹) *" value={form.salary} onChange={(e) => setForm({ ...form, salary: e.target.value })} required />
          <div />
          <input className="nb-input" placeholder="Bank account number" value={form.bankAccount} onChange={(e) => setForm({ ...form, bankAccount: e.target.value })} />
          <input className="nb-input" placeholder="IFSC" value={form.bankIfsc} onChange={(e) => setForm({ ...form, bankIfsc: e.target.value })} />
          <input className="nb-input" placeholder="or UPI VPA (name@bank)" value={form.upiVpa} onChange={(e) => setForm({ ...form, upiVpa: e.target.value })} />
          <div className="sm:col-span-2 flex items-center gap-3">
            <button className="nb-btn bg-success" disabled={busy}>{busy ? "Saving…" : "Save employee"}</button>
            {err && <span className="text-danger font-bold text-sm">{err}</span>}
          </div>
        </form>
      )}

      <div className="nb-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-paper border-b-[3px] border-ink text-left">
              <th className="p-3">Name</th><th className="p-3">Salary</th>
              <th className="p-3">Payout target</th><th className="p-3">Verified</th>
              <th className="p-3">Status</th><th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {emps.map((e) => (
              <tr key={e.id} className="border-b-2 border-ink/20">
                <td className="p-3 font-bold">{e.name}<div className="text-xs text-ink/50 font-normal">{e.email}</div></td>
                <td className="p-3">{formatINR(e.monthlyGross)}</td>
                <td className="p-3">{e.bankAccount ? `A/C ${e.bankAccount}` : e.upiVpa ? `UPI ${e.upiVpa}` : <span className="text-danger">none</span>}</td>
                <td className="p-3"><Pill status={e.rzpFundAccountId ? "PAID" : "PENDING"} /></td>
                <td className="p-3"><Pill status={e.status} /></td>
                <td className="p-3">{e.status === "ACTIVE" && <button className="nb-btn bg-white text-xs py-0.5" onClick={() => deactivate(e.id)}>Deactivate</button>}</td>
              </tr>
            ))}
            {emps.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-ink/50">No employees yet. Add your first one.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-ink/50 mt-3">Verified means a RazorpayX fund account was created. Without RazorpayX keys (Settings), employees save unverified and Pay All uses simulation mode.</p>
    </div>
  );
}
