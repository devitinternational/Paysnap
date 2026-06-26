import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireOrgId } from "@/lib/session";
import { ok, fail, handleError } from "@/lib/api";
import { orgCreds } from "@/lib/razorpayx/org";
import { createPayout, fetchPayout, mapPayoutStatus, RzpError } from "@/lib/razorpayx/client";
import { rollupRun } from "@/lib/payroll/rollup";

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

// Retry a single failed payout. Uses the SAME idempotency key, so if the
// original actually went through RazorpayX rejects the duplicate (the safety
// we want). Never auto-retry an unknown state: fetch first if a payout id exists.
export async function POST(
  _req: NextRequest,
  { params }: { params: { id: string; itemId: string } }
) {
  try {
    const orgId = await requireOrgId();
    const item = await prisma.payrollItem.findFirst({
      where: { id: params.itemId, runId: params.id, run: { orgId } },
      include: { employee: true, run: { include: { org: true } } },
    });
    if (!item) return fail("Item not found", 404);
    if (item.payoutStatus !== "FAILED") return fail("Only failed payouts can be retried");
    if (item.netPay <= 0) return fail("Net pay is non-positive");

    const creds = orgCreds(item.run.org);
    const emp = item.employee;
    const idempotencyKey = `${item.run.id}:${emp.id}`;

    if (creds && emp.rzpFundAccountId) {
      // If a payout id exists, confirm its real terminal state before re-issuing.
      if (item.rzpPayoutId && !item.rzpPayoutId.startsWith("sim_")) {
        const existing = await fetchPayout(creds, item.rzpPayoutId);
        const mapped = mapPayoutStatus(existing.status);
        if (mapped !== "FAILED") {
          await prisma.payrollItem.update({
            where: { id: item.id },
            data: { payoutStatus: mapped, payoutFailReason: null },
          });
          await rollupRun(item.run.id);
          return ok({ payoutStatus: mapped });
        }
      }
      const payout = await createPayout(creds, {
        fundAccountId: emp.rzpFundAccountId,
        amount: item.netPay,
        mode: item.run.org.payoutMode,
        referenceId: `${item.run.id}-${emp.id}`,
        narration: `Salary ${MONTHS[item.run.month - 1]} ${item.run.year}`,
        idempotencyKey,
      }).catch((e) => {
        throw e instanceof RzpError ? new Error(e.message) : e;
      });
      await prisma.payrollItem.update({
        where: { id: item.id },
        data: { rzpPayoutId: payout.id, payoutStatus: mapPayoutStatus(payout.status), payoutFailReason: null },
      });
    } else {
      // Simulation retry.
      await prisma.payrollItem.update({
        where: { id: item.id },
        data: { rzpPayoutId: `sim_${idempotencyKey}`, payoutStatus: "PROCESSING", payoutFailReason: null },
      });
    }

    await rollupRun(item.run.id);
    const updated = await prisma.payrollItem.findUnique({ where: { id: item.id } });
    return ok(updated);
  } catch (e) {
    return handleError(e);
  }
}
