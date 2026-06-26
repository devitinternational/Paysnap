import "server-only";

// Resend if RESEND_API_KEY is set; otherwise log to console (dev no-op).
// ponytail: raw fetch to Resend API, no SDK dependency for one POST.
export async function sendEmail(opts: {
  to: string;
  subject: string;
  html: string;
}): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.PAYSLIP_FROM_EMAIL || "payroll@paysnap.test";
  if (!key) {
    console.log(`[email:dev] to=${opts.to} subject="${opts.subject}" (RESEND_API_KEY unset, not sent)`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: opts.to, subject: opts.subject, html: opts.html }),
  });
  if (!res.ok) console.error("Resend failed:", await res.text());
}
