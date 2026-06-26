import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireOrgId } from "@/lib/session";
import { ok, fail, handleError } from "@/lib/api";
import { computeNetPay } from "@/lib/payroll/computeNetPay";

// Run the engine for every item, persist computed fields, return the run with
// a grand total. Idempotent: safe to re-run after edits.
export async function POST(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const orgId = await requireOrgId();
    const run = await prisma.payrollRun.findFirst({
      where: { id: params.id, orgId },
      include: { items: true, org: true },
    });
    if (!run) return fail("Run not found", 404);
    if (["PAYING", "PAID"].includes(run.status)) return fail("Run is locked");

    const org = run.org;
    let total = 0;

    for (const item of run.items) {
      const r = computeNetPay({
        monthlyGross: item.monthlyGross,
        daysInMonth: item.daysInMonth,
        lopDays: item.lopDays,
        overtimeHours: item.overtimeHours,
        bonus: item.bonus,
        reimbursements: item.reimbursements,
        manualDeduction: item.manualDeduction,
        lopBasis: org.lopBasis,
        weeklyOffs: org.weeklyOffs,
        stdHoursDay: org.stdHoursDay,
        otMultiplier: org.otMultiplier,
        statutoryOn: org.statutoryOn,
      });
      await prisma.payrollItem.update({
        where: { id: item.id },
        data: {
          earnedGross: r.earnedGross,
          overtimeAmount: r.overtimeAmount,
          netPay: r.netPay,
        },
      });
      if (r.payable) total += r.netPay;
    }

    const updated = await prisma.payrollRun.update({
      where: { id: run.id },
      data: { status: "FINALIZED", totalNet: total },
      include: { items: { include: { employee: true } } },
    });
    return ok(updated);
  } catch (e) {
    return handleError(e);
  }
}
