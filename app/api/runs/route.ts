import { requireOrgId } from "@/lib/session";
import { ok, handleError } from "@/lib/api";
import { prisma } from "@/lib/db";

// Run history.
export async function GET() {
  try {
    const orgId = await requireOrgId();
    const runs = await prisma.payrollRun.findMany({
      where: { orgId },
      orderBy: [{ year: "desc" }, { month: "desc" }],
      include: { items: { include: { employee: true } } },
    });
    return ok(runs);
  } catch (e) {
    return handleError(e);
  }
}
