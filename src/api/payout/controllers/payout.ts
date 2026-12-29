import PDFDocument from "pdfkit";
import { Context } from "koa";
import { ensureMembershipInvoices } from "../../../utils/membership-invoices";
import {
  CLUB_OWNER_UID,
  PAYOUT_VERIFICATION_STATUSES,
  RouteOnboardingError,
  formatAdminOnboardingQueueItem,
  formatOnboardingProfile,
  startOrResumeRouteOnboarding,
  syncRouteOnboardingStatus,
} from "../../../utils/razorpay-route-onboarding";

const MEMBERSHIP_UID = "api::gym-membership.gym-membership";
const COMMISSION_UID = "api::commission-transaction.commission-transaction";
const INVOICE_UID = "api::membership-invoice.membership-invoice";
const SETTLEMENT_UID = "api::payout-settlement.payout-settlement";
const USER_UID = "plugin::users-permissions.user";

type Role = "client" | "clubowner" | "admin";

class PayoutInputError extends Error {}

function normalizeRole(user: any): string {
  const role = user?.role;
  const name = typeof role === "object" ? role.name || role.type : role;
  return String(name || "").toLowerCase().replace(/[\s_-]+/g, "");
}

async function authenticatedUser(ctx: Context) {
  let user: any = ctx.state.user;
  if (!user?.id) return null;
  if (!user.role) {
    user = await strapi.db.query(USER_UID).findOne({
      where: { id: user.id },
      populate: { role: true },
    });
    if (user) ctx.state.user = user;
  }
  return user;
}

async function requireRole(ctx: Context, allowed: Role[]) {
  const user = await authenticatedUser(ctx);
  if (!user) {
    ctx.unauthorized("Authentication required.");
    return null;
  }

  const role = normalizeRole(user);
  const isAllowed =
    (allowed.includes("admin") && (role === "admin" || role === "superadmin")) ||
    (allowed.includes("clubowner") && role === "clubowner") ||
    (allowed.includes("client") && role === "client");

  if (!isAllowed) {
    ctx.forbidden("You are not allowed to access this resource.");
    return null;
  }
  return user;
}

async function linkedProfile(userId: number, kind: "client_detail" | "club_owner") {
  const linkTable =
    kind === "client_detail"
      ? "up_users_client_detail_lnk"
      : "up_users_club_owner_lnk";
  const profileTable = kind === "client_detail" ? "client_details" : "club_owners";
  const foreignKey = kind === "client_detail" ? "client_detail_id" : "club_owner_id";
  const row = await strapi.db.connection(`${linkTable} as link`)
    .join(`${profileTable} as profile`, `profile.id`, `link.${foreignKey}`)
    .where("link.user_id", userId)
    .select("profile.id", "profile.document_id")
    .first();
  return row || null;
}

function dateFilter(ctx: Context) {
  const { from, to } = ctx.query as Record<string, unknown>;
  const date: Record<string, any> = {};
  if (typeof from === "string") {
    const parsed = new Date(from);
    if (Number.isNaN(parsed.getTime())) throw new PayoutInputError("Invalid 'from' date.");
    if (/^\d{4}-\d{2}-\d{2}$/.test(from)) parsed.setUTCHours(0, 0, 0, 0);
    date.$gte = parsed.toISOString();
  }
  if (typeof to === "string") {
    const parsed = new Date(to);
    if (Number.isNaN(parsed.getTime())) throw new PayoutInputError("Invalid 'to' date.");
    if (/^\d{4}-\d{2}-\d{2}$/.test(to)) parsed.setUTCHours(23, 59, 59, 999);
    date.$lte = parsed.toISOString();
  }
  if (date.$gte && date.$lte && date.$gte > date.$lte) {
    throw new PayoutInputError("'from' date must be before 'to' date.");
  }
  return Object.keys(date).length ? date : undefined;
}

function pagination(ctx: Context) {
  const query = ctx.query as Record<string, unknown>;
  const page = Number(query.page ?? 1);
  const pageSize = Number(query.pageSize ?? 20);
  if (!Number.isInteger(page) || page < 1) throw new PayoutInputError("Invalid page.");
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) {
    throw new PayoutInputError("pageSize must be between 1 and 100.");
  }
  return { page, pageSize };
}

function ownerFilter(ownerId: number) {
  return {
    gym_membership: {
      gym_contract: { club_owner: { id: ownerId } },
    },
  };
}

function transactionPopulate() {
  return {
    gym_membership: {
      populate: {
        client_detail: true,
        gym_contract: {
          populate: { club_owner: true },
        },
        membership_plan_price: true,
        membership_invoices: true,
      },
    },
    payout_settlements: true,
  };
}

function sumSettlements(transaction: any) {
  return (transaction.payout_settlements || []).reduce(
    (total: number, settlement: any) => total + Number(settlement.amount || 0),
    0
  );
}

function formatTransaction(transaction: any) {
  const membership = transaction.gym_membership || {};
  const gross = Number(transaction.customerPrice ?? membership.customerPriceSnapshot ?? 0);
  const commission = Number(transaction.commissionAmount ?? membership.commissionAmountSnapshot ?? 0);
  const net = Number(transaction.gymPayout ?? membership.gymPayoutSnapshot ?? 0);
  const settled = Math.min(sumSettlements(transaction), net);
  const owner = membership.gym_contract?.club_owner;
  const transferStatus =
    transaction.payoutStatus && transaction.payoutStatus !== "pending"
      ? transaction.payoutStatus
      : membership.transferStatus === "processed"
        ? "transferred"
        : membership.transferStatus || "pending";

  return {
    id: transaction.documentId,
    membershipId: membership.membershipId,
    client: {
      name: membership.client_detail?.name || null,
      email: membership.client_detail?.email || null,
    },
    gym: {
      id: owner?.documentId || null,
      name: owner?.clubName || owner?.ownerName || null,
      verificationStatus: owner?.payoutVerificationStatus || "incomplete",
    },
    capturedAt: transaction.capturedAt || membership.paidAt || null,
    payment: {
      status: membership.paymentStatus || transaction.paymentStatus,
      orderId: transaction.providerOrderId || membership.providerOrderId || null,
      paymentId: transaction.providerPaymentId || membership.providerPaymentId || null,
      gross,
      currency: transaction.currency || membership.currency || "INR",
    },
    commission,
    net,
    payout: {
      status: settled >= net && net > 0
        ? "settled"
        : settled > 0
          ? "partially_settled"
          : transferStatus,
      transferredAt: transaction.transferredAt || null,
      transferId: transaction.providerTransferId || membership.providerTransferId || null,
      failureReason: transaction.payoutError || membership.transferError || null,
      settled,
      pending: Math.max(0, Number((net - settled).toFixed(2))),
      settlements: (transaction.payout_settlements || []).map((item: any) => ({
        reference: item.settlementReference,
        amount: Number(item.amount),
        currency: item.currency,
        settledAt: item.settledAt,
      })),
    },
    invoices: (membership.membership_invoices || []).map((invoice: any) => ({
      id: invoice.documentId,
      type: invoice.documentType,
      number: invoice.documentNumber,
      status: "ready",
    })),
  };
}

async function getTransactions(ctx: Context, user: any, role: Role) {
  const { page, pageSize } = pagination(ctx);
  const capturedAt = dateFilter(ctx);
  const filters: Record<string, any> = {
    gym_membership: {
      paymentStatus: "paid",
      ...(capturedAt ? { paidAt: capturedAt } : {}),
    },
  };

  if (role === "clubowner") {
    const owner = await linkedProfile(user.id, "club_owner");
    if (!owner) return { results: [], pagination: { page, pageSize, total: 0, pageCount: 0 } };
    filters.gym_membership = {
      ...filters.gym_membership,
      ...ownerFilter(owner.id).gym_membership,
    };
  }
  const queryParams = ctx.query as Record<string, unknown>;
  if (typeof queryParams.search === "string" && queryParams.search.trim()) {
    const search = queryParams.search.trim();
    if (search.length > 120) {
      throw new PayoutInputError("search must be 120 characters or fewer.");
    }
    filters.$or = [
      { gym_membership: { membershipId: { $containsi: search } } },
      { providerOrderId: { $containsi: search } },
      { providerPaymentId: { $containsi: search } },
      { gym_membership: { client_detail: { email: { $containsi: search } } } },
      { gym_membership: { client_detail: { name: { $containsi: search } } } },
      ...(role === "admin"
        ? [{ gym_membership: { gym_contract: { club_owner: { clubName: { $containsi: search } } } } }]
        : []),
    ];
  }
  if (role === "admin" && typeof queryParams.gymId === "string") {
    filters.gym_membership.gym_contract = {
      club_owner: { documentId: queryParams.gymId },
    };
  }
  if (role === "admin" && typeof queryParams.clientId === "string") {
    filters.gym_membership.client_detail = {
      documentId: queryParams.clientId,
    };
  }
  if (typeof queryParams.payoutStatus === "string") {
    const validStatuses = [
      "pending",
      "transferred",
      "failed",
      "partially_settled",
      "settled",
    ];
    if (!validStatuses.includes(queryParams.payoutStatus)) {
      throw new PayoutInputError("Invalid payoutStatus filter.");
    }
    filters.payoutStatus = queryParams.payoutStatus;
  }

  const query = strapi.db.query(COMMISSION_UID);
  const [results, total] = await Promise.all([
    query.findMany({
      where: filters,
      populate: transactionPopulate(),
      orderBy: { capturedAt: "desc", id: "desc" },
      limit: pageSize,
      offset: (page - 1) * pageSize,
    }),
    query.count({ where: filters }),
  ]);
  return {
    results: results.map(formatTransaction),
    pagination: {
      page,
      pageSize,
      total,
      pageCount: Math.ceil(total / pageSize),
    },
  };
}

async function getSummary(ctx: Context, user: any, role: Role) {
  const capturedAt = dateFilter(ctx);
  const filters: Record<string, any> = {
    gym_membership: {
      paymentStatus: "paid",
      ...(capturedAt ? { paidAt: capturedAt } : {}),
    },
  };
  if (role === "clubowner") {
    const owner = await linkedProfile(user.id, "club_owner");
    if (!owner) {
      return {
        currency: "INR",
        grossCollected: 0,
        commissionDeducted: 0,
        netEarned: 0,
        settledToBank: 0,
        pending: 0,
        transactionCount: 0,
      };
    }
    filters.gym_membership = {
      ...filters.gym_membership,
      ...ownerFilter(owner.id).gym_membership,
    };
  }

  const totals: Record<string, number> = {
    grossCollected: 0,
    commissionDeducted: 0,
    netEarned: 0,
    settledToBank: 0,
    pending: 0,
  };
  let transactionCount = 0;
  let offset = 0;
  const batchSize = 500;
  while (true) {
    const transactions = await strapi.db.query(COMMISSION_UID).findMany({
      where: filters,
      populate: { gym_membership: true, payout_settlements: true },
      orderBy: { id: "asc" },
      limit: batchSize,
      offset,
    });
    for (const transaction of transactions) {
      const membership = transaction.gym_membership || {};
      const net = Number(transaction.gymPayout ?? membership.gymPayoutSnapshot ?? 0);
      const settled = Math.min(sumSettlements(transaction), net);
      totals.grossCollected += Number(transaction.customerPrice ?? membership.customerPriceSnapshot ?? 0);
      totals.commissionDeducted += Number(transaction.commissionAmount ?? membership.commissionAmountSnapshot ?? 0);
      totals.netEarned += net;
      totals.settledToBank += settled;
      totals.pending += Math.max(0, net - settled);
    }
    transactionCount += transactions.length;
    offset += transactions.length;
    if (transactions.length < batchSize) break;
  }
  for (const key of Object.keys(totals)) totals[key] = Number(totals[key].toFixed(2));
  return {
    currency: "INR",
    ...totals,
    transactionCount,
    basis: "payment_captured_at",
  };
}

export function renderDocument(invoice: any): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const pdf = new PDFDocument({ size: "A4", margin: 52 });
    const chunks: Buffer[] = [];
    pdf.on("data", (chunk: Buffer) => chunks.push(chunk));
    pdf.on("error", reject);
    pdf.on("end", () => resolve(Buffer.concat(chunks)));

    const title = invoice.documentType === "gym_invoice"
      ? "GYM MEMBERSHIP INVOICE"
      : "FITFOB PAYMENT RECEIPT";
    pdf.fontSize(20).text(title, { align: "center" });
    pdf.moveDown();
    pdf.fontSize(11);
    pdf.text(`Document number: ${invoice.documentNumber}`);
    pdf.text(`Date: ${new Date(invoice.issuedAt).toLocaleDateString("en-IN")}`);
    pdf.text(`Membership: ${invoice.membershipIdSnapshot}`);
    pdf.moveDown();
    pdf.text(`Issued by: ${invoice.issuerName}`);
    if (invoice.issuerAddress) pdf.text(`Address: ${invoice.issuerAddress}`);
    if (invoice.issuerTaxId) pdf.text(`GSTIN: ${invoice.issuerTaxId}`);
    pdf.moveDown();
    pdf.text(`Billed to: ${invoice.recipientName || "Client"}`);
    if (invoice.recipientEmail) pdf.text(`Email: ${invoice.recipientEmail}`);
    pdf.moveDown();
    pdf.text(`Membership amount paid: ${invoice.currency} ${Number(invoice.amount).toFixed(2)}`);
    if (invoice.documentType === "gym_invoice") {
      pdf.text(`Gym share before GST: ${invoice.currency} ${Number(invoice.gymPayoutBeforeGst || 0).toFixed(2)}`);
      if (Number(invoice.gymGstAmount || 0) > 0) {
        pdf.text(`Gym GST (${Number(invoice.gymGstRate || 0)}%): ${invoice.currency} ${Number(invoice.gymGstAmount).toFixed(2)}`);
        pdf.text(`  CGST: ${invoice.currency} ${Number(invoice.gymCgstAmount || 0).toFixed(2)}`);
        pdf.text(`  SGST: ${invoice.currency} ${Number(invoice.gymSgstAmount || 0).toFixed(2)}`);
      } else {
        pdf.text("Gym GST withheld: INR 0.00 (owner GSTIN recorded)");
      }
      pdf.text(`Gym payout: ${invoice.currency} ${Number(invoice.gymPayout || 0).toFixed(2)}`);
    } else {
      pdf.text(`Fitfob commission before GST: ${invoice.currency} ${Number(invoice.fitfobCommission || 0).toFixed(2)}`);
      pdf.text(`Fitfob GST (${Number(invoice.fitfobGstRate || 18)}%): ${invoice.currency} ${Number(invoice.fitfobGstAmount || 0).toFixed(2)}`);
      pdf.text(`  CGST: ${invoice.currency} ${Number(invoice.fitfobCgstAmount || 0).toFixed(2)}`);
      pdf.text(`  SGST: ${invoice.currency} ${Number(invoice.fitfobSgstAmount || 0).toFixed(2)}`);
      pdf.text(`Fitfob net after GST: ${invoice.currency} ${Number(invoice.fitfobNetEarnings || 0).toFixed(2)}`);
    }
    if (invoice.documentType === "fitfob_receipt") {
      pdf.moveDown();
      pdf.text("This receipt confirms payment. It is not an additional charge.");
    }
    pdf.end();
  });
}

async function findMembership(identifier: string) {
  const matches = await strapi.db.query(MEMBERSHIP_UID).findMany({
    where: {
      $or: [{ documentId: identifier }, { membershipId: identifier }],
    },
    populate: {
      client_detail: true,
      gym_contract: { populate: { club_owner: true } },
      membership_invoices: true,
    },
    limit: 1,
  });
  return matches[0] || null;
}

async function findClubOwnerByIdentifier(identifier: string) {
  const cleaned = String(identifier || "").trim();
  if (!cleaned) return null;
  return strapi.db.query(CLUB_OWNER_UID).findOne({
    where: {
      $or: [{ documentId: cleaned }, { clubId: cleaned }],
    },
  });
}

function requestIp(ctx: Context): string {
  const forwarded = ctx.request.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }
  return ctx.request.ip || "127.0.0.1";
}

export default {
  async ownerOnboarding(ctx: Context) {
    try {
      const user = await requireRole(ctx, ["clubowner"]);
      if (!user) return;
      const profile = await linkedProfile(user.id, "club_owner");
      if (!profile) return ctx.notFound("Gym owner profile was not found.");
      const owner = await strapi.db.query(CLUB_OWNER_UID).findOne({
        where: { id: profile.id },
      });
      if (!owner) return ctx.notFound("Gym owner profile was not found.");
      return ctx.send({ data: formatOnboardingProfile(owner) });
    } catch (error: any) {
      strapi.log.error("Owner onboarding status lookup failed:", error);
      return ctx.internalServerError(error.message || "Unable to fetch payout onboarding status.");
    }
  },

  async startOrResumeOnboarding(ctx: Context) {
    try {
      const user = await requireRole(ctx, ["clubowner"]);
      if (!user) return;
      const profile = await linkedProfile(user.id, "club_owner");
      if (!profile) return ctx.notFound("Gym owner profile was not found.");
      const owner = await strapi.db.query(CLUB_OWNER_UID).findOne({
        where: { id: profile.id },
      });
      if (!owner) return ctx.notFound("Gym owner profile was not found.");
      const body = (ctx.request.body as any)?.data ?? ctx.request.body ?? {};
      const updated = await startOrResumeRouteOnboarding(owner, body, {
        ip: requestIp(ctx),
      });
      return ctx.send({ data: formatOnboardingProfile(updated) });
    } catch (error: any) {
      strapi.log.error("Owner onboarding start/resume failed:", error);
      if (error instanceof RouteOnboardingError) {
        ctx.status = error.statusCode;
        ctx.body = { success: false, message: error.message };
        return;
      }
      return ctx.internalServerError(error.message || "Unable to save payout onboarding details.");
    }
  },

  async updateAndResubmitOnboarding(ctx: Context) {
    try {
      const user = await requireRole(ctx, ["clubowner"]);
      if (!user) return;
      const profile = await linkedProfile(user.id, "club_owner");
      if (!profile) return ctx.notFound("Gym owner profile was not found.");
      const owner = await strapi.db.query(CLUB_OWNER_UID).findOne({
        where: { id: profile.id },
      });
      if (!owner) return ctx.notFound("Gym owner profile was not found.");
      const body = (ctx.request.body as any)?.data ?? ctx.request.body ?? {};
      const updated = await startOrResumeRouteOnboarding(owner, body, {
        ip: requestIp(ctx),
      });
      return ctx.send({ data: formatOnboardingProfile(updated) });
    } catch (error: any) {
      strapi.log.error("Owner onboarding update/resubmit failed:", error);
      if (error instanceof RouteOnboardingError) {
        ctx.status = error.statusCode;
        ctx.body = { success: false, message: error.message };
        return;
      }
      return ctx.internalServerError(error.message || "Unable to update payout onboarding details.");
    }
  },

  async syncOwnerOnboarding(ctx: Context) {
    try {
      const user = await requireRole(ctx, ["clubowner"]);
      if (!user) return;
      const profile = await linkedProfile(user.id, "club_owner");
      if (!profile) return ctx.notFound("Gym owner profile was not found.");
      const owner = await strapi.db.query(CLUB_OWNER_UID).findOne({
        where: { id: profile.id },
      });
      if (!owner) return ctx.notFound("Gym owner profile was not found.");
      const updated = await syncRouteOnboardingStatus(owner);
      return ctx.send({ data: formatOnboardingProfile(updated) });
    } catch (error: any) {
      strapi.log.error("Owner onboarding sync failed:", error);
      if (error instanceof RouteOnboardingError) {
        ctx.status = error.statusCode;
        ctx.body = { success: false, message: error.message };
        return;
      }
      return ctx.internalServerError(error.message || "Unable to sync payout onboarding status.");
    }
  },

  async adminOnboardingQueue(ctx: Context) {
    try {
      const user = await requireRole(ctx, ["admin"]);
      if (!user) return;
      const { page, pageSize } = pagination(ctx);
      const queryParams = ctx.query as Record<string, unknown>;
      const where: Record<string, any> = {};

      if (typeof queryParams.status === "string" && queryParams.status.trim()) {
        const status = queryParams.status.trim();
        if (!PAYOUT_VERIFICATION_STATUSES.includes(status as any)) {
          throw new PayoutInputError("Invalid verification status filter.");
        }
        if (status === "incomplete") {
          where.$or = [
            { payoutVerificationStatus: "incomplete" },
            { payoutVerificationStatus: { $null: true } },
          ];
        } else {
          where.payoutVerificationStatus = status;
        }
      }

      if (typeof queryParams.search === "string" && queryParams.search.trim()) {
        const search = queryParams.search.trim();
        if (search.length > 120) {
          throw new PayoutInputError("search must be 120 characters or fewer.");
        }
        const searchClause = {
          $or: [
            { clubName: { $containsi: search } },
            { ownerName: { $containsi: search } },
            { email: { $containsi: search } },
            { clubId: { $containsi: search } },
            { razorpayRouteAccountId: { $containsi: search } },
          ],
        };
        if (where.$or) {
          where.$and = [{ $or: where.$or }, searchClause];
          delete where.$or;
        } else {
          Object.assign(where, searchClause);
        }
      }

      const query = strapi.db.query(CLUB_OWNER_UID);
      const [owners, total, incompleteCount, nullCount, underReviewCount, needsChangesCount, failedCount, payoutReadyCount] =
        await Promise.all([
          query.findMany({
            where,
            orderBy: { updatedAt: "desc", id: "desc" },
            limit: pageSize,
            offset: (page - 1) * pageSize,
          }),
          query.count({ where }),
          query.count({ where: { payoutVerificationStatus: "incomplete" } }),
          query.count({ where: { payoutVerificationStatus: { $null: true } } }),
          query.count({ where: { payoutVerificationStatus: "under_review" } }),
          query.count({ where: { payoutVerificationStatus: "needs_changes" } }),
          query.count({ where: { payoutVerificationStatus: "failed" } }),
          query.count({ where: { payoutVerificationStatus: "payout_ready" } }),
        ]);

      const incomplete = incompleteCount + nullCount;
      return ctx.send({
        results: owners.map(formatAdminOnboardingQueueItem),
        counts: {
          incomplete,
          under_review: underReviewCount,
          needs_changes: needsChangesCount,
          failed: failedCount,
          payout_ready: payoutReadyCount,
          total: incomplete + underReviewCount + needsChangesCount + failedCount + payoutReadyCount,
        },
        pagination: {
          page,
          pageSize,
          total,
          pageCount: Math.ceil(total / pageSize),
        },
      });
    } catch (error: any) {
      strapi.log.error("Admin onboarding queue lookup failed:", error);
      if (error instanceof PayoutInputError) return ctx.badRequest(error.message);
      return ctx.internalServerError("Unable to fetch payout onboarding queue.");
    }
  },

  async adminOnboardingProfile(ctx: Context) {
    try {
      const user = await requireRole(ctx, ["admin"]);
      if (!user) return;
      const owner = await findClubOwnerByIdentifier(String(ctx.params.gymId));
      if (!owner) return ctx.notFound("Gym was not found.");
      return ctx.send({ data: formatOnboardingProfile(owner, true) });
    } catch (error: any) {
      strapi.log.error("Admin onboarding profile lookup failed:", error);
      return ctx.internalServerError("Unable to fetch gym payout profile.");
    }
  },

  async adminSyncOnboarding(ctx: Context) {
    try {
      const user = await requireRole(ctx, ["admin"]);
      if (!user) return;
      const owner = await findClubOwnerByIdentifier(String(ctx.params.gymId));
      if (!owner) return ctx.notFound("Gym was not found.");
      const updated = await syncRouteOnboardingStatus(owner);
      return ctx.send({ data: formatOnboardingProfile(updated, true) });
    } catch (error: any) {
      strapi.log.error("Admin onboarding sync failed:", error);
      if (error instanceof RouteOnboardingError) {
        ctx.status = error.statusCode;
        ctx.body = { success: false, message: error.message };
        return;
      }
      return ctx.internalServerError("Unable to sync gym payout status.");
    }
  },

  async adminReviewOnboarding(ctx: Context) {
    try {
      const user = await requireRole(ctx, ["admin"]);
      if (!user) return;
      const owner = await findClubOwnerByIdentifier(String(ctx.params.gymId));
      if (!owner) return ctx.notFound("Gym was not found.");

      const body = (ctx.request.body as any)?.data ?? ctx.request.body ?? {};
      const { action, requiredAction, adminNotes, failureReason } = body;
      const updateData: Record<string, any> = {};

      if (typeof adminNotes === "string") {
        updateData.payoutAdminNotes = adminNotes.trim() || null;
      }

      if (action !== undefined) {
        if (action === "request_changes") {
          const reason = typeof requiredAction === "string" ? requiredAction.trim() : "";
          if (!reason) {
            return ctx.badRequest("requiredAction is required when requesting changes.");
          }
          updateData.payoutVerificationStatus = "needs_changes";
          updateData.payoutRequiredAction = reason;
          updateData.payoutFailureReason = null;
        } else if (action === "mark_failed") {
          const reason = typeof failureReason === "string" ? failureReason.trim() : "";
          if (!reason) {
            return ctx.badRequest("failureReason is required when marking verification as failed.");
          }
          updateData.payoutVerificationStatus = "failed";
          updateData.payoutFailureReason = reason;
          updateData.payoutRequiredAction =
            typeof requiredAction === "string" && requiredAction.trim()
              ? requiredAction.trim()
              : "Review the failure reason, update details, and resubmit.";
        } else if (action === "sync") {
          const synced = await syncRouteOnboardingStatus(owner);
          if (Object.keys(updateData).length > 0) {
            const withNotes = await (strapi.documents(CLUB_OWNER_UID as any) as any).update({
              documentId: synced.documentId,
              data: updateData,
            });
            return ctx.send({ data: formatOnboardingProfile(withNotes, true) });
          }
          return ctx.send({ data: formatOnboardingProfile(synced, true) });
        } else {
          return ctx.badRequest("action must be one of: request_changes, mark_failed, sync.");
        }
      }

      if (Object.keys(updateData).length === 0) {
        return ctx.badRequest("No review updates provided.");
      }

      const updated = await (strapi.documents(CLUB_OWNER_UID as any) as any).update({
        documentId: owner.documentId,
        data: updateData,
      });

      return ctx.send({ data: formatOnboardingProfile(updated, true) });
    } catch (error: any) {
      strapi.log.error("Admin onboarding review failed:", error);
      if (error instanceof RouteOnboardingError) {
        ctx.status = error.statusCode;
        ctx.body = { success: false, message: error.message };
        return;
      }
      return ctx.internalServerError("Unable to update gym payout review.");
    }
  },

  async clientPurchase(ctx: Context) {
    try {
      const user = await requireRole(ctx, ["client"]);
      if (!user) return;
      const profile = await linkedProfile(user.id, "client_detail");
      if (!profile) return ctx.notFound("Client profile was not found.");
      let membership = await findMembership(String(ctx.params.membershipId));
      if (!membership || membership.client_detail?.id !== profile.id) {
        return ctx.notFound("Membership was not found.");
      }
      if (membership.paymentStatus === "paid") {
        const membershipId =
          membership.membershipId || `MEM-${membership.documentId}`;
        const issuedAt = new Date(membership.paidAt || membership.createdAt);
        const amount = Number(membership.customerPriceSnapshot);
        await ensureMembershipInvoices(membership, membershipId, issuedAt, amount);
        membership = await findMembership(String(ctx.params.membershipId));
      }
      return ctx.send({
        membershipId: membership.membershipId,
        paymentStatus: membership.paymentStatus,
        membershipStatus: membership.membershipStatus,
        paidAt: membership.paidAt,
        invoices: (membership.membership_invoices || []).map((invoice: any) => ({
          id: invoice.documentId,
          type: invoice.documentType,
          number: invoice.documentNumber,
          status: "ready",
          downloadUrl: `/api/client/payout/invoices/${invoice.documentId}/download`,
        })),
      });
    } catch (error: any) {
      strapi.log.error("Client payout purchase lookup failed:", error);
      return ctx.internalServerError(error.message || "Unable to fetch purchase details.");
    }
  },

  async downloadInvoice(ctx: Context) {
    try {
      const user = await requireRole(ctx, ["client"]);
      if (!user) return;
      const profile = await linkedProfile(user.id, "client_detail");
      if (!profile) return ctx.notFound("Client profile was not found.");
      const invoice = await strapi.db.query(INVOICE_UID).findOne({
        where: { documentId: ctx.params.invoiceId },
        populate: { gym_membership: { populate: { client_detail: true } } },
      });
      if (!invoice || invoice.gym_membership?.client_detail?.id !== profile.id) {
        return ctx.notFound("Invoice was not found.");
      }
      const buffer = await renderDocument(invoice);
      ctx.type = "application/pdf";
      ctx.set("Content-Disposition", `attachment; filename="${invoice.documentNumber}.pdf"`);
      ctx.set("Cache-Control", "private, no-store");
      ctx.body = buffer;
    } catch (error: any) {
      strapi.log.error("Invoice download failed:", error);
      return ctx.internalServerError(error.message || "Unable to generate invoice.");
    }
  },

  async ownerSummary(ctx: Context) {
    return summaryHandler(ctx, "clubowner");
  },

  async adminSummary(ctx: Context) {
    return summaryHandler(ctx, "admin");
  },

  async ownerTransactions(ctx: Context) {
    return transactionsHandler(ctx, "clubowner");
  },

  async adminTransactions(ctx: Context) {
    return adminTransactionsHandler(ctx);
  },

  async ownerTransaction(ctx: Context) {
    return transactionHandler(ctx, "clubowner");
  },

  async adminTransaction(ctx: Context) {
    return adminTransactionHandler(ctx);
  },

  async recordSettlement(ctx: Context) {
    try {
      const user = await requireRole(ctx, ["admin"]);
      if (!user) return;
      const body = ctx.request.body?.data ?? ctx.request.body ?? {};
      const { transactionId, settlementReference, idempotencyKey, amount, settledAt, notes } = body;
      if (
        typeof transactionId !== "string" ||
        typeof settlementReference !== "string" ||
        !settlementReference.trim() ||
        settlementReference.trim().length > 256 ||
        typeof idempotencyKey !== "string" ||
        !idempotencyKey.trim() ||
        idempotencyKey.trim().length > 128
      ) {
        return ctx.badRequest("transactionId, settlementReference, and idempotencyKey are required.");
      }
      const settlementAmount = Number(amount);
      if (!Number.isFinite(settlementAmount) || settlementAmount <= 0) {
        return ctx.badRequest("Settlement amount must be greater than zero.");
      }
      if (Math.abs(settlementAmount * 100 - Math.round(settlementAmount * 100)) > 0.0001) {
        return ctx.badRequest("Settlement amount cannot have more than two decimal places.");
      }
      const normalizedAmount = Number(settlementAmount.toFixed(2));
      const settlementDate = settledAt ? new Date(settledAt) : new Date();
      if (Number.isNaN(settlementDate.getTime())) {
        return ctx.badRequest("settledAt must be a valid date.");
      }
      if (settlementDate.getTime() > Date.now()) {
        return ctx.badRequest("A confirmed settlement date cannot be in the future.");
      }

      return await strapi.db.transaction(async ({ trx }) => {
        await trx.raw(
          "SELECT pg_advisory_xact_lock(hashtextextended(?, 0))",
          [`fitfob-settlement:${idempotencyKey.trim()}`]
        );
        const duplicate = await strapi.db.query(SETTLEMENT_UID).findOne({
          where: { idempotencyKey: idempotencyKey.trim() },
          populate: { commission_transaction: true },
        });
        if (duplicate) {
          if (
            duplicate.settlementReference !== settlementReference.trim() ||
            Number(duplicate.amount) !== normalizedAmount ||
            duplicate.commission_transaction?.documentId !== transactionId
          ) {
            ctx.status = 409;
            ctx.body = {
              success: false,
              message: "Idempotency key was already used for a different settlement.",
            };
            return;
          }
          return ctx.send({ data: duplicate, reused: true });
        }

        const transaction = await strapi.documents(COMMISSION_UID as any).findOne({
          documentId: transactionId,
          populate: { gym_membership: true, payout_settlements: true },
        }) as any;
        if (!transaction || transaction.gym_membership?.paymentStatus !== "paid") {
          return ctx.notFound("Paid transaction was not found.");
        }
        await trx.raw("SELECT pg_advisory_xact_lock(?)", [Number(transaction.id)]);
        const current = await strapi.documents(COMMISSION_UID as any).findOne({
          documentId: transaction.documentId,
          populate: { gym_membership: true, payout_settlements: true },
        }) as any;
        const net = Number(current.gymPayout ?? current.gym_membership?.gymPayoutSnapshot ?? 0);
        const alreadySettled = sumSettlements(current);
        if (normalizedAmount > Number((net - alreadySettled).toFixed(2)) + 0.001) {
          return ctx.badRequest("Settlement amount exceeds the remaining unsettled payout.");
        }
        const created = await strapi.documents(SETTLEMENT_UID as any).create({
          data: {
            idempotencyKey: idempotencyKey.trim(),
            settlementReference: settlementReference.trim(),
            amount: normalizedAmount,
            currency: current.currency || "INR",
            settledAt: settlementDate.toISOString(),
            notes: typeof notes === "string" ? notes : null,
            recordedByUserId: user.id,
            commission_transaction: {
              connect: [{ documentId: current.documentId }],
            },
          },
        }) as any;
        const newSettled = alreadySettled + normalizedAmount;
        await strapi.documents(COMMISSION_UID as any).update({
          documentId: current.documentId,
          data: {
            payoutStatus: newSettled >= net ? "settled" : "partially_settled",
          },
        });
        return ctx.send({ data: created, reused: false });
      });
    } catch (error: any) {
      strapi.log.error("Payout settlement recording failed:", error);
      return ctx.internalServerError(error.message || "Unable to record settlement.");
    }
  },
};

async function summaryHandler(ctx: Context, role: Role) {
  try {
    const user = await requireRole(ctx, [role]);
    if (!user) return;
    return ctx.send(await getSummary(ctx, user, role));
  } catch (error: any) {
    strapi.log.error("Payout summary request failed:", error);
    if (error instanceof PayoutInputError) return ctx.badRequest(error.message);
    return ctx.internalServerError("Unable to fetch payout summary.");
  }
}

async function transactionsHandler(ctx: Context, role: Role) {
  try {
    const user = await requireRole(ctx, [role]);
    if (!user) return;
    return ctx.send(await getTransactions(ctx, user, role));
  } catch (error: any) {
    strapi.log.error("Payout transactions request failed:", error);
    if (error instanceof PayoutInputError) return ctx.badRequest(error.message);
    return ctx.internalServerError("Unable to fetch payout transactions.");
  }
}

async function adminTransactionsHandler(ctx: Context) {
  try {
    const user = await requireRole(ctx, ["admin"]);
    if (!user) return;
    const { page, pageSize } = pagination(ctx);
    const queryParams = ctx.query as Record<string, unknown>;
    const capturedAt = dateFilter(ctx);
    const filters: Record<string, any> = {};
    const conditions: Record<string, any>[] = [];

    if (typeof queryParams.paymentStatus === "string") {
      const validStatuses = ["pending", "paid", "pay_at_gym", "failed", "refunded"];
      if (!validStatuses.includes(queryParams.paymentStatus)) {
        throw new PayoutInputError("Invalid paymentStatus filter.");
      }
      filters.paymentStatus = queryParams.paymentStatus;
    }
    if (typeof queryParams.gymId === "string") {
      filters.gym_contract = { club_owner: { documentId: queryParams.gymId } };
    }
    if (typeof queryParams.clientId === "string") {
      filters.client_detail = { documentId: queryParams.clientId };
    }
    if (capturedAt) {
      if (queryParams.paymentStatus === "paid") {
        filters.paidAt = capturedAt;
      } else if (queryParams.paymentStatus) {
        filters.createdAt = capturedAt;
      } else {
        conditions.push({
          $or: [
            { paymentStatus: "paid", paidAt: capturedAt },
            { paymentStatus: { $ne: "paid" }, createdAt: capturedAt },
          ],
        });
      }
    }

    if (typeof queryParams.search === "string" && queryParams.search.trim()) {
      const search = queryParams.search.trim();
      if (search.length > 120) {
        throw new PayoutInputError("search must be 120 characters or fewer.");
      }
      conditions.push({
        $or: [
          { membershipId: { $containsi: search } },
          { providerOrderId: { $containsi: search } },
          { providerPaymentId: { $containsi: search } },
          { client_detail: { email: { $containsi: search } } },
          { client_detail: { name: { $containsi: search } } },
          { gym_contract: { club_owner: { clubName: { $containsi: search } } } },
        ],
      });
    }
    if (typeof queryParams.payoutStatus === "string") {
      const validStatuses = [
        "pending",
        "transferred",
        "failed",
        "partially_settled",
        "settled",
      ];
      if (!validStatuses.includes(queryParams.payoutStatus)) {
        throw new PayoutInputError("Invalid payoutStatus filter.");
      }
      const payoutStatus = queryParams.payoutStatus;
      if (payoutStatus === "pending") {
        conditions.push({
          $or: [
            { commission_transactions: { payoutStatus: "pending" } },
            {
              paymentStatus: "paid",
              transferStatus: "pending",
            },
          ],
        });
      } else if (payoutStatus === "transferred") {
        conditions.push({
          $or: [
            { commission_transactions: { payoutStatus: "transferred" } },
            { paymentStatus: "paid", transferStatus: "processed" },
          ],
        });
      } else if (payoutStatus === "failed") {
        conditions.push({
          $or: [
            { commission_transactions: { payoutStatus: "failed" } },
            { paymentStatus: "paid", transferStatus: "failed" },
          ],
        });
      } else {
        conditions.push({
          commission_transactions: { payoutStatus },
        });
      }
    }

    const where = conditions.length ? { ...filters, $and: conditions } : filters;
    const query = strapi.db.query(MEMBERSHIP_UID);
    const [memberships, total] = await Promise.all([
      query.findMany({
        where,
        populate: {
          client_detail: true,
          gym_contract: { populate: { club_owner: true } },
          membership_invoices: true,
          commission_transactions: { populate: { payout_settlements: true } },
        },
        orderBy: { createdAt: "desc", id: "desc" },
        limit: pageSize,
        offset: (page - 1) * pageSize,
      }),
      query.count({ where }),
    ]);

    return ctx.send({
      results: memberships.map((membership: any) => {
        const commission = membership.commission_transactions?.[0] || {};
        return formatTransaction({
          ...commission,
          documentId: commission.documentId || membership.documentId,
          gym_membership: membership,
          payout_settlements: commission.payout_settlements || [],
        });
      }),
      pagination: {
        page,
        pageSize,
        total,
        pageCount: Math.ceil(total / pageSize),
      },
    });
  } catch (error: any) {
    strapi.log.error("Admin payout transaction search failed:", error);
    if (error instanceof PayoutInputError) return ctx.badRequest(error.message);
    return ctx.internalServerError("Unable to fetch payout transactions.");
  }
}

async function transactionHandler(ctx: Context, role: Role) {
  try {
    const user = await requireRole(ctx, [role]);
    if (!user) return;
    const documentId = String(ctx.params.transactionId);
    const transaction = await strapi.db.query(COMMISSION_UID).findOne({
      where: { documentId, gym_membership: { paymentStatus: "paid" } },
      populate: transactionPopulate(),
    });
    if (!transaction) return ctx.notFound("Transaction was not found.");
    if (role === "clubowner") {
      const owner = await linkedProfile(user.id, "club_owner");
      if (!owner || transaction.gym_membership?.gym_contract?.club_owner?.id !== owner.id) {
        return ctx.notFound("Transaction was not found.");
      }
    }
    return ctx.send(formatTransaction(transaction));
  } catch (error: any) {
    strapi.log.error("Payout transaction lookup failed:", error);
    return ctx.internalServerError(error.message || "Unable to fetch transaction.");
  }
}

async function adminTransactionHandler(ctx: Context) {
  try {
    const user = await requireRole(ctx, ["admin"]);
    if (!user) return;
    const identifier = String(ctx.params.transactionId);
    const membership = await strapi.db.query(MEMBERSHIP_UID).findOne({
      where: {
        $or: [{ documentId: identifier }, { membershipId: identifier }],
      },
      populate: {
        client_detail: true,
        gym_contract: { populate: { club_owner: true } },
        membership_invoices: true,
        commission_transactions: { populate: { payout_settlements: true } },
      },
    });
    if (membership) {
      const commission = membership.commission_transactions?.[0] || {};
      return ctx.send(
        formatTransaction({
          ...commission,
          documentId: commission.documentId || membership.documentId,
          gym_membership: membership,
          payout_settlements: commission.payout_settlements || [],
        })
      );
    }

    const commission = await strapi.db.query(COMMISSION_UID).findOne({
      where: { documentId: identifier },
      populate: transactionPopulate(),
    });
    if (!commission) return ctx.notFound("Transaction was not found.");
    return ctx.send(formatTransaction(commission));
  } catch (error: any) {
    strapi.log.error("Admin payout transaction lookup failed:", error);
    return ctx.internalServerError("Unable to fetch transaction.");
  }
}
