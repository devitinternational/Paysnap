import "server-only";
import { prisma } from "@/lib/db";
import { daysInMonth } from "./computeNetPay";

// Get or lazily create the monthly run for an org, with one PayrollItem per
// active employee (net pay defaults to full salary until computed).
export async function getOrCreateRun(orgId: string, month: number, year: number) {
  let run = await prisma.payrollRun.findUnique({
    where: { orgId_month_year: { orgId, month, year } },
    include: { items: { include: { employee: true } } },
  });

  if (!run) {
    run = await prisma.payrollRun.create({
      data: { orgId, month, year },
      include: { items: { include: { employee: true } } },
    });
  }

  // Sync items with current active employees (add rows for anyone missing).
  const active = await prisma.employee.findMany({ where: { orgId, status: "ACTIVE" } });
  const existingIds = new Set(run.items.map((i) => i.employeeId));
  const dim = daysInMonth(month, year);
  const missing = active.filter((e) => !existingIds.has(e.id));

  if (missing.length) {
    await prisma.payrollItem.createMany({
      data: missing.map((e) => ({
        runId: run!.id,
        employeeId: e.id,
        monthlyGross: e.monthlyGross,
        daysInMonth: dim,
        netPay: e.monthlyGross, // default full attendance
        earnedGross: e.monthlyGross,
      })),
    });
    run = await prisma.payrollRun.findUnique({
      where: { id: run.id },
      include: { items: { include: { employee: true } } },
    });
  }

  return run!;
}
