import { NextRequest } from "next/server";
import { requireOrgId } from "@/lib/session";
import { ok, handleError } from "@/lib/api";
import { getOrCreateRun } from "@/lib/payroll/run";

export async function GET(
  _req: NextRequest,
  { params }: { params: { month: string; year: string } }
) {
  try {
    const orgId = await requireOrgId();
    const run = await getOrCreateRun(orgId, Number(params.month), Number(params.year));
    return ok(run);
  } catch (e) {
    return handleError(e);
  }
}
