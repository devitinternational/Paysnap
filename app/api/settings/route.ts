import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireOrgId } from "@/lib/session";
import { ok, handleError } from "@/lib/api";
import { encrypt } from "@/lib/crypto";

// Read org settings. Never return the decrypted secret; just whether it is set.
export async function GET() {
  try {
    const orgId = await requireOrgId();
    const org = await prisma.organization.findUniqueOrThrow({ where: { id: orgId } });
    const { rzpKeySecret, ...rest } = org;
    return ok({ ...rest, rzpKeySecretSet: !!rzpKeySecret });
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const orgId = await requireOrgId();
    const body = await req.json();
    const data: Record<string, unknown> = {};

    for (const k of ["name", "rzpKeyId", "rzpAccountNo", "payoutMode"]) {
      if (k in body && body[k] !== undefined) data[k] = body[k];
    }
    if ("lopBasis" in body) data.lopBasis = body.lopBasis;
    if ("stdHoursDay" in body) data.stdHoursDay = Number(body.stdHoursDay);
    if ("weeklyOffs" in body) data.weeklyOffs = Number(body.weeklyOffs);
    if ("otMultiplier" in body) data.otMultiplier = Number(body.otMultiplier);
    if ("statutoryOn" in body) data.statutoryOn = !!body.statutoryOn;

    // Encrypt the RazorpayX secret at rest. Only set when a non-empty value is sent.
    if (body.rzpKeySecret) data.rzpKeySecret = encrypt(String(body.rzpKeySecret));

    const org = await prisma.organization.update({ where: { id: orgId }, data });
    const { rzpKeySecret, ...rest } = org;
    return ok({ ...rest, rzpKeySecretSet: !!rzpKeySecret });
  } catch (e) {
    return handleError(e);
  }
}
