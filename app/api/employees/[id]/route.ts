import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireOrgId } from "@/lib/session";
import { ok, fail, handleError } from "@/lib/api";
import { validateGross } from "@/lib/payroll/validate";

// Scope the employee to the caller's org before any mutation.
async function ownedEmployee(orgId: string, id: string) {
  const emp = await prisma.employee.findFirst({ where: { id, orgId } });
  if (!emp) throw new Error("Employee not found");
  return emp;
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const orgId = await requireOrgId();
    await ownedEmployee(orgId, params.id);
    const body = await req.json();
    const allowed = ["name", "email", "phone", "designation", "monthlyGross", "bankAccount", "bankIfsc", "upiVpa", "status"];
    const data: Record<string, unknown> = {};
    for (const k of allowed) if (k in body) data[k] = body[k];
    if ("monthlyGross" in data) {
      data.monthlyGross = Number(data.monthlyGross);
      const err = validateGross(data.monthlyGross);
      if (err) return fail(err);
    }
    const updated = await prisma.employee.update({ where: { id: params.id }, data });
    return ok(updated);
  } catch (e) {
    return handleError(e);
  }
}

// Soft delete = deactivate.
export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const orgId = await requireOrgId();
    await ownedEmployee(orgId, params.id);
    const updated = await prisma.employee.update({
      where: { id: params.id },
      data: { status: "INACTIVE" },
    });
    return ok(updated);
  } catch (e) {
    return handleError(e);
  }
}
