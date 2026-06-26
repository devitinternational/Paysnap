import { describe, it, expect, beforeAll } from "vitest";
import crypto from "crypto";

beforeAll(() => {
  process.env.RAZORPAYX_WEBHOOK_SECRET = "test_secret";
});

// Import after env is set (module reads secret at call time, so order is safe).
const { verifyWebhookSignature } = await import("../lib/razorpayx/webhooks");

const sign = (body: string) =>
  crypto.createHmac("sha256", "test_secret").update(body).digest("hex");

describe("verifyWebhookSignature", () => {
  it("accepts a valid signature", () => {
    const body = JSON.stringify({ event: "payout.processed" });
    expect(verifyWebhookSignature(body, sign(body))).toBe(true);
  });

  it("rejects a tampered body", () => {
    const body = JSON.stringify({ event: "payout.processed" });
    expect(verifyWebhookSignature(body + "x", sign(body))).toBe(false);
  });

  it("rejects an empty/missing signature", () => {
    expect(verifyWebhookSignature("{}", "")).toBe(false);
  });
});
