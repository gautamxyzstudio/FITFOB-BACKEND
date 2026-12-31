const fs = require("node:fs");
const ts = require("typescript");
require.extensions[".ts"] = (module, filename) => {
  const source = fs.readFileSync(filename, "utf8");
  const output = ts.transpile(source, {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2019,
    esModuleInterop: true,
  });
  module._compile(output, filename);
};

const { afterEach, test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

// Stub firebase-admin module before loading controllers that import push-notification
const firebaseAdminPath = require.resolve("./firebase-admin.ts");
require.cache[firebaseAdminPath] = {
  id: firebaseAdminPath,
  filename: firebaseAdminPath,
  loaded: true,
  exports: { firebaseMessaging: null },
};

const {
  applyAdminItemReviews,
  buildReviewItemsView,
  resetPhotoReviewOnUpdate,
  resetReviewsOnResubmission,
  syncReviewsOnAmenityUpdate,
  OnboardingReviewValidationError,
} = require("./onboarding-review.ts");

const verifyApprovalController = require("../api/verify-approval/controllers/verify-approval.ts").default;

function createMockCtx(overrides = {}) {
  const state = { status: 200, body: undefined };
  const ctx = {
    params: {},
    query: {},
    request: { body: {}, headers: {} },
    state: {
      user: {
        id: 99,
        username: "admin_user",
        email: "admin@fitfob.test",
        role: { name: "Admin", type: "admin" },
      },
    },
    get status() {
      return state.status;
    },
    set status(val) {
      state.status = val;
    },
    get body() {
      return state.body;
    },
    set body(val) {
      state.body = val;
    },
    badRequest(msg) {
      state.status = 400;
      state.body = { message: msg };
      return state.body;
    },
    unauthorized(msg) {
      state.status = 401;
      state.body = { message: msg || "Unauthorized" };
      return state.body;
    },
    forbidden(msg) {
      state.status = 403;
      state.body = { message: msg || "Forbidden" };
      return state.body;
    },
    notFound(msg) {
      state.status = 404;
      state.body = { message: msg || "Not found" };
      return state.body;
    },
    internalServerError(msg) {
      state.status = 500;
      state.body = { message: msg || "Internal server error" };
      return state.body;
    },
    ...overrides,
  };
  return ctx;
}

afterEach(() => {
  delete global.strapi;
});

test("uses stable item identifiers and records reviewer, timestamp, and photo reviewNote", () => {
  const draft = {
    club_facilities: [
      { id: 10, documentId: "fac-sauna", name: "Sauna" },
      { id: 11, documentId: "fac-pool", name: "Swimming Pool" },
    ],
    club_photos: [
      { id: 20, documentId: "photo-front", imageInfo: "Front Entrance", images: [] },
      { id: 21, documentId: "photo-gym", imageInfo: "Main Floor", images: [] },
    ],
  };

  const reviewed = applyAdminItemReviews({
    pendingDraft: draft,
    updates: [
      { itemType: "amenity", itemId: "fac-sauna", status: "verified" },
      { itemType: "photo", itemId: "photo-front", status: "verified" },
    ],
    reviewer: { id: 99, username: "admin1", email: "admin1@fitfob.test" },
    nowIso: "2026-12-30T10:00:00.000Z",
  });

  // Reorder arrays to verify association is by stable ID, not list position
  const reorderedView = buildReviewItemsView({
    ...draft,
    club_facilities: [...draft.club_facilities].reverse(),
    club_photos: [...draft.club_photos].reverse(),
    itemReviews: reviewed.itemReviews,
  });

  const sauna = reorderedView.amenities.find((a) => a.itemId === "fac-sauna");
  const pool = reorderedView.amenities.find((a) => a.itemId === "fac-pool");
  const frontPhoto = reorderedView.photos.find((p) => p.itemId === "photo-front");
  const gymPhoto = reorderedView.photos.find((p) => p.itemId === "photo-gym");

  assert.equal(sauna.status, "verified");
  assert.equal(sauna.reviewedBy.id, 99);
  assert.equal(sauna.reviewedAt, "2026-12-30T10:00:00.000Z");
  assert.equal(pool.status, "pending_review");

  assert.equal(frontPhoto.status, "verified");
  assert.equal(frontPhoto.reviewNote, "Admin reviewed submitted photo");
  assert.equal(gymPhoto.status, "pending_review");
  assert.equal(gymPhoto.reviewNote, null);
  assert.equal(reorderedView.summary.canAccept, false);
});

test("requires a correction reason when marking an item needs_correction", () => {
  const draft = {
    club_facilities: [{ id: 10, documentId: "fac-sauna", name: "Sauna" }],
    club_photos: [{ id: 20, documentId: "photo-front", imageInfo: "Front", images: [] }],
  };

  assert.throws(
    () =>
      applyAdminItemReviews({
        pendingDraft: draft,
        updates: [
          {
            itemType: "photo",
            itemId: "photo-front",
            status: "needs_correction",
            correctionReason: "   ",
          },
        ],
        reviewer: { id: 99, username: "admin1", email: "admin1@fitfob.test" },
      }),
    (err) =>
      err instanceof OnboardingReviewValidationError &&
      err.statusCode === 400 &&
      /correction reason is required/i.test(err.message),
  );
});

test("owner update and resubmission resets corrected items to pending_review while keeping verified items verified", () => {
  const draft = {
    club_facilities: [
      { id: 10, documentId: "fac-sauna", name: "Sauna" },
      { id: 11, documentId: "fac-pool", name: "Pool" },
    ],
    club_photos: [
      { id: 20, documentId: "photo-front", imageInfo: "Front", images: [] },
      { id: 21, documentId: "photo-gym", imageInfo: "Gym Floor", images: [] },
    ],
  };

  const reviewed = applyAdminItemReviews({
    pendingDraft: draft,
    updates: [
      { itemType: "amenity", itemId: "fac-sauna", status: "verified" },
      {
        itemType: "amenity",
        itemId: "fac-pool",
        status: "needs_correction",
        correctionReason: "Pool not visible in club photos",
      },
      { itemType: "photo", itemId: "photo-front", status: "verified" },
      {
        itemType: "photo",
        itemId: "photo-gym",
        status: "needs_correction",
        correctionReason: "Image is blurry",
      },
    ],
    reviewer: { id: 99, username: "admin1", email: "admin1@fitfob.test" },
    nowIso: "2026-12-30T10:00:00.000Z",
  });

  // Owner updates the blurry gym photo
  const afterPhotoUpdate = resetPhotoReviewOnUpdate(
    reviewed.itemReviews,
    "photo-gym",
    "Gym Floor (Retaken)",
    "2026-12-30T11:00:00.000Z",
  );

  // Owner updates amenities (keeps Sauna, replaces Pool with Steam Room)
  const afterAmenityUpdate = syncReviewsOnAmenityUpdate(afterPhotoUpdate, {
    club_facilities: [
      { id: 10, documentId: "fac-sauna", name: "Sauna" },
      { id: 12, documentId: "fac-steam", name: "Steam Room" },
    ],
  });

  // Owner resubmits
  const resubmitted = resetReviewsOnResubmission({
    pendingDraft: {
      club_facilities: [
        { id: 10, documentId: "fac-sauna", name: "Sauna" },
        { id: 12, documentId: "fac-steam", name: "Steam Room" },
      ],
      club_photos: [
        { id: 20, documentId: "photo-front", imageInfo: "Front", images: [] },
        { id: 21, documentId: "photo-gym", imageInfo: "Gym Floor (Retaken)", images: [] },
      ],
      itemReviews: afterAmenityUpdate,
    },
  });

  assert.equal(resubmitted.itemReviews["amenity:fac-sauna"].status, "verified");
  assert.equal(resubmitted.itemReviews["photo:photo-front"].status, "verified");
  assert.equal(resubmitted.itemReviews["amenity:fac-steam"].status, "pending_review");
  assert.equal(resubmitted.itemReviews["photo:photo-gym"].status, "pending_review");
  assert.equal(resubmitted.itemReviews["photo:photo-gym"].correctionReason, null);
  assert.equal(resubmitted.summary.verifiedCount, 2);
  assert.equal(resubmitted.summary.pendingCount, 2);
  assert.equal(resubmitted.summary.canAccept, false);
});

test("verify-approval blocks acceptance until all amenities and photos are verified, and returns needs_correction without declining", async () => {
  let userRecord = {
    id: 50,
    username: "owner1",
    email: "owner1@fitfob.test",
    verification_status: "pending",
    rejection_reason: null,
    approved_by: null,
    rejected_by: null,
  };

  let pendingRecord = {
    id: 77,
    documentId: "pending-77",
    clubName: "FitFob Alpha",
    ownerName: "Owner One",
    currentStep: 6,
    status: "completed",
    reviewStatus: "pending_review",
    itemReviews: {},
    club_facilities: [{ id: 10, documentId: "fac-sauna", name: "Sauna" }],
    club_photos: [{ id: 20, documentId: "photo-front", imageInfo: "Front", images: [] }],
  };

  const notifications = [];
  const activityLogs = [];

  global.strapi = {
    log: { info: () => {}, warn: () => {}, error: () => {} },
    service: (uid) => {
      if (uid === "api::activity-log.activity-log") {
        return {
          createActivityLog: async (entry) => activityLogs.push(entry),
        };
      }
      return null;
    },
    db: {
      query: (uid) => {
        if (uid === "plugin::users-permissions.user") {
          return {
            findOne: async ({ where }) =>
              Number(where.id) === userRecord.id ? { ...userRecord } : null,
            update: async ({ where, data }) => {
              if (Number(where.id) === userRecord.id) {
                userRecord = { ...userRecord, ...data };
              }
              return userRecord;
            },
          };
        }
        if (uid === "api::notification.notification") {
          return {
            create: async ({ data }) => {
              notifications.push(data);
              return data;
            },
          };
        }
        if (uid === "api::device-token.device-token") {
          return { findMany: async () => [] };
        }
        return { findOne: async () => null, findMany: async () => [] };
      },
    },
    entityService: {
      findMany: async () => [{ ...pendingRecord }],
      update: async (_uid, _id, { data }) => {
        pendingRecord = { ...pendingRecord, ...data };
        return pendingRecord;
      },
    },
  };

  // 1. Direct Accept while items are pending_review MUST fail with 400
  const acceptPendingCtx = createMockCtx({ params: { id: "50" } });
  await verifyApprovalController.verificationApproved(acceptPendingCtx);
  assert.equal(acceptPendingCtx.status, 400);
  assert.match(acceptPendingCtx.body.message, /must be verified/i);
  assert.equal(userRecord.verification_status, "pending");

  // 2. Submitting review with needs_correction returns application to owner (not rejected) and notifies owner
  const correctionCtx = createMockCtx({
    params: { id: "50" },
    request: {
      body: {
        items: [
          { itemType: "amenity", itemId: "fac-sauna", status: "verified" },
          {
            itemType: "photo",
            itemId: "photo-front",
            status: "needs_correction",
            correctionReason: "Front sign is cropped out",
          },
        ],
      },
    },
  });
  await verifyApprovalController.submitItemReviews(correctionCtx);
  assert.equal(correctionCtx.status, 200);
  assert.equal(correctionCtx.body.verification_status, "needs_correction");
  assert.equal(userRecord.verification_status, "needs_correction");
  assert.equal(pendingRecord.status, "draft");
  assert.equal(pendingRecord.reviewStatus, "needs_correction");
  assert.equal(notifications.length, 1);
  assert.match(notifications[0].description, /Front sign is cropped out/);
  assert.equal(activityLogs.at(-1).actionType, "request_corrections");

  // 3. Direct Accept while photo needs_correction MUST still fail with 400
  const acceptCorrectionCtx = createMockCtx({ params: { id: "50" } });
  await verifyApprovalController.verificationApproved(acceptCorrectionCtx);
  assert.equal(acceptCorrectionCtx.status, 400);
  assert.match(acceptCorrectionCtx.body.message, /needs correction/i);
  assert.equal(userRecord.verification_status, "needs_correction");

  // 4. Separate Decline action still sets verification_status to rejected
  const declineCtx = createMockCtx({
    params: { id: "50" },
    request: { body: { rejection_reason: "Duplicate club registration" } },
  });
  await verifyApprovalController.verificationRejected(declineCtx);
  assert.equal(declineCtx.status, 200);
  assert.equal(userRecord.verification_status, "rejected");
  assert.equal(userRecord.rejection_reason, "Duplicate club registration");
});

test("submitItemReviews enforces correctionReason via API and allows acceptance only when all items are verified", async () => {
  let userRecord = {
    id: 51,
    username: "owner2",
    email: "owner2@fitfob.test",
    verification_status: "pending",
    rejection_reason: null,
    approved_by: null,
    rejected_by: null,
  };

  let pendingRecord = {
    id: 78,
    documentId: "pending-78",
    clubName: "FitFob Beta",
    ownerName: "Owner Two",
    currentStep: 6,
    status: "completed",
    reviewStatus: "pending_review",
    itemReviews: {},
    club_facilities: [{ id: 10, documentId: "fac-sauna", name: "Sauna" }],
    club_photos: [{ id: 20, documentId: "photo-front", imageInfo: "Front", images: [] }],
  };

  global.strapi = {
    log: { info: () => {}, warn: () => {}, error: () => {} },
    service: () => ({ createActivityLog: async () => {} }),
    db: {
      connection: {
        raw: async () => ({ rows: [] }),
        transaction: async (fn) => fn({ raw: async () => ({ rows: [] }) }),
      },
      query: (uid) => {
        if (uid === "plugin::users-permissions.user") {
          return {
            findOne: async ({ where }) =>
              Number(where.id) === userRecord.id ? { ...userRecord } : null,
            update: async ({ where, data }) => {
              if (Number(where.id) === userRecord.id) {
                userRecord = { ...userRecord, ...data };
              }
              return userRecord;
            },
          };
        }
        if (uid === "api::notification.notification") {
          return { create: async ({ data }) => data };
        }
        if (uid === "api::device-token.device-token") {
          return { findMany: async () => [] };
        }
        return { findOne: async () => null, findMany: async () => [] };
      },
    },
    entityService: {
      findMany: async () => [{ ...pendingRecord }],
      update: async (_uid, _id, { data }) => {
        pendingRecord = { ...pendingRecord, ...data };
        return pendingRecord;
      },
    },
  };

  // Missing correctionReason -> 400
  const missingReasonCtx = createMockCtx({
    params: { id: "51" },
    request: {
      body: {
        items: [
          {
            itemType: "amenity",
            itemId: "fac-sauna",
            status: "needs_correction",
            correctionReason: "",
          },
        ],
      },
    },
  });
  await verifyApprovalController.submitItemReviews(missingReasonCtx);
  assert.equal(missingReasonCtx.status, 400);
  assert.match(missingReasonCtx.body.message, /correction reason is required/i);

  // Action accept with only 1 of 2 verified -> 400
  const partialAcceptCtx = createMockCtx({
    params: { id: "51" },
    request: {
      body: {
        action: "accept",
        items: [{ itemType: "amenity", itemId: "fac-sauna", status: "verified" }],
      },
    },
  });
  await verifyApprovalController.submitItemReviews(partialAcceptCtx);
  assert.equal(partialAcceptCtx.status, 400);
  assert.equal(userRecord.verification_status, "pending");

  // Action accept when all items verified -> 200 approved
  const fullAcceptCtx = createMockCtx({
    params: { id: "51" },
    request: {
      body: {
        action: "accept",
        items: [
          { itemType: "amenity", itemId: "fac-sauna", status: "verified" },
          { itemType: "photo", itemId: "photo-front", status: "verified" },
        ],
      },
    },
  });
  await verifyApprovalController.submitItemReviews(fullAcceptCtx);
  assert.equal(fullAcceptCtx.status, 200);
  assert.equal(userRecord.verification_status, "approved");
});
