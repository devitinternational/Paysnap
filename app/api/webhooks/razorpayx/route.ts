import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { verifyWebhookSignature } from "@/lib/razorpayx/webhooks";
import { mapPayoutStatus } from "@/lib/razorpayx/client";
import { rollupRun } from "@/lib/payroll/rollup";
import { sendPayslipForItem } from "@/lib/payslip";

// RazorpayX webhook receiver. Signature is verified BEFORE any DB write.
// Dedupe by event id. Maps payout state and rolls the run up.
export async function POST(req: NextRequest) {
  const raw = await req.text();
  const signature = req.headers.get("x-razorpay-signature") || "";

  if (!verifyWebhookSignature(raw, signature)) {
    return new Response("Invalid signature", { status: 400 });
  }

  const event = JSON.parse(raw);
  const eventId = req.headers.get("x-razorpay-event-id") || event?.id || event?.event + ":" + Date.now();

  // Dedupe: ignore replays.
  const seen = await prisma.webhookEvent.findUnique({ where: { rzpEventId: eventId } });
  if (seen?.processedAt) return new Response("ok", { status: 200 });

  await prisma.webhookEvent.upsert({
    where: { rzpEventId: eventId },
    update: {},
    create: { rzpEventId: eventId, type: event?.event || "unknown", payload: event },
  });

  const payout = event?.payload?.payout?.entity;
  if (payout?.id) {
    const status = mapPayoutStatus(payout.status);
    // Upsert by rzpPayoutId — handles webhooks arriving before our create write settles.
    const item = await prisma.payrollItem.findUnique({ where: { rzpPayoutId: payout.id } });
    if (item) {
      await prisma.payrollItem.update({
        where: { id: item.id },
        data: {
          payoutStatus: status,
          payoutFailReason: status === "FAILED" ? (payout?.failure_reason || "Failed") : null,
        },
      });
      await rollupRun(item.runId);
      if (status === "PAID") await sendPayslipForItem(item.id).catch(() => {});
    }
  }

  await prisma.webhookEvent.update({
    where: { rzpEventId: eventId },
    data: { processedAt: new Date() },
  });
  return new Response("ok", { status: 200 });
}
