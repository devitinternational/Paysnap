"use client";
import { useEffect, useState } from "react";
import { PageTitle, Disclaimer } from "@/components/ui";

export default function SettingsPage() {
  const [s, setS] = useState<any>(null);
  const [secret, setSecret] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch("/api/settings").then((r) => r.json()).then(setS);
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const body: any = {
      name: s.name, lopBasis: s.lopBasis, stdHoursDay: s.stdHoursDay, weeklyOffs: s.weeklyOffs,
      otMultiplier: s.otMultiplier, statutoryOn: s.statutoryOn, payoutMode: s.payoutMode,
      rzpKeyId: s.rzpKeyId, rzpAccountNo: s.rzpAccountNo,
    };
    if (secret) body.rzpKeySecret = secret;
    const res = await fetch("/api/settings", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (res.ok) { setS(await res.json()); setSecret(""); setSaved(true); setTimeout(() => setSaved(false), 1500); }
  }

  if (!s) return <p>Loading…</p>;
  const set = (k: string, v: any) => setS({ ...s, [k]: v });

  return (
    <div>
      <PageTitle>Settings</PageTitle>
      <form onSubmit={save} className="space-y-6 max-w-2xl">
        <section className="nb-card p-5 space-y-3">
          <h2 className="font-head font-bold text-xl">Organization</h2>
          <label className="block text-sm font-bold">Business name</label>
          <input className="nb-input w-full" value={s.name} onChange={(e) => set("name", e.target.value)} />
        </section>

        <section className="nb-card p-5 space-y-3">
          <h2 className="font-head font-bold text-xl">Payroll config</h2>
          <label className="block text-sm font-bold">LOP basis</label>
          <select className="nb-input w-full" value={s.lopBasis} onChange={(e) => set("lopBasis", e.target.value)}>
            <option value="CALENDAR_DAYS">Calendar days (salary / days in month)</option>
            <option value="FIXED_30">Fixed 30</option>
            <option value="WORKING_DAYS">Working days (minus weekly offs)</option>
          </select>
          <div className="grid grid-cols-3 gap-3">
            <div><label className="block text-sm font-bold">Std hours/day</label><input type="number" className="nb-input w-full" value={s.stdHoursDay} onChange={(e) => set("stdHoursDay", e.target.value)} /></div>
            <div><label className="block text-sm font-bold">Weekly offs</label><input type="number" className="nb-input w-full" value={s.weeklyOffs} onChange={(e) => set("weeklyOffs", e.target.value)} /></div>
            <div><label className="block text-sm font-bold">OT multiplier</label><input type="number" step="0.5" className="nb-input w-full" value={s.otMultiplier} onChange={(e) => set("otMultiplier", e.target.value)} /></div>
          </div>
          <label className="block text-sm font-bold">Default payout mode</label>
          <select className="nb-input w-full" value={s.payoutMode} onChange={(e) => set("payoutMode", e.target.value)}>
            <option>IMPS</option><option>NEFT</option><option>UPI</option>
          </select>
          <label className="flex items-center gap-2 font-bold text-sm">
            <input type="checkbox" checked={s.statutoryOn} onChange={(e) => set("statutoryOn", e.target.checked)} />
            Statutory deductions (off by default for teams under 10)
          </label>
        </section>

        <section className="nb-card p-5 space-y-3">
          <h2 className="font-head font-bold text-xl">RazorpayX (test mode)</h2>
          <p className="text-xs text-ink/60">Stored server-side. The secret is encrypted at rest and never returned to the browser. Leave blank to keep simulation mode.</p>
          <label className="block text-sm font-bold">Key ID</label>
          <input className="nb-input w-full" value={s.rzpKeyId || ""} onChange={(e) => set("rzpKeyId", e.target.value)} placeholder="rzp_test_..." />
          <label className="block text-sm font-bold">Key Secret {s.rzpKeySecretSet && <span className="text-success">(set)</span>}</label>
          <input className="nb-input w-full" type="password" value={secret} onChange={(e) => setSecret(e.target.value)} placeholder={s.rzpKeySecretSet ? "•••••• (unchanged)" : ""} />
          <label className="block text-sm font-bold">Business account number (source)</label>
          <input className="nb-input w-full" value={s.rzpAccountNo || ""} onChange={(e) => set("rzpAccountNo", e.target.value)} />
        </section>

        <button className="nb-btn bg-success">{saved ? "Saved ✓" : "Save settings"}</button>
      </form>
      <Disclaimer />
    </div>
  );
}
