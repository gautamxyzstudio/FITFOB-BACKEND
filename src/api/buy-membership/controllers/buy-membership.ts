const CONTRACT_PLAN_RATE_UID =
  "api::gym-contract-plan-rate.gym-contract-plan-rate";
const CLIENT_TABLE = "client_details";
const CLIENT_USER_LINK_TABLE = "up_users_client_detail_lnk";

import { createMembershipOrder } from "../../../utils/razorpay";

function dateOnly(value?: string | Date | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

function isContractOutsideDateRange(
  startDate?: string | Date | null,
  endDate?: string | Date | null
) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const start = dateOnly(startDate);
  const end = dateOnly(endDate);

  if (start) {
    start.setHours(0, 0, 0, 0);
    if (today < start) return true;
  }
  if (end) {
    end.setHours(23, 59, 59, 999);
    if (today > end) return true;
  }
  return false;
}

async function findClientByUserId(userId: number) {
  return strapi.db.connection(`${CLIENT_TABLE} as c`)
    .join(
      `${CLIENT_USER_LINK_TABLE} as l`,
      "l.client_detail_id",
      "c.id"
    )
    .where("l.user_id", userId)
    .select(
      "c.id",
      "c.document_id",
      "c.client_id",
      "c.name",
      "c.email"
    )
    .first();
}

export default {
  async buy(ctx: any) {
    if (process.env.ENABLE_MOCK_RAZORPAY_ROUTE === "true") {
      ctx.status = 403;
      ctx.body = {
        success: false,
        message:
          "Real membership checkout is disabled while mock Razorpay Route onboarding is enabled. Use the mock checkout endpoint.",
      };
      return;
    }
    return checkout(ctx, false);
  },
  async mockBuy(ctx: any) {
    if (process.env.NODE_ENV === "production" || process.env.ENABLE_MOCK_MEMBERSHIP_PAYMENTS !== "true") {
      ctx.status = 403;
      ctx.body = { success: false, message: "Mock membership checkout is disabled. Enable it only in a non-production environment." };
      return;
    }
    return checkout(ctx, true);
  },
};

async function checkout(ctx: any, mock: boolean) {
    try {
      const user = ctx.state.user;

      if (!user?.id) {
        return ctx.unauthorized("Please log in to continue.");
      }

      const {
        gym_contract_plan_rate: rateDocumentId,
        idempotencyKey,
      } = ctx.request.body?.data ?? {};

      if (
        typeof rateDocumentId !== "string" ||
        !rateDocumentId.trim()
      ) {
        return ctx.badRequest(
          "Gym contract plan rate document ID is required."
        );
      }

      if (
        typeof idempotencyKey !== "string" ||
        !idempotencyKey.trim() ||
        idempotencyKey.length > 128
      ) {
        return ctx.badRequest("A valid idempotency key is required.");
      }

      const client = await findClientByUserId(user.id);
      if (!client?.document_id) {
        return ctx.badRequest("Customer profile was not found.");
      }

      // Block online purchase if client has any pending 'Pay at Gym' approval
      const existingPendingApproval: any = await strapi.db
        .query("api::local-subscription.local-subscription")
        .findOne({
          where: {
            $or: [
              { client_detail: client.id },
              ...(client.document_id
                ? [{ client_detail: { documentId: client.document_id } }]
                : []),
            ],
            paymentStatus: "pending_approval",
          },
          populate: { club_owner: true },
        });

      if (existingPendingApproval) {
        const gymName =
          existingPendingApproval.club_owner?.clubName ||
          existingPendingApproval.club_owner?.name ||
          "the gym";
        return ctx.badRequest(
          `You have a pending 'Pay at Gym' approval request waiting at ${gymName}. You cannot purchase a new membership online until the existing request is approved, rejected, or cancelled.`,
        );
      }

      const planRate = await (strapi.documents(
        CONTRACT_PLAN_RATE_UID as any
      ) as any).findOne({
        documentId: rateDocumentId,
        populate: {
          gym_contract: {
            populate: {
              club_owner: true,
              membership_tier: true,
            },
          },
          membership_plan_price: {
            populate: {
              membership_tier: true,
            },
          },
        },
      });

      if (!planRate) {
        return ctx.notFound("Selected membership plan was not found.");
      }
      if (!planRate.isActive) {
        return ctx.badRequest("This membership plan is inactive.");
      }

      const contract = planRate.gym_contract;
      const planPrice = planRate.membership_plan_price;

      if (!contract || !planPrice) {
        return ctx.badRequest("Membership plan configuration is incomplete.");
      }
      if (contract.contractStatus !== "active") {
        return ctx.badRequest("This gym contract is not active.");
      }
      if (
        isContractOutsideDateRange(
          contract.startDate,
          contract.endDate
        )
      ) {
        return ctx.badRequest(
          "This gym contract is outside its valid date range."
        );
      }
      if (!contract.club_owner) {
        return ctx.badRequest("Gym owner configuration was not found.");
      }
      if (
        !contract.membership_tier ||
        !contract.membership_tier.isActive
      ) {
        return ctx.badRequest("This membership tier is not active.");
      }
      if (!planPrice.isActive) {
        return ctx.badRequest("This membership price is inactive.");
      }
      if (
        planPrice.membership_tier?.documentId !==
        contract.membership_tier.documentId
      ) {
        return ctx.badRequest(
          "Membership plan does not belong to this gym contract tier."
        );
      }

      const customerPrice = Number(planPrice.customerPrice);
      const customCommission =
        planRate.customCommission == null
          ? undefined
          : Number(planRate.customCommission);

      if (!Number.isFinite(customerPrice) || customerPrice <= 0) {
        return ctx.badRequest("Invalid membership price.");
      }
      if (
        planRate.commissionMode !== "default" &&
        planRate.commissionMode !== "custom"
      ) {
        return ctx.badRequest("Invalid commission mode.");
      }
      if (
        planRate.commissionMode === "custom" &&
        (
          customCommission === undefined ||
          !Number.isFinite(customCommission) ||
          customCommission < 0 ||
          customCommission > customerPrice
        )
      ) {
        return ctx.badRequest("Invalid custom commission configuration.");
      }

      const durationMonths = Number(
        planPrice.durationMonths ??
          (planPrice.duration === "monthly"
            ? 1
            : planPrice.duration === "six_months"
              ? 6
              : planPrice.duration === "twelve_months"
                ? 12
                : 0)
      );

      if (!Number.isInteger(durationMonths) || durationMonths < 1) {
        return ctx.badRequest("Invalid membership duration.");
      }

      const currency =
        contract.currency || planPrice.currency || "INR";

      if (currency !== "INR") {
        return ctx.badRequest("This payment currency is not supported.");
      }

      const linkedAccount = await strapi.db
        .connection("club_owners")
        .where({ id: contract.club_owner.id })
        .select("razorpay_route_account_id", "payout_verification_status")
        .first();

      const result = await createMembershipOrder({
        clientDocumentId: client.document_id,
        contractDocumentId: contract.documentId,
        planPriceDocumentId: planPrice.documentId,
        idempotencyKey,
        duration: planPrice.duration,
        durationMonths,
        customerPrice,
        commissionMode: planRate.commissionMode,
        customCommission,
        routeAccountId: String(
          linkedAccount?.razorpay_route_account_id || ""
        ).trim(),
        payoutVerificationStatus: String(
          linkedAccount?.payout_verification_status || "incomplete"
        ).trim(),
        currency,
        mock,
      });

      return ctx.send({
        message: result.reused
          ? mock ? "Existing mock checkout returned; no payment was captured." : "Existing payment order returned."
          : mock
            ? "Mock membership checkout created; no payment was captured."
            : "Membership payment order created.",
        data: result,
      });
    } catch (error: any) {
      strapi.log.error(mock ? "Mock membership checkout error:" : "Membership purchase error:", error);
      const message =
        error?.message || "Unable to create membership order.";

      if (
        message.includes("active membership") ||
        message.includes("pending payment") ||
        message.includes("already being processed") ||
        message.includes("idempotency key has already been used")
      ) {
        ctx.status = 409;
        ctx.body = { success: false, message };
        return;
      }

      if (
        message.includes("Razorpay Route linked-account ID") ||
        message.includes("not payout ready")
      ) {
        ctx.status = 503;
        ctx.body = { success: false, message };
        return;
      }

      ctx.status = 400;
      ctx.body = { success: false, message };
    }
}
