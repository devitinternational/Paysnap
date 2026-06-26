import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireOrgId } from "@/lib/session";
import { payslipHtml } from "@/lib/payslip";

// Render the payslip as HTML (printable to PDF from the browser).
export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string; itemId: string } }
) {
  const orgId = await requireOrgId();
  const item = await prisma.payrollItem.findFirst({
    where: { id: params.itemId, runId: params.id, run: { orgId } },
    include: { employee: true, run: { include: { org: true } } },
  });
  if (!item) return new Response("Not found", { status: 404 });

  const html = payslipHtml({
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
  });
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
