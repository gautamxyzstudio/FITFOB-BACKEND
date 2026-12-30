const OWNER_PAYOUT_ACTIONS = [
  "api::payout.payout.ownerOnboarding",
  "api::payout.payout.startOrResumeOnboarding",
  "api::payout.payout.updateAndResubmitOnboarding",
  "api::payout.payout.syncOwnerOnboarding",
  "api::pending-club-owner.pending-club-owner.updateClubPhoto",
];

const ADMIN_PAYOUT_ACTIONS = [
  "api::payout.payout.adminOnboardingQueue",
  "api::payout.payout.adminOnboardingProfile",
  "api::payout.payout.adminSyncOnboarding",
  "api::payout.payout.adminReviewOnboarding",
  "api::verify-approval.verify-approval.getReviewItems",
  "api::verify-approval.verify-approval.submitItemReviews",
];

function normalizeRoleName(role: any): string {
  return String(role?.name || role?.type || "")
    .toLowerCase()
    .replace(/[\s_-]+/g, "");
}

async function ensureRolePermissions(strapi: any, roleId: number, actions: string[]) {
  const permQuery = strapi.db.query("plugin::users-permissions.permission");
  for (const action of actions) {
    const existing = await permQuery.findOne({
      where: { action, role: roleId },
    });
    if (!existing) {
      await permQuery.create({
        data: { action, role: roleId },
      });
    }
  }
}

export default {
  register() {},

  async bootstrap({ strapi }: { strapi: any }) {
    try {
      const roles = await strapi.db
        .query("plugin::users-permissions.role")
        .findMany();

      for (const role of roles || []) {
        const normalized = normalizeRoleName(role);
        if (normalized === "clubowner") {
          await ensureRolePermissions(strapi, role.id, OWNER_PAYOUT_ACTIONS);
        } else if (normalized === "admin" || normalized === "superadmin") {
          await ensureRolePermissions(strapi, role.id, ADMIN_PAYOUT_ACTIONS);
        }
      }
    } catch (error) {
      strapi.log.warn("Failed to seed payout onboarding permissions:", error);
    }
  },
};
