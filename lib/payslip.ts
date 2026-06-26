import "server-only";
import { prisma } from "@/lib/db";
import { formatINR } from "@/lib/money";
import { sendEmail } from "@/lib/email/send";

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

// ponytail: HTML payslip, printable to PDF from the browser. A binary PDF
// (puppeteer/@react-pdf) is the upgrade path if attachments are required.
export function payslipHtml(opts: {
  orgName: string;
  empName: string;
  designation?: string | null;
  month: number;
  year: number;
  monthlyGross: number;
  earnedGross: number;
  overtimeAmount: number;
  bonus: number;
  reimbursements: number;
  manualDeduction: number;
  lopDays: number;
  netPay: number;
}): string {
  const row = (label: string, val: string, strong = false) =>
    `<tr><td style="padding:8px 12px;border-bottom:2px solid #111">${label}</td><td style="padding:8px 12px;border-bottom:2px solid #111;text-align:right;font-weight:${strong ? 800 : 500}">${val}</td></tr>`;
  return `<!doctype html><html><head><meta charset="utf-8"><title>Payslip</title>
<style>body{font-family:system-ui,sans-serif;background:#FAF7F0;color:#111;margin:0;padding:32px}
.card{max-width:600px;margin:auto;background:#fff;border:3px solid #111;box-shadow:6px 6px 0 #111;padding:28px}
h1{margin:0 0 4px;font-size:28px}table{width:100%;border-collapse:collapse;margin-top:16px}
.net{background:#3DDC84;border:3px solid #111;padding:14px;margin-top:18px;display:flex;justify-content:space-between;font-size:20px;font-weight:800}
.muted{color:#555;font-size:13px}</style></head><body><div class="card">
<h1>${opts.orgName}</h1>
<div class="muted">Payslip — ${MONTHS[opts.month - 1]} ${opts.year}</div>
<div style="margin-top:14px;font-weight:700;font-size:18px">${opts.empName}${opts.designation ? ` · ${opts.designation}` : ""}</div>
<table>
${row("Monthly gross", formatINR(opts.monthlyGross))}
${row(`Earned gross${opts.lopDays ? ` (after ${opts.lopDays} LOP day(s))` : ""}`, formatINR(opts.earnedGross))}
${opts.overtimeAmount ? row("Overtime", formatINR(opts.overtimeAmount)) : ""}
${opts.bonus ? row("Bonus", formatINR(opts.bonus)) : ""}
${opts.reimbursements ? row("Reimbursements", formatINR(opts.reimbursements)) : ""}
${opts.manualDeduction ? row("Deductions", "-" + formatINR(opts.manualDeduction)) : ""}
</table>
<div class="net"><span>Net pay</span><span>${formatINR(opts.netPay)}</span></div>
<p class="muted" style="margin-top:18px">Paysnap computes pay from the inputs and settings you provide and is not a registered tax or compliance service. You remain responsible for statutory compliance.</p>
</div></body></html>`;
}

// Build the payslip, store its URL on the item, and email the employee.
export async function sendPayslipForItem(itemId: string): Promise<void> {
  const item = await prisma.payrollItem.findUnique({
    where: { id: itemId },
    include: { employee: true, run: { include: { org: true } } },
  });
  if (!item) return;

  const url = `/api/runs/${item.runId}/payslips/${item.id}`;
  await prisma.payrollItem.update({ where: { id: item.id }, data: { payslipUrl: url } });

  const base = process.env.NEXTAUTH_URL || "http://localhost:3000";
  await sendEmail({
    to: item.employee.email,
    subject: `Payslip — ${item.run.org.name}`,
    html: payslipHtml({
      orgName: item.run.org.name,
      empName: item.employee.name,
      designation: item.employee.designation,
      month: item.run.month,
      year: item.run.year,
      monthlyGross: item.monthlyGross,
      earnedGross: item.earnedGross,
      overtimeAmount: item.overtimeAmount,
      bonus: item.bonus,
      reimbursements: item.reimbursements,
      manualDeduction: item.manualDeduction,
      lopDays: item.lopDays,
      netPay: item.netPay,
    }) + `<p style="text-align:center"><a href="${base}${url}">View online</a></p>`,
  });
}
