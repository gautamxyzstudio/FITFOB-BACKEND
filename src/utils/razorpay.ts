import Razorpay from "razorpay";
import crypto from "node:crypto";
import {
  calculateDefaultCommissionPaise,
  DEFAULT_COMMISSION_RATE_PERCENT,
  FREE_PROMO_USER_LIMIT,
} from "./membership-pricing";
import { ensureMembershipInvoices } from "./membership-invoices";
import { calculateMembershipTaxBreakdown } from "./membership-tax";

const GYM_MEMBERSHIP_UID =
  "api::gym-membership.gym-membership";
const GYM_PROMOTION_UID =
  "api::gym-promotion.gym-promotion";
const COMMISSION_UID =
  "api::commission-transaction.commission-transaction";

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID!,
  key_secret: process.env.RAZORPAY_KEY_SECRET!,
});

type CreateMembershipOrderParams = {
  clientDocumentId: string;
  contractDocumentId: string;
  planPriceDocumentId: string;
  idempotencyKey: string;
  duration: string;
  durationMonths: number;
  customerPrice: number;
  commissionMode: "default" | "custom";
  customCommission?: number;
  routeAccountId: string;
  payoutVerificationStatus?: string;
  currency: string;
  mock?: boolean;
};

const toPaise = (amount: number) =>
  Math.round(Number(amount) * 100);

const fromPaise = (amount: number) =>
  Number((amount / 100).toFixed(2));

function getMembershipEndDate(startDate: Date, durationMonths: number) {
  const endDate = new Date(startDate);
  endDate.setMonth(endDate.getMonth() + durationMonths);
  return endDate;
}

async function findOneDocument(
  uid: string,
  filters: Record<string, unknown>,
  populate?: Record<string, unknown>
) {
  const records = await (strapi.documents(uid as any) as any).findMany({
    filters,
    ...(populate ? { populate } : {}),
    limit: 1,
  });

  return records?.[0] ?? null;
}

export async function createMembershipOrder(
  params: CreateMembershipOrderParams
) {
  const {
    clientDocumentId,
    contractDocumentId,
    planPriceDocumentId,
    idempotencyKey,
    duration,
    durationMonths,
    customerPrice,
    commissionMode,
    customCommission,
    routeAccountId,
    payoutVerificationStatus = "incomplete",
    currency,
    mock = false,
  } = params;

  if (!idempotencyKey?.trim() || idempotencyKey.length > 128) {
    throw new Error("A valid idempotency key is required.");
  }
  // Keep mock retries isolated from /buy retries while preserving the existing
  // idempotency key format for all real checkout records.
  const storedIdempotencyKey = mock
    ? `mock:${crypto.createHash("sha256").update(idempotencyKey).digest("hex")}`
    : idempotencyKey;

  if (currency !== "INR") {
    throw new Error("Only INR payments are currently supported.");
  }

  if (!Number.isFinite(customerPrice) || customerPrice <= 0) {
    throw new Error("Invalid membership price.");
  }

  if (!Number.isInteger(durationMonths) || durationMonths < 1) {
    throw new Error("Invalid membership duration.");
  }

  if (commissionMode !== "default" && commissionMode !== "custom") {
    throw new Error("Invalid commission mode.");
  }

  const customerPricePaise = toPaise(customerPrice);
  if (!Number.isSafeInteger(customerPricePaise) || customerPricePaise <= 0) {
    throw new Error("Invalid membership price.");
  }

  const commissionPaise =
    commissionMode === "custom"
      ? toPaise(customCommission ?? -1)
      : calculateDefaultCommissionPaise(customerPricePaise);

  const contract = await findOneDocument(
    "api::gym-contract.gym-contract",
    { documentId: contractDocumentId },
    { club_owner: true }
  );
  if (!contract) throw new Error("Gym contract was not found.");

  if (
    !Number.isSafeInteger(commissionPaise) ||
    commissionPaise < 0 ||
    commissionPaise > customerPricePaise
  ) {
    throw new Error("Commission must be between zero and membership price.");
  }

  const scopeLock = [
    clientDocumentId,
    contractDocumentId,
    planPriceDocumentId,
  ].join(":");

  return strapi.db.transaction(async ({ trx }) => {
    // Prevent simultaneous requests creating multiple orders for this purchase scope.
    await trx.raw(
      "SELECT pg_advisory_xact_lock(hashtextextended(?, 0))",
      [`fitfob-membership:${scopeLock}`]
    );

    // Idempotent retry: return the order already created for this key.
    const sameKeyMembership = await findOneDocument(
      GYM_MEMBERSHIP_UID,
      {
        paymentIdempotencyKey: storedIdempotencyKey,
        client_detail: { documentId: clientDocumentId },
        gym_contract: { documentId: contractDocumentId },
        membership_plan_price: { documentId: planPriceDocumentId },
      }
    );

    if (sameKeyMembership) {
      if (sameKeyMembership.providerOrderId) {
        const commissionSnapshot = Number(
          sameKeyMembership.commissionAmountSnapshot
        );
        const payoutSnapshot = Number(
          sameKeyMembership.gymPayoutSnapshot
        );
        if (
          sameKeyMembership.paymentStatus === "pending" &&
          (!sameKeyMembership.paymentReference ||
            !Number.isFinite(commissionSnapshot) ||
            !Number.isFinite(payoutSnapshot))
        ) {
          throw new Error(
            "This checkout predates split payouts and requires support before it can be resumed."
          );
        }

        return {
          reused: true,
          mock,
          membershipDocumentId: sameKeyMembership.documentId,
          razorpayOrderId: mock ? undefined : sameKeyMembership.providerOrderId,
          mockOrderId: mock ? sameKeyMembership.providerOrderId : undefined,
          ...(!mock ? { keyId: process.env.RAZORPAY_KEY_ID } : {}),
          amount: toPaise(Number(sameKeyMembership.customerPriceSnapshot)),
          commissionAmount: Number.isFinite(commissionSnapshot)
            ? toPaise(commissionSnapshot)
            : null,
          gymPayout: Number.isFinite(payoutSnapshot)
            ? toPaise(payoutSnapshot)
            : null,
          promotionApplied: Boolean(sameKeyMembership.promotionApplied),
          currency: sameKeyMembership.currency,
          paymentStatus: sameKeyMembership.paymentStatus,
          membershipStatus: sameKeyMembership.membershipStatus,
        };
      }

      throw new Error(
        "This checkout is already being processed. Please retry shortly."
      );
    }

    const conflictingKeyMembership = await findOneDocument(
      GYM_MEMBERSHIP_UID,
      { paymentIdempotencyKey: storedIdempotencyKey }
    );

    if (conflictingKeyMembership) {
      throw new Error(
        "This idempotency key has already been used for a different checkout. Use a new key."
      );
    }

    const activeMembership = await findOneDocument(
      GYM_MEMBERSHIP_UID,
      {
        client_detail: { documentId: clientDocumentId },
        gym_contract: { documentId: contractDocumentId },
        membership_plan_price: { documentId: planPriceDocumentId },
        membershipStatus: "active",
        paymentStatus: "paid",
      }
    );

    if (activeMembership) {
      throw new Error(
        "You already have an active membership for this plan."
      );
    }

    const pendingMembership = await findOneDocument(
      GYM_MEMBERSHIP_UID,
      {
        client_detail: { documentId: clientDocumentId },
        gym_contract: { documentId: contractDocumentId },
        membership_plan_price: { documentId: planPriceDocumentId },
        membershipStatus: "pending",
        paymentStatus: "pending",
      }
    );

    if (pendingMembership) {
      // Never create a second order while the first order may still be paid.
      // Reuse the same key above; a different key receives a conflict.
      throw new Error(
        "You already have a pending payment for this plan. Continue with the existing payment."
      );
    }

    // Reserve an eligible zero-commission promotion atomically.
    const promotions = await (strapi.documents(GYM_PROMOTION_UID) as any)
      .findMany({
        filters: {
          gym_contract: { documentId: contractDocumentId },
          promotionType: "zero_commission",
          isActive: true,
        },
        sort: { createdAt: "asc" },
      });

    const now = new Date();
    let selectedPromotion: any = null;

    for (const promotion of promotions) {
      if (promotion.startDate && new Date(promotion.startDate) > now) {
        continue;
      }
      if (promotion.endDate && new Date(promotion.endDate) < now) {
        continue;
      }

      const promotionLimit = Math.min(
        Number(promotion.userLimit || 0),
        FREE_PROMO_USER_LIMIT
      );
      if (promotionLimit <= 0) {
        continue;
      }

      await trx.raw(
        "SELECT pg_advisory_xact_lock(hashtextextended(?, 0))",
        [`fitfob-promo-client:${contractDocumentId}:${clientDocumentId}`]
      );

      const existingClientRedemption = await findOneDocument(
        GYM_MEMBERSHIP_UID,
        {
          client_detail: { documentId: clientDocumentId },
          gym_contract: { documentId: contractDocumentId },
          promotionApplied: true,
        }
      );
      const legacyClientRedemption = existingClientRedemption
        ? null
        : await findOneDocument(COMMISSION_UID, {
          gym_contract: { documentId: contractDocumentId },
            gym_membership: {
              client_detail: { documentId: clientDocumentId },
            },
            promotionApplied: true,
          });

      if (existingClientRedemption || legacyClientRedemption) {
        continue;
      }

      const reserved = await trx("gym_promotions")
        .where({ id: promotion.id, is_active: true })
        .whereRaw(
          "COALESCE(used_user_count, 0) + COALESCE(reserved_user_count, 0) < ?",
          [promotionLimit]
        )
        .update({
          reserved_user_count: trx.raw(
            "COALESCE(reserved_user_count, 0) + 1"
          ),
          updated_at: new Date(),
        });

      if (reserved) {
        selectedPromotion = promotion;
        break;
      }
    }

    const finalCommissionPaise = selectedPromotion ? 0 : commissionPaise;
    const finalCommissionMode = selectedPromotion
      ? "promotion"
      : commissionMode;
    const gymPayoutBeforeGstPaise = customerPricePaise - finalCommissionPaise;
    const ownerGstNumber = String(contract.club_owner?.gstNumber || "").trim();
    const taxBreakdown = calculateMembershipTaxBreakdown({
      gymPayoutBeforeGstPaise,
      fitfobCommissionPaise: finalCommissionPaise,
      gymGstRegistered: Boolean(ownerGstNumber),
    });
    const gymPayoutPaise = Math.round(taxBreakdown.gymPayout * 100);

    const normalizedRouteAccountId = routeAccountId.trim();
    if (!mock && !normalizedRouteAccountId) {
      throw new Error(
        "No Razorpay Route linked-account ID is configured for this gym."
      );
    }
    if (
      !mock &&
      !/^acc_[A-Za-z0-9]+$/.test(normalizedRouteAccountId)
    ) {
      throw new Error(
        "The configured Razorpay Route linked-account ID is invalid; expected an acc_ ID."
      );
    }
    if (!mock && payoutVerificationStatus !== "payout_ready") {
      throw new Error(
        "This gym's payout account is not payout ready for Razorpay Route transfers."
      );
    }

    const internalReference = crypto.randomUUID();
    const order = mock ? { id: `mock_${internalReference}` } : await razorpay.orders.create({
      amount: customerPricePaise,
      currency,
      partial_payment: false,
      receipt: `fitfob_${internalReference}`.slice(0, 40),
      notes: {
        internalReference,
        clientDocumentId,
        contractDocumentId,
        planPriceDocumentId,
        promotionDocumentId: selectedPromotion?.documentId || "",
        promotionId: selectedPromotion?.id ? String(selectedPromotion.id) : "",
        commissionMode: finalCommissionMode,
        commissionPaise: String(finalCommissionPaise),
        gymPayoutPaise: String(gymPayoutPaise),
      },
      transfers: [
        {
          account: normalizedRouteAccountId,
          amount: gymPayoutPaise,
          currency,
          notes: {
            paymentReference: internalReference,
            contractDocumentId,
          },
          linked_account_notes: ["contractDocumentId"],
        },
      ],
    });

    const membership = await (strapi.documents(GYM_MEMBERSHIP_UID) as any)
      .create({
        data: {
          client_detail: {
            connect: [{ documentId: clientDocumentId }],
          },
          gym_contract: {
            connect: [{ documentId: contractDocumentId }],
          },
          membership_plan_price: {
            connect: [{ documentId: planPriceDocumentId }],
          },
          ...(selectedPromotion
            ? {
                gym_promotion: {
                  connect: [{ documentId: selectedPromotion.documentId }],
                },
              }
            : {}),
          duration,
          durationMonths,
          customerPriceSnapshot: fromPaise(customerPricePaise),
          commissionModeSnapshot: finalCommissionMode,
          commissionRateSnapshot: selectedPromotion
            ? 0
            : commissionMode === "default"
              ? DEFAULT_COMMISSION_RATE_PERCENT
              : null,
          commissionAmountSnapshot: fromPaise(finalCommissionPaise),
          gymGstRegisteredSnapshot: taxBreakdown.gymGstRegistered,
          gymGstRateSnapshot: taxBreakdown.gymGstRate,
          gymGstAmountSnapshot: taxBreakdown.gymGstAmount,
          gymCgstAmountSnapshot: taxBreakdown.gymCgstAmount,
          gymSgstAmountSnapshot: taxBreakdown.gymSgstAmount,
          gymPayoutBeforeGstSnapshot: taxBreakdown.gymPayoutBeforeGst,
          gymPayoutSnapshot: fromPaise(gymPayoutPaise),
          fitfobGstRateSnapshot: taxBreakdown.fitfobGstRate,
          fitfobGstAmountSnapshot: taxBreakdown.fitfobGstAmount,
          fitfobCgstAmountSnapshot: taxBreakdown.fitfobCgstAmount,
          fitfobSgstAmountSnapshot: taxBreakdown.fitfobSgstAmount,
          fitfobNetEarningsSnapshot: taxBreakdown.fitfobNetEarnings,
          gymGstNumberSnapshot: ownerGstNumber || null,
          promotionApplied: Boolean(selectedPromotion),
          currency,
          membershipStatus: "pending",
          paymentStatus: "pending",
          paymentProvider: mock ? "mock" : "razorpay",
          providerOrderId: order.id,
          paymentReference: internalReference,
          transferStatus: "pending",
          paymentIdempotencyKey: storedIdempotencyKey,
        },
      });

    return {
      reused: false,
      mock,
      membershipDocumentId: membership.documentId,
      ...(mock ? { mockOrderId: order.id } : { razorpayOrderId: order.id, keyId: process.env.RAZORPAY_KEY_ID }),
      amount: customerPricePaise,
      commissionAmount: finalCommissionPaise,
      gymPayout: gymPayoutPaise,
      promotionApplied: Boolean(selectedPromotion),
      currency,
      paymentStatus: "pending",
      membershipStatus: "pending",
    };
  });
}

export async function verifyRazorpayPayment(
  razorpayOrderId: string,
  razorpayPaymentId: string
) {
  const payment = await razorpay.payments.fetch(razorpayPaymentId);

  if (payment.order_id !== razorpayOrderId) {
    throw new Error("Payment does not belong to this Razorpay order.");
  }
  if (payment.status !== "captured" || payment.captured !== true) {
    throw new Error("Payment has not been captured.");
  }

  return payment;
}

export async function finalizeGymMembershipPayment(
  razorpayOrderId: string,
  razorpayPaymentId: string
) {
  // Verify against Razorpay directly; never trust client-supplied status.
  const payment = await verifyRazorpayPayment(
    razorpayOrderId,
    razorpayPaymentId
  );

  return strapi.db.transaction(async ({ trx }) => {
    const membership = await findOneDocument(
      GYM_MEMBERSHIP_UID,
      { providerOrderId: razorpayOrderId },
      {
        gym_contract: { populate: { club_owner: true } },
        membership_plan_price: true,
        client_detail: true,
        gym_promotion: true,
      }
    );

    if (!membership) {
      throw new Error("Membership order was not found.");
    }

    await trx.raw(
      "SELECT pg_advisory_xact_lock(?)",
      [Number(membership.id)]
    );

    const current = await (strapi.documents(GYM_MEMBERSHIP_UID) as any)
      .findOne({
        documentId: membership.documentId,
        populate: {
          gym_contract: { populate: { club_owner: true } },
          membership_plan_price: true,
          client_detail: true,
          gym_promotion: true,
        },
      });

    if (!current) {
      throw new Error("Membership was not found.");
    }

    if (
      current.paymentStatus === "paid" &&
      current.membershipStatus === "active"
    ) {
      await ensureMembershipInvoices(
        current,
        current.membershipId || `MEM-${current.documentId}`,
        current.paidAt ? new Date(current.paidAt) : new Date(Number(payment.created_at) * 1000),
        Number(current.customerPriceSnapshot)
      );
      return {
        alreadyProcessed: true,
        membershipDocumentId: current.documentId,
        paymentStatus: "paid",
        membershipStatus: "active",
        transferStatus: current.transferStatus || "pending",
        gymPayout: toPaise(Number(current.gymPayoutSnapshot)),
      };
    }

    if (current.membershipStatus !== "pending") {
      // Captured payment for a cancelled/non-pending record requires manual
      // reconciliation/refund. Do not activate it.
      throw new Error(
        "Payment was captured for a non-pending membership. Reconciliation is required."
      );
    }

    if (current.paymentStatus !== "pending") {
      throw new Error("Membership payment is not in a payable state.");
    }

    const expectedAmount = toPaise(
      Number(current.customerPriceSnapshot)
    );

    if (Number(payment.amount) !== expectedAmount) {
      throw new Error("Captured payment amount does not match.");
    }
    if (payment.currency !== current.currency) {
      throw new Error("Captured payment currency does not match.");
    }
    if (payment.order_id !== current.providerOrderId) {
      throw new Error("Razorpay order ID does not match.");
    }
    if (
      current.providerPaymentId &&
      current.providerPaymentId !== razorpayPaymentId
    ) {
      throw new Error(
        "A different payment is already associated with this membership."
      );
    }

    const paidAt = new Date(Number(payment.created_at) * 1000);
    const endDate = getMembershipEndDate(
      paidAt,
      Number(current.durationMonths)
    );
    const contract = current.gym_contract;
    const selectedPromotion = current.gym_promotion;
    const promotionApplied = Boolean(current.promotionApplied);
    const customerPrice = Number(current.customerPriceSnapshot);
    const commissionAmount = Number(current.commissionAmountSnapshot);
    const gymPayout = Number(current.gymPayoutSnapshot);
    const commissionMode = current.commissionModeSnapshot;

    if (
      !Number.isFinite(customerPrice) ||
      !Number.isFinite(commissionAmount) ||
      !Number.isFinite(gymPayout) ||
      Math.abs(
        customerPrice - commissionAmount -
          Number(current.gymPayoutBeforeGstSnapshot ?? gymPayout)
      ) > 0.01 ||
      Math.abs(
        Number(current.gymPayoutBeforeGstSnapshot ?? gymPayout) -
          Number(current.gymGstAmountSnapshot || 0) - gymPayout
      ) > 0.01
    ) {
      throw new Error("Stored membership split is invalid.");
    }

    if (promotionApplied && selectedPromotion?.id) {
      const promotionUpdated = await trx("gym_promotions")
        .where({ id: selectedPromotion.id })
        .update({
          reserved_user_count: trx.raw(
            "GREATEST(COALESCE(reserved_user_count, 0) - 1, 0)"
          ),
          used_user_count: trx.raw(
            "COALESCE(used_user_count, 0) + 1"
          ),
          updated_at: new Date(),
        });

      if (!promotionUpdated) {
        throw new Error("Reserved zero-commission promotion was not found.");
      }
    }

    const membershipId = current.membershipId || `MEM-${Date.now()}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;

    // Update gym membership to active and paid
    await (strapi.documents(GYM_MEMBERSHIP_UID) as any).update({
      documentId: current.documentId,
      data: {
        membershipId,
        membershipStatus: "active",
        paymentStatus: "paid",
        startDate: paidAt.toISOString().slice(0, 10),
        endDate: endDate.toISOString().slice(0, 10),
        paidAt: paidAt.toISOString(),
        providerPaymentId: razorpayPaymentId,
      },
    });

    // Check if commission transaction already exists for this membership
    const existingCommission = await findOneDocument(
      COMMISSION_UID,
      { gym_membership: { documentId: current.documentId } }
    );

    if (!existingCommission && contract?.documentId) {
      const promoDocId =
        selectedPromotion?.document_id || selectedPromotion?.documentId;

      const durationMap: Record<string, string> = {
        monthly: "Monthly",
        six_months: "6 Months",
        twelve_months: "12 Months",
      };
      const durationLabel =
        durationMap[current.duration] || current.duration || "Gym";
      const notes = `This commission entry is created for ${durationLabel} membership purchased.`;

      await (strapi.documents(COMMISSION_UID) as any).create({
        data: {
          gym_membership: {
            connect: [{ documentId: current.documentId }],
          },
          gym_contract: {
            connect: [{ documentId: contract.documentId }],
          },
          ...(promoDocId && promotionApplied
            ? {
                gym_promotion: {
                  connect: [{ documentId: promoDocId }],
                },
              }
            : {}),
          commissionMode,
          commissionRate: current.commissionRateSnapshot,
          customerPrice,
          commissionAmount,
          gymPayout,
          gymGstRegistered: current.gymGstRegisteredSnapshot,
          gymGstRate: current.gymGstRateSnapshot,
          gymGstAmount: current.gymGstAmountSnapshot,
          gymCgstAmount: current.gymCgstAmountSnapshot,
          gymSgstAmount: current.gymSgstAmountSnapshot,
          gymPayoutBeforeGst: current.gymPayoutBeforeGstSnapshot,
          fitfobGstRate: current.fitfobGstRateSnapshot,
          fitfobGstAmount: current.fitfobGstAmountSnapshot,
          fitfobCgstAmount: current.fitfobCgstAmountSnapshot,
          fitfobSgstAmount: current.fitfobSgstAmountSnapshot,
          fitfobNetEarnings: current.fitfobNetEarningsSnapshot,
          currency: current.currency || "INR",
          promotionApplied,
          transactionStatus: "pending",
          paymentStatus: "paid",
          capturedAt: paidAt.toISOString(),
          providerOrderId: current.providerOrderId,
          providerPaymentId: razorpayPaymentId,
          payoutStatus:
            current.transferStatus === "processed"
              ? "transferred"
              : current.transferStatus === "failed"
                ? "failed"
                : "pending",
          ...(current.providerTransferId
            ? { providerTransferId: current.providerTransferId }
            : {}),
          notes,
        },
      });
    } else if (existingCommission) {
      await (strapi.documents(COMMISSION_UID) as any).update({
        documentId: existingCommission.documentId,
        data: {
          gymGstRegistered: current.gymGstRegisteredSnapshot,
          gymGstRate: current.gymGstRateSnapshot,
          gymGstAmount: current.gymGstAmountSnapshot,
          gymCgstAmount: current.gymCgstAmountSnapshot,
          gymSgstAmount: current.gymSgstAmountSnapshot,
          gymPayoutBeforeGst: current.gymPayoutBeforeGstSnapshot,
          fitfobGstRate: current.fitfobGstRateSnapshot,
          fitfobGstAmount: current.fitfobGstAmountSnapshot,
          fitfobCgstAmount: current.fitfobCgstAmountSnapshot,
          fitfobSgstAmount: current.fitfobSgstAmountSnapshot,
          fitfobNetEarnings: current.fitfobNetEarningsSnapshot,
          paymentStatus: "paid",
          capturedAt: paidAt.toISOString(),
          providerOrderId: current.providerOrderId,
          providerPaymentId: razorpayPaymentId,
          payoutStatus:
            current.transferStatus === "processed"
              ? "transferred"
              : current.transferStatus === "failed"
                ? "failed"
                : existingCommission.payoutStatus || "pending",
          ...(current.providerTransferId
            ? { providerTransferId: current.providerTransferId }
            : {}),
        },
      });
    }

    await ensureMembershipInvoices(
      current,
      membershipId,
      paidAt,
      customerPrice
    );

    // Log client activity for successful membership purchase
    try {
      const clientDocId =
        current.client_detail?.documentId || current.client_detail?.id;
      if (clientDocId) {
        const unifiedService: any = strapi.service(
          "api::activity-log.activity-log"
        );
        if (unifiedService?.createActivityLog) {
          const durationLabel =
            current.duration === "monthly"
              ? "Monthly"
              : current.duration === "six_months"
                ? "6 Months"
                : current.duration === "twelve_months"
                  ? "12 Months"
                  : current.duration || "";
          await unifiedService.createActivityLog({
            actorType: "client",
            actorId: clientDocId,
            entityName: "gym-membership",
            entityId: current.documentId,
            actionType: "buyMembership",
            description: `Client purchased a ${durationLabel} membership.`.trim(),
          });
        }
      }
    } catch (logErr) {
      strapi.log.warn(
        "[finalizeGymMembershipPayment] Activity logging failed:",
        logErr
      );
    }

    return {
      alreadyProcessed: false,
      membershipDocumentId: current.documentId,
      paymentId: razorpayPaymentId,
      paymentStatus: "paid",
      membershipStatus: "active",
      transferStatus: current.transferStatus || "pending",
      gymPayout: toPaise(gymPayout),
    };
  });
}

export { razorpay };
