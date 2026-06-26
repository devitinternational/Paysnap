import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireOrgId } from "@/lib/session";
import { ok, fail, handleError } from "@/lib/api";
import { MAX_GROSS_PAISE } from "@/lib/payroll/validate";

// Update a line item's inputs. Cannot edit once the run is paying/paid.
export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string; itemId: string } }
) {
  try {
    const orgId = await requireOrgId();
    const item = await prisma.payrollItem.findFirst({
      where: { id: params.itemId, runId: params.id, run: { orgId } },
      include: { run: true },
    });
    if (!item) return fail("Item not found", 404);
    if (["PAYING", "PAID"].includes(item.run.status)) return fail("Run is locked");

    const body = await req.json();
    const fields = ["lopDays", "overtimeHours", "bonus", "reimbursements", "manualDeduction"];
    const data: Record<string, number> = {};
    for (const f of fields) if (f in body) data[f] = Number(body[f]) || 0;

    // Keep money/day fields sane and under INT4. ₹1cr cap mirrors salary validation.
    for (const f of ["bonus", "reimbursements", "manualDeduction"]) {
      if (f in data && (data[f] < 0 || data[f] > MAX_GROSS_PAISE)) return fail(`${f} out of range`);
    }
    for (const f of ["lopDays", "overtimeHours"]) {
      if (f in data && (data[f] < 0 || data[f] > 1000)) return fail(`${f} out of range`);
    }

    const updated = await prisma.payrollItem.update({ where: { id: params.itemId }, data });
    return ok(updated);
  } catch (e) {
    return handleError(e);
  }
}
