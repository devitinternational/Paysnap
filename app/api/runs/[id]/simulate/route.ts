import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireOrgId } from "@/lib/session";
import { ok, fail, handleError } from "@/lib/api";
import { rollupRun } from "@/lib/payroll/rollup";
import { sendPayslipForItem } from "@/lib/payslip";

// Dev helper: drive simulated payouts (sim_*) to a terminal state, mimicking
// what webhooks do in production. Body: { result: "paid" | "failed" }.
// ponytail: demo-only shortcut; real flows use the RazorpayX webhook receiver.
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const orgId = await requireOrgId();
    const run = await prisma.payrollRun.findFirst({
      where: { id: params.id, orgId },
      include: { items: true },
    });
    if (!run) return fail("Run not found", 404);

    const body = await req.json().catch(() => ({}));
    const result = body?.result === "failed" ? "FAILED" : "PAID";

    for (const item of run.items) {
      if (item.payoutStatus !== "PROCESSING") continue;
      if (!item.rzpPayoutId?.startsWith("sim_")) continue;
      await prisma.payrollItem.update({
        where: { id: item.id },
        data: {
          payoutStatus: result,
          payoutFailReason: result === "FAILED" ? "Simulated failure" : null,
        },
      });
      if (result === "PAID") await sendPayslipForItem(item.id).catch(() => {});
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
