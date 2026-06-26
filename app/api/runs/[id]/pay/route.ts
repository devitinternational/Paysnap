import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireOrgId } from "@/lib/session";
import { ok, fail, handleError } from "@/lib/api";
import { orgCreds } from "@/lib/razorpayx/org";
import { createPayout, mapPayoutStatus, RzpError } from "@/lib/razorpayx/client";
import { rollupRun } from "@/lib/payroll/rollup";

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

// Pay All: one idempotent payout per payable item. The idempotency key is
// deterministic (runId:employeeId) so a retry or double-click never double-pays.
export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const orgId = await requireOrgId();
    const run = await prisma.payrollRun.findFirst({
      where: { id: params.id, orgId },
      include: { items: { include: { employee: true } }, org: true },
    });
    if (!run) return fail("Run not found", 404);
    if (run.status === "DRAFT") return fail("Compute the run before paying");
    if (["PAYING", "PAID"].includes(run.status)) return fail("Run already paying or paid");

    const creds = orgCreds(run.org);
    const narration = `Salary ${MONTHS[run.month - 1]} ${run.year}`;

    // Lock the run first so concurrent Pay All clicks bail out.
    await prisma.payrollRun.update({ where: { id: run.id }, data: { status: "PAYING" } });

    for (const item of run.items) {
      if (item.netPay <= 0) continue; // non-positive net pay is blocked
      if (item.payoutStatus === "PAID") continue; // already done
      const emp = item.employee;
      const idempotencyKey = `${run.id}:${emp.id}`;

      // Block if no fund account (employee not payable).
      if (!emp.rzpFundAccountId && creds) {
        await prisma.payrollItem.update({
          where: { id: item.id },
          data: { payoutStatus: "FAILED", payoutFailReason: "No verified fund account" },
        });
        continue;
      }

      try {
        if (creds && emp.rzpFundAccountId) {
          const payout = await createPayout(creds, {
            fundAccountId: emp.rzpFundAccountId,
            amount: item.netPay,
            mode: run.org.payoutMode,
            referenceId: `${run.id}-${emp.id}`,
            narration,
            idempotencyKey,
          });
          await prisma.payrollItem.update({
            where: { id: item.id },
            data: { rzpPayoutId: payout.id, payoutStatus: mapPayoutStatus(payout.status) },
          });
        } else {
          // ponytail: simulation fallback when RazorpayX keys are not configured,
          // so the hero loop is demoable. Use /simulate to drive to PAID.
          await prisma.payrollItem.update({
            where: { id: item.id },
            data: { rzpPayoutId: `sim_${idempotencyKey}`, payoutStatus: "PROCESSING" },
          });
        }
      } catch (e) {
        const reason = e instanceof RzpError ? e.message : "Payout error";
        await prisma.payrollItem.update({
          where: { id: item.id },
          data: { payoutStatus: "FAILED", payoutFailReason: reason },
        });
      }
    }

    await rollupRun(run.id);
    const updated = await prisma.payrollRun.findUnique({
      where: { id: run.id },
      include: { items: { include: { employee: true } } },
    });
    return ok(updated);
  } catch (e) {
    return handleError(e);
  }
}
