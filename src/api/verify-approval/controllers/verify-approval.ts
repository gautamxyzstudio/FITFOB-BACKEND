import {
  createClubOwnerFromPending,
  deletePendingClubOwnersForUser,
} from "../../pending-club-owner/controllers/pending-club-owner";

import {
  logAdminActivity,
  getAdminActivityUserId,
} from "../../../utils/admin-activity-log";
import { sendPushNotification } from "../../../utils/push-notification";
import {
  applyAdminItemReviews,
  buildReviewItemsView,
  OnboardingReviewValidationError,
  ReviewerSnapshot,
} from "../../../utils/onboarding-review";

const PENDING_CLUB_OWNER_UID = "api::pending-club-owner.pending-club-owner";

function normalizeRoleName(role: any): string {
  return String(role?.name || role?.type || "")
    .toLowerCase()
    .replace(/[\s_-]+/g, "");
}

async function requireAdminUser(ctx: any): Promise<any | null> {
  const adminUser = ctx.state?.user;
  if (!adminUser) {
    ctx.unauthorized("Authentication required");
    return null;
  }

  let roleName = normalizeRoleName(adminUser.role);
  if (!roleName && adminUser.id && strapi?.db?.query) {
    const fullAdmin = await strapi.db
      .query("plugin::users-permissions.user")
      .findOne({
        where: { id: adminUser.id },
        populate: ["role"],
      });
    roleName = normalizeRoleName(fullAdmin?.role);
  }

  if (roleName && roleName !== "admin" && roleName !== "superadmin") {
    ctx.forbidden("Admin permissions required");
    return null;
  }

  return adminUser;
}

function toReviewerSnapshot(adminUser: any): ReviewerSnapshot {
  return {
    id: Number(adminUser.id),
    username: adminUser.username ?? null,
    email: adminUser.email ?? null,
  };
}

async function fetchPendingClubOwnerForUser(userId: number | string) {
  const drafts: any[] = await strapi.entityService.findMany(
    PENDING_CLUB_OWNER_UID,
    {
      filters: { user: { id: Number(userId) } },
      populate: {
        club_facilities: {
          populate: ["logo"],
        },
        club_photos: {
          fields: ["imageInfo"],
          populate: {
            images: {
              fields: [
                "url",
                "width",
                "height",
                "size",
                "formats",
                "ext",
                "name",
                "mime",
              ],
            },
          },
        },
      },
      sort: { id: "desc" },
    },
  );

  return drafts?.[0] || null;
}

async function finalizeClubOwnerApproval(
  ctx: any,
  user: any,
  adminUser: any,
) {
  await strapi.db.query("plugin::users-permissions.user").update({
    where: { id: user.id },
    data: {
      verification_status: "approved",
      rejection_reason: null,
      approved_by: adminUser.id,
      rejected_by: null,
    },
  });

  /* ---------- CREATE CLUB OWNER DETAILS FROM PENDING DRAFT ---------- */
  await createClubOwnerFromPending(user.id);
  await deletePendingClubOwnersForUser(user.id);

  const updatedUser = await strapi.db
    .query("plugin::users-permissions.user")
    .findOne({
      where: { id: user.id },
      populate: {
        role: true,
        approved_by: {
          populate: ["role"],
        },
        rejected_by: {
          populate: ["role"],
        },
        club_owner: true,
        pending_club_owner: true,
      },
    });

  // Admin activity log
  await logAdminActivity({
    adminUserId: getAdminActivityUserId(ctx),
    category: "club_owner",
    actionType: "approve",
    entityName: "club-owner",
    entityId: updatedUser.club_owner?.documentId || user.id,
    description: `Approved club owner verification for ${
      user.username || user.email
    }.`,
  });

  try {
    await sendPushNotification(Number(user.id), {
      title: "Club Approved!",
      body: "Your club onboarding request has been approved. Welcome to FitFob!",
      data: {
        type: "CLUB_ONBOARDING_APPROVED",
        verificationStatus: "approved",
      },
    });
  } catch (notifErr) {
    strapi.log.warn("Failed to notify owner on approval:", notifErr);
  }

  return updatedUser;
}

export default {
  /* ---------- GET ITEM-LEVEL REVIEW DETAILS FOR PENDING REQUEST ---------- */
  async getReviewItems(ctx: any) {
    try {
      const adminUser = await requireAdminUser(ctx);
      if (!adminUser) return;

      const { id } = ctx.params;
      if (!id) {
        return ctx.badRequest("User id is required");
      }

      const user = await strapi.db
        .query("plugin::users-permissions.user")
        .findOne({
          where: { id },
        });

      if (!user) {
        return ctx.notFound("User not found");
      }

      const pendingDraft = await fetchPendingClubOwnerForUser(user.id);
      if (!pendingDraft) {
        return ctx.notFound("Pending club owner onboarding request not found");
      }

      const view = buildReviewItemsView(pendingDraft);

      ctx.body = {
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          verification_status: user.verification_status || "pending",
        },
        pendingClubOwner: {
          id: pendingDraft.id,
          documentId: pendingDraft.documentId,
          clubName: pendingDraft.clubName,
          ownerName: pendingDraft.ownerName,
          currentStep: pendingDraft.currentStep,
          status: pendingDraft.status,
          reviewStatus: view.summary.reviewStatus,
        },
        amenities: view.amenities,
        photos: view.photos,
        summary: view.summary,
      };
    } catch (err: any) {
      strapi.log.error("GET REVIEW ITEMS ERROR:", err);
      return ctx.internalServerError("Failed to fetch review items");
    }
  },

  /* ---------- SUBMIT ITEM-LEVEL REVIEWS (SAVE, RETURN FOR CORRECTION, OR ACCEPT) ---------- */
  async submitItemReviews(ctx: any) {
    try {
      const adminUser = await requireAdminUser(ctx);
      if (!adminUser) return;

      const { id } = ctx.params;
      if (!id) {
        return ctx.badRequest("User id is required");
      }

      const user = await strapi.db
        .query("plugin::users-permissions.user")
        .findOne({
          where: { id },
        });

      if (!user) {
        return ctx.notFound("User not found");
      }

      const pendingDraft = await fetchPendingClubOwnerForUser(user.id);
      if (!pendingDraft) {
        return ctx.notFound("Pending club owner onboarding request not found");
      }

      const rawBody = ctx.request.body || {};
      const body = rawBody.data ?? rawBody;
      const items = body.items ?? [];
      const action = String(body.action || "save")
        .trim()
        .toLowerCase();

      const result = applyAdminItemReviews({
        pendingDraft,
        updates: items,
        reviewer: toReviewerSnapshot(adminUser),
      });

      if (
        (action === "accept" || action === "approve") &&
        !result.summary.canAccept
      ) {
        ctx.status = 400;
        ctx.body = {
          message:
            result.summary.needsCorrectionCount > 0
              ? "Cannot accept club while any amenity or photo needs correction."
              : "All amenities and photos must be verified before accepting this club.",
          summary: result.summary,
          amenities: result.amenities,
          photos: result.photos,
        };
        return;
      }

      // If any item needs correction, return application to owner for correction (do NOT decline)
      if (result.summary.needsCorrectionCount > 0) {
        const nextStep = result.hasAmenityCorrection ? 4 : 6;

        await strapi.entityService.update(
          PENDING_CLUB_OWNER_UID,
          pendingDraft.id,
          {
            data: {
              itemReviews: result.itemReviews,
              reviewStatus: "needs_correction",
              status: "draft",
              currentStep: nextStep,
            } as any,
          },
        );

        await strapi.db.query("plugin::users-permissions.user").update({
          where: { id: user.id },
          data: {
            verification_status: "needs_correction",
            rejection_reason: null,
            rejected_by: null,
            approved_by: null,
          },
        });

        await logAdminActivity({
          adminUserId: getAdminActivityUserId(ctx),
          category: "club_owner",
          actionType: "request_corrections",
          entityName: "pending-club-owner",
          entityId: pendingDraft.documentId || pendingDraft.id,
          description: `Returned club onboarding for ${
            pendingDraft.clubName || user.username || user.email
          } with ${result.summary.needsCorrectionCount} item(s) needing correction.`,
        });

        const correctionPreview = result.summary.needsCorrectionItems
          .slice(0, 3)
          .map((item) => `${item.label}: ${item.correctionReason}`)
          .join("; ");

        try {
          await sendPushNotification(Number(user.id), {
            title: "Club Onboarding Needs Corrections",
            body:
              result.summary.needsCorrectionCount === 1
                ? `1 item needs correction: ${correctionPreview}`
                : `${result.summary.needsCorrectionCount} items need correction (${correctionPreview})`,
            data: {
              type: "CLUB_ONBOARDING_NEEDS_CORRECTION",
              verificationStatus: "needs_correction",
              needsCorrectionCount: result.summary.needsCorrectionCount,
              items: result.summary.needsCorrectionItems,
            },
          });
        } catch (notifErr) {
          strapi.log.warn(
            "Failed to notify owner of requested corrections:",
            notifErr,
          );
        }

        ctx.body = {
          message: "Application returned to club owner for corrections",
          verification_status: "needs_correction",
          amenities: result.amenities,
          photos: result.photos,
          summary: result.summary,
        };
        return;
      }

      // Persist updated item reviews
      await strapi.entityService.update(
        PENDING_CLUB_OWNER_UID,
        pendingDraft.id,
        {
          data: {
            itemReviews: result.itemReviews,
            reviewStatus: result.summary.reviewStatus,
          } as any,
        },
      );

      if (action === "accept" || action === "approve") {
        const updatedUser = await finalizeClubOwnerApproval(
          ctx,
          user,
          adminUser,
        );
        ctx.body = {
          message: "User verification approved",
          user: updatedUser,
          summary: result.summary,
        };
        return;
      }

      ctx.body = {
        message: "Review items updated",
        verification_status: user.verification_status || "pending",
        amenities: result.amenities,
        photos: result.photos,
        summary: result.summary,
      };
    } catch (err: any) {
      if (err instanceof OnboardingReviewValidationError) {
        ctx.status = err.statusCode;
        ctx.body = {
          message: err.message,
          ...(err.details ? { details: err.details } : {}),
        };
        return;
      }
      strapi.log.error("SUBMIT ITEM REVIEWS ERROR:", err);
      return ctx.internalServerError("Failed to submit item reviews");
    }
  },

  /* ---------- APPROVE USER ---------- */
  async verificationApproved(ctx: any) {
    try {
      const { id } = ctx.params;
      const adminUser = await requireAdminUser(ctx);
      if (!adminUser) return;

      if (!id) {
        return ctx.badRequest("User id is required");
      }

      const user = await strapi.db
        .query("plugin::users-permissions.user")
        .findOne({
          where: { id },
        });

      if (!user) {
        return ctx.notFound("User not found");
      }

      const pendingDraft = await fetchPendingClubOwnerForUser(user.id);
      if (pendingDraft) {
        const rawBody = ctx.request.body || {};
        const body = rawBody.data ?? rawBody;

        let view;
        if (Array.isArray(body.items) && body.items.length > 0) {
          const applied = applyAdminItemReviews({
            pendingDraft,
            updates: body.items,
            reviewer: toReviewerSnapshot(adminUser),
          });
          await strapi.entityService.update(
            PENDING_CLUB_OWNER_UID,
            pendingDraft.id,
            {
              data: {
                itemReviews: applied.itemReviews,
                reviewStatus: applied.summary.reviewStatus,
              } as any,
            },
          );
          view = applied;
        } else {
          view = buildReviewItemsView(pendingDraft);
        }

        if (!view.summary.canAccept) {
          ctx.status = 400;
          ctx.body = {
            message:
              view.summary.needsCorrectionCount > 0
                ? "Cannot accept club while any amenity or photo needs correction."
                : "All amenities and photos must be verified before accepting this club.",
            summary: view.summary,
          };
          return;
        }
      }

      const updatedUser = await finalizeClubOwnerApproval(ctx, user, adminUser);

      ctx.body = {
        message: "User verification approved",
        user: updatedUser,
      };
    } catch (err: any) {
      if (err instanceof OnboardingReviewValidationError) {
        ctx.status = err.statusCode;
        ctx.body = {
          message: err.message,
          ...(err.details ? { details: err.details } : {}),
        };
        return;
      }
      strapi.log.error("APPROVE ERROR:", err);
      return ctx.internalServerError("Failed to approve user");
    }
  },

  /* ---------- REJECT USER (DECLINE ENTIRE APPLICATION) ---------- */
  async verificationRejected(ctx: any) {
    try {
      const { id } = ctx.params;
      const adminUser = await requireAdminUser(ctx);
      if (!adminUser) return;

      if (!id) {
        return ctx.badRequest("User id is required");
      }

      const body = ctx.request.body || {};
      const reason = body.rejection_reason?.trim();

      if (!reason) {
        return ctx.badRequest("Rejection reason is required");
      }

      const user = await strapi.db
        .query("plugin::users-permissions.user")
        .findOne({
          where: { id },
          populate: ["pending_club_owner"],
        });

      if (!user) {
        return ctx.notFound("User not found");
      }

      await strapi.db.query("plugin::users-permissions.user").update({
        where: { id },
        data: {
          verification_status: "rejected",
          rejection_reason: reason,
          rejected_by: adminUser.id,
          approved_by: null,
        },
      });

      /* ---------- RESET PENDING CLUB OWNER CURRENT STEP TO 5 ---------- */
      // 1. Check direct relation from user
      if (user.pending_club_owner?.id) {
        await strapi.db.query(PENDING_CLUB_OWNER_UID).update({
          where: { id: user.pending_club_owner.id },
          data: {
            currentStep: 5,
            status: "draft",
          },
        });
      }

      // 2. Query pending club owners by user relation
      const pendingOwners = await strapi.db
        .query(PENDING_CLUB_OWNER_UID)
        .findMany({
          where: { user: user.id },
        });

      for (const pending of pendingOwners || []) {
        await strapi.db.query(PENDING_CLUB_OWNER_UID).update({
          where: { id: pending.id },
          data: {
            currentStep: 5,
            status: "draft",
          },
        });
      }

      // 3. Fallback check using entityService
      if (
        (!pendingOwners || pendingOwners.length === 0) &&
        !user.pending_club_owner?.id
      ) {
        const drafts: any[] = await strapi.entityService.findMany(
          PENDING_CLUB_OWNER_UID,
          {
            filters: { user: { id: user.id } },
          },
        );
        for (const draft of drafts || []) {
          await strapi.entityService.update(PENDING_CLUB_OWNER_UID, draft.id, {
            data: {
              currentStep: 5,
              status: "draft",
            },
          });
        }
      }

      const updatedUser = await strapi.db
        .query("plugin::users-permissions.user")
        .findOne({
          where: { id },
          populate: {
            role: true,
            approved_by: {
              populate: ["role"],
            },
            rejected_by: {
              populate: ["role"],
            },
            pending_club_owner: true,
          },
        });

      // Admin activity log
      await logAdminActivity({
        adminUserId: getAdminActivityUserId(ctx),
        category: "club_owner",
        actionType: "rejected",
        entityName: "club-owner",
        entityId: user.id,
        description: `Rejected club owner verification for ${
          user.username || user.email
        }. Reason: ${reason}`,
      });

      ctx.body = {
        message: "User verification rejected",
        user: updatedUser,
      };
    } catch (err: any) {
      strapi.log.error("REJECT ERROR:", err);
      return ctx.internalServerError("Failed to reject user");
    }
  },

  /* ---------- GET VERIFICATION STATUS (LOGGED-IN USER VIA JWT) ---------- */
  async getVerificationStatus(ctx: any) {
    try {
      const user = ctx.state.user;

      if (!user) {
        return ctx.unauthorized("Authentication required");
      }

      const fullUser = await strapi.db
        .query("plugin::users-permissions.user")
        .findOne({
          where: { id: user.id },
          populate: {
            approved_by: {
              select: ["id", "username", "email"],
            },
            rejected_by: {
              select: ["id", "username", "email"],
            },
          },
        });

      if (!fullUser) {
        return ctx.notFound("User not found");
      }

      const pendingDraft = await fetchPendingClubOwnerForUser(user.id);
      const view = pendingDraft ? buildReviewItemsView(pendingDraft) : null;

      ctx.body = {
        userId: fullUser.id,
        email: fullUser.email,
        username: fullUser.username,
        verification_status: fullUser.verification_status || "pending",
        rejection_reason: fullUser.rejection_reason || null,
        approved_by: fullUser.approved_by || null,
        rejected_by: fullUser.rejected_by || null,
        reviewStatus: view?.summary.reviewStatus || null,
        needsCorrectionItems: view?.summary.needsCorrectionItems || [],
      };
    } catch (err: any) {
      strapi.log.error("GET VERIFICATION STATUS ERROR:", err);
      return ctx.internalServerError("Failed to fetch verification status");
    }
  },
};
