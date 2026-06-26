import "server-only";
import { prisma } from "@/lib/db";

// Recompute a run's status from its items' payout states.
// All PAID -> PAID. Any terminal failure with some PAID -> PARTIALLY_PAID.
// Otherwise stays PAYING.
export async function rollupRun(runId: string) {
  const items = await prisma.payrollItem.findMany({ where: { runId } });
  const payable = items.filter((i) => i.netPay > 0 && i.payoutStatus !== "PENDING");
  if (payable.length === 0) return;

  const allPaid = payable.every((i) => i.payoutStatus === "PAID");
  const anyTerminalFail = payable.some((i) => ["FAILED", "REVERSED"].includes(i.payoutStatus));
  const stillMoving = payable.some((i) => ["QUEUED", "PROCESSING"].includes(i.payoutStatus));

  let status: "PAYING" | "PAID" | "PARTIALLY_PAID" = "PAYING";
  if (allPaid) status = "PAID";
  else if (!stillMoving && anyTerminalFail) status = "PARTIALLY_PAID";

  await prisma.payrollRun.update({ where: { id: runId }, data: { status } });
}
