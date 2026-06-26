import "server-only";
import type { Organization } from "@prisma/client";
import type { RzpCreds } from "./client";

// Returns RazorpayX creds for an org, or null if not configured (test/demo
// without keys). Callers degrade gracefully: employees save unverified, and
// Pay All blocks with a clear message.
export function orgCreds(org: Organization): RzpCreds | null {
  if (!org.rzpKeyId || !org.rzpKeySecret || !org.rzpAccountNo) return null;
  return {
    keyId: org.rzpKeyId,
    keySecretEnc: org.rzpKeySecret,
    accountNo: org.rzpAccountNo,
  };
}
