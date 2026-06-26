"use client";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("founder@acme.test");
  const [password, setPassword] = useState("demo1234");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const res = await signIn("credentials", { email, password, redirect: false });
    setLoading(false);
    if (res?.error) setError("Invalid email or password");
    else router.push("/run");
  }

  return (
    <main className="min-h-screen grid place-items-center p-6">
      <form onSubmit={submit} className="nb-card p-8 w-full max-w-sm">
        <div className="font-head font-bold text-4xl mb-1">Paysnap</div>
        <p className="text-ink/60 mb-6 text-sm">One-click payroll for small teams.</p>
        <label className="block text-sm font-bold mb-1">Email</label>
        <input className="nb-input w-full mb-4" value={email} onChange={(e) => setEmail(e.target.value)} />
        <label className="block text-sm font-bold mb-1">Password</label>
        <input type="password" className="nb-input w-full mb-4" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p className="text-danger text-sm mb-3 font-bold">{error}</p>}
        <button className="nb-btn bg-primary text-white w-full" disabled={loading}>
          {loading ? "Signing in..." : "Sign in"}
        </button>
        <p className="text-xs text-ink/50 mt-4">Demo: founder@acme.test / demo1234</p>
      </form>
    </main>
  );
}
