import "server-only";
import { decrypt } from "@/lib/crypto";

// Server-only RazorpayX wrapper. The key secret never reaches the browser.
// Test mode: use test key_id/key_secret; a dummy balance funds payouts.

const BASE = "https://api.razorpay.com/v1";

export interface RzpCreds {
  keyId: string;
  keySecretEnc: string; // encrypted at rest
  accountNo: string;
}

function authHeader(keyId: string, keySecret: string): string {
  return "Basic " + Buffer.from(`${keyId}:${keySecret}`).toString("base64");
}

async function call<T>(
  creds: RzpCreds,
  path: string,
  opts: { method: string; body?: unknown; idempotencyKey?: string }
): Promise<T> {
  const secret = decrypt(creds.keySecretEnc);
  const headers: Record<string, string> = {
    Authorization: authHeader(creds.keyId, secret),
    "Content-Type": "application/json",
  };
  if (opts.idempotencyKey) headers["X-Payout-Idempotency"] = opts.idempotencyKey;

  const res = await fetch(`${BASE}${path}`, {
    method: opts.method,
    headers,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = json?.error?.description || res.statusText;
    throw new RzpError(msg, res.status, json);
  }
  return json as T;
}

export class RzpError extends Error {
  constructor(message: string, public status: number, public body: unknown) {
    super(message);
    this.name = "RzpError";
  }
}

export async function createContact(
  creds: RzpCreds,
  data: { name: string; email: string; contact?: string }
): Promise<{ id: string }> {
  return call(creds, "/contacts", {
    method: "POST",
    body: { ...data, type: "employee" },
  });
}

export async function createFundAccount(
  creds: RzpCreds,
  data:
    | { contactId: string; type: "bank"; name: string; ifsc: string; accountNumber: string }
    | { contactId: string; type: "vpa"; address: string }
): Promise<{ id: string }> {
  const body =
    data.type === "bank"
      ? {
          contact_id: data.contactId,
          account_type: "bank_account",
          bank_account: {
            name: data.name,
            ifsc: data.ifsc,
            account_number: data.accountNumber,
          },
        }
      : {
          contact_id: data.contactId,
          account_type: "vpa",
          vpa: { address: data.address },
        };
  return call(creds, "/fund_accounts", { method: "POST", body });
}

export interface PayoutResponse {
  id: string;
  status: string; // queued | pending | processing | processed | rejected | cancelled | reversed | failed
}

export async function createPayout(
  creds: RzpCreds,
  data: {
    fundAccountId: string;
    amount: number; // paise
    mode: string; // IMPS | NEFT | UPI
    referenceId: string;
    narration: string;
    idempotencyKey: string;
  }
): Promise<PayoutResponse> {
  return call(creds, "/payouts", {
    method: "POST",
    idempotencyKey: data.idempotencyKey,
    body: {
      account_number: creds.accountNo,
      fund_account_id: data.fundAccountId,
      amount: data.amount,
      currency: "INR",
      mode: data.mode,
      purpose: "salary",
      queue_if_low_balance: true,
      reference_id: data.referenceId,
      narration: data.narration.slice(0, 30), // RazorpayX narration limit
    },
  });
}

export async function fetchPayout(
  creds: RzpCreds,
  payoutId: string
): Promise<PayoutResponse> {
  return call(creds, `/payouts/${payoutId}`, { method: "GET" });
}

// Map RazorpayX payout status -> our PayoutStatus enum.
export function mapPayoutStatus(rzp: string): "QUEUED" | "PROCESSING" | "PAID" | "FAILED" | "REVERSED" {
  switch (rzp) {
    case "queued":
      return "QUEUED";
    case "pending":
    case "processing":
      return "PROCESSING";
    case "processed":
      return "PAID";
    case "reversed":
      return "REVERSED";
    case "rejected":
    case "cancelled":
    case "failed":
    default:
      return "FAILED";
  }
}
