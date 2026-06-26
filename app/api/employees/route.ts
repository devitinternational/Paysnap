import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireOrgId } from "@/lib/session";
import { ok, fail, handleError } from "@/lib/api";
import { orgCreds } from "@/lib/razorpayx/org";
import { createContact, createFundAccount } from "@/lib/razorpayx/client";
import { validateGross } from "@/lib/payroll/validate";

export async function GET() {
  try {
    const orgId = await requireOrgId();
    const employees = await prisma.employee.findMany({
      where: { orgId },
      orderBy: { createdAt: "asc" },
    });
    return ok(employees);
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: NextRequest) {
  try {
    const orgId = await requireOrgId();
    const body = await req.json();
    const { name, email, phone, designation, monthlyGross, bankAccount, bankIfsc, upiVpa } = body;

    if (!name || !email || !monthlyGross) return fail("name, email, monthlyGross required");
    if (!bankAccount && !upiVpa) return fail("Provide either bank account or UPI");
    const grossErr = validateGross(monthlyGross);
    if (grossErr) return fail(grossErr);

    // Create RazorpayX Contact + Fund Account if creds configured.
    const org = await prisma.organization.findUniqueOrThrow({ where: { id: orgId } });
    const creds = orgCreds(org);
    let rzpContactId: string | null = null;
    let rzpFundAccountId: string | null = null;

    if (creds) {
      const contact = await createContact(creds, { name, email, contact: phone });
      rzpContactId = contact.id;
      const fund = bankAccount
        ? await createFundAccount(creds, { contactId: contact.id, type: "bank", name, ifsc: bankIfsc, accountNumber: bankAccount })
        : await createFundAccount(creds, { contactId: contact.id, type: "vpa", address: upiVpa });
      rzpFundAccountId = fund.id;
    }

    const employee = await prisma.employee.create({
      data: {
        orgId, name, email, phone, designation,
        monthlyGross: Number(monthlyGross),
        bankAccount, bankIfsc, upiVpa,
        rzpContactId, rzpFundAccountId,
      },
    });
    return ok(employee, 201);
  } catch (e) {
    return handleError(e);
  }
}
