import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

// Resolve the caller's orgId from the session. Throws if unauthenticated.
// Every API route uses this and filters by orgId — no cross-org reads, ever.
export async function requireOrgId(): Promise<string> {
  const session = await getServerSession(authOptions);
  const orgId = (session?.user as any)?.orgId as string | undefined;
  if (!orgId) throw new UnauthorizedError();
  return orgId;
}

export class UnauthorizedError extends Error {
  constructor() {
    super("Unauthorized");
    this.name = "UnauthorizedError";
  }
}
