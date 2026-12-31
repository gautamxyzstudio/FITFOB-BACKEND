import crypto from "node:crypto";
import {
  finalizeGymMembershipPayment,
} from "../../../utils/razorpay";
import {
  applyRazorpayVerificationWebhook,
} from "../../../utils/razorpay-route-onboarding";

function getRawBody(ctx: any): Buffer | null {
  const requestBody = ctx.request.body as any;
  const rawBody =
    requestBody?.[Symbol.for("unparsedBody")] ??
    (ctx.request as any).rawBody;

  if (!rawBody) return null;
  return Buffer.isBuffer(rawBody)
    ? rawBody
    : Buffer.from(rawBody);
}

function verifyWebhookSignature(
  rawBody: Buffer,
  signature: string,
  secret: string
) {
  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");

  const receivedBuffer = Buffer.from(signature, "utf8");
  const expectedBuffer = Buffer.from(expected, "utf8");

  return (
    receivedBuffer.length === expectedBuffer.length &&
    crypto.timingSafeEqual(receivedBuffer, expectedBuffer)
  );
}

export default {
  async handle(ctx: any) {
    try {
      const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
      if (!secret) {
        strapi.log.error("RAZORPAY_WEBHOOK_SECRET is missing.");
        ctx.status = 500;
        ctx.body = { received: false, message: "Webhook is not configured." };
        return;
      }

      const signature =
        ctx.request.headers["x-razorpay-signature"];

      if (typeof signature !== "string" || !signature) {
        ctx.status = 400;
        ctx.body = { received: false, message: "Missing webhook signature." };
        return;
      }

      const rawBody = getRawBody(ctx);
      if (!rawBody) {
        ctx.status = 400;
        ctx.body = { received: false, message: "Raw webhook body is missing." };
        return;
      }

      if (!verifyWebhookSignature(rawBody, signature, secret)) {
        ctx.status = 401;
        ctx.body = { received: false, message: "Invalid webhook signature." };
        return;
      }

      const payload = JSON.parse(rawBody.toString("utf8"));
      const event = payload.event;

      if (
        typeof event === "string" &&
        (event.startsWith("account.") || event.startsWith("product."))
      ) {
        const account = payload.payload?.account?.entity;
        const product = payload.payload?.product?.entity;
        const result = await applyRazorpayVerificationWebhook({
          event,
          account,
          product,
        });

        ctx.status = 200;
        ctx.body = {
          received: true,
          event,
          ...result,
        };
        return;
      }

      if (event === "transfer.processed" || event === "transfer.failed") {
        const transfer = payload.payload?.transfer?.entity;
        const paymentReference = transfer?.notes?.paymentReference;

        if (!transfer?.id) {
          ctx.status = 400;
          ctx.body = {
            received: false,
            message: "Transfer event is missing its ID.",
          };
          return;
        }

        const membership = paymentReference
          ? await strapi.db
              .query("api::gym-membership.gym-membership")
              .findOne({
                where: { paymentReference },
                select: ["id", "documentId"],
              })
          : await strapi.db
              .query("api::gym-membership.gym-membership")
              .findOne({
                where: { providerTransferId: transfer.id },
                select: ["id", "documentId"],
              });

        if (!membership?.documentId) {
          if (!paymentReference) {
            ctx.status = 200;
            ctx.body = {
              received: true,
              message: "Unrelated transfer event ignored.",
            };
            return;
          }
          throw new Error(
            `Membership for Route transfer reference ${paymentReference} was not found.`
          );
        }

        await (strapi.documents(
          "api::gym-membership.gym-membership" as any
        ) as any).update({
          documentId: membership.documentId,
          data: {
            providerTransferId: transfer.id,
            transferStatus:
              event === "transfer.processed" ? "processed" : "failed",
            transferError:
              event === "transfer.failed"
                ? transfer.error?.description ||
                  transfer.error?.reason ||
                  "Razorpay Route transfer failed."
                : null,
          },
        });

        const commission = await strapi.documents(
          "api::commission-transaction.commission-transaction" as any
        ).findMany({
          filters: {
            gym_membership: { documentId: membership.documentId },
          },
          populate: {
            gym_membership: true,
            payout_settlements: true,
          },
          limit: 1,
        });
        if (commission?.[0]) {
          const transferCreatedAt = Number(transfer.created_at);
          const transaction = commission[0] as any;
          const netAmount = Number(
            transaction.gymPayout ??
              transaction.gym_membership?.gymPayoutSnapshot ??
              0
          );
          const settledAmount = (
            transaction.payout_settlements || []
          ).reduce(
            (total: number, settlement: any) =>
              total + Number(settlement.amount || 0),
            0
          );
          const payoutStatus =
            settledAmount >= netAmount && netAmount > 0
              ? "settled"
              : settledAmount > 0
                ? "partially_settled"
                : event === "transfer.processed"
                  ? "transferred"
                  : "failed";
          await strapi.documents(
            "api::commission-transaction.commission-transaction" as any
          ).update({
            documentId: transaction.documentId,
            data: {
              providerTransferId: transfer.id,
              payoutStatus,
              payoutError:
                event === "transfer.failed"
                  ? transfer.error?.description ||
                    transfer.error?.reason ||
                    "Razorpay Route transfer failed."
                  : null,
              ...(event === "transfer.processed" &&
              Number.isFinite(transferCreatedAt) &&
              transferCreatedAt > 0
                ? {
                    transferredAt: new Date(
                      transferCreatedAt * 1000
                    ).toISOString(),
                  }
                : {}),
            },
          });
        }

        ctx.status = 200;
        ctx.body = {
          received: true,
          transferId: transfer.id,
          transferStatus:
            event === "transfer.processed" ? "processed" : "failed",
        };
        return;
      }

      // A failed attempt does not mean the Razorpay order is terminal.
      if (event === "payment.failed") {
        ctx.status = 200;
        ctx.body = {
          received: true,
          message: "Failed payment attempt acknowledged.",
        };
        return;
      }

      if (event !== "payment.captured") {
        ctx.status = 200;
        ctx.body = { received: true, message: "Event ignored." };
        return;
      }

      const payment = payload.payload?.payment?.entity;
      const paymentId = payment?.id;
      const orderId = payment?.order_id;

      if (!paymentId || !orderId) {
        ctx.status = 400;
        ctx.body = {
          received: false,
          message: "Captured payment is missing payment or order ID.",
        };
        return;
      }

      const result = await finalizeGymMembershipPayment(
        orderId,
        paymentId
      );

      ctx.status = 200;
      ctx.body = {
        received: true,
        success: true,
        ...result,
      };
    } catch (error: any) {
      strapi.log.error("Razorpay webhook processing failed:", error);
      // Non-2xx response allows Razorpay to retry delivery.
      ctx.status = 500;
      ctx.body = {
        received: false,
        message: "Webhook processing failed.",
      };
    }
  },
};
