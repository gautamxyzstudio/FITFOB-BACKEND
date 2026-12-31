export type ReviewItemStatus = "pending_review" | "verified" | "needs_correction";
export type ReviewItemType = "amenity" | "photo";
export type AggregateReviewStatus = "pending_review" | "needs_correction" | "verified";

export interface ReviewerSnapshot {
  id: number;
  username?: string | null;
  email?: string | null;
}

export interface OnboardingItemReview {
  itemType: ReviewItemType;
  itemId: string;
  label?: string | null;
  status: ReviewItemStatus;
  correctionReason: string | null;
  reviewedBy: ReviewerSnapshot | null;
  reviewedAt: string | null;
  updatedAt?: string | null;
}

export interface AmenityReviewItem {
  itemType: "amenity";
  itemId: string;
  id: number | null;
  documentId: string | null;
  name: string;
  logo: any;
  status: ReviewItemStatus;
  correctionReason: string | null;
  reviewedBy: ReviewerSnapshot | null;
  reviewedAt: string | null;
}

export interface PhotoReviewItem {
  itemType: "photo";
  itemId: string;
  id: number | null;
  documentId: string | null;
  imageInfo: string;
  images: any[];
  status: ReviewItemStatus;
  correctionReason: string | null;
  reviewedBy: ReviewerSnapshot | null;
  reviewedAt: string | null;
  reviewNote: string | null;
}

export interface ReviewSummary {
  totalItems: number;
  verifiedCount: number;
  pendingCount: number;
  needsCorrectionCount: number;
  canAccept: boolean;
  reviewStatus: AggregateReviewStatus;
  pendingItems: Array<{ itemType: ReviewItemType; itemId: string; label: string }>;
  needsCorrectionItems: Array<{
    itemType: ReviewItemType;
    itemId: string;
    label: string;
    correctionReason: string | null;
  }>;
}

export interface AdminItemReviewInput {
  itemType: ReviewItemType;
  itemId: string;
  status: ReviewItemStatus;
  correctionReason?: string | null;
}

export class OnboardingReviewValidationError extends Error {
  statusCode: number;
  details?: Record<string, any>;

  constructor(message: string, statusCode = 400, details?: Record<string, any>) {
    super(message);
    this.name = "OnboardingReviewValidationError";
    this.statusCode = statusCode;
    this.details = details;
  }
}

const VALID_ITEM_STATUSES = new Set<ReviewItemStatus>([
  "pending_review",
  "verified",
  "needs_correction",
]);

export function makeReviewKey(itemType: ReviewItemType, itemId: string): string {
  return `${itemType}:${String(itemId).trim()}`;
}

export function parseItemReviews(
  raw: unknown
): Record<string, OnboardingItemReview> {
  if (!raw) return {};
  let parsed: any = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return {};
    }
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return {};
  }

  const result: Record<string, OnboardingItemReview> = {};
  for (const [key, val] of Object.entries(parsed)) {
    if (!val || typeof val !== "object") continue;
    const entry = val as any;
    const itemType: ReviewItemType =
      entry.itemType === "photo" ? "photo" : "amenity";
    const itemId = String(entry.itemId || key.replace(/^(amenity|photo):/, "")).trim();
    if (!itemId) continue;

    const status: ReviewItemStatus = VALID_ITEM_STATUSES.has(entry.status)
      ? entry.status
      : "pending_review";

    result[makeReviewKey(itemType, itemId)] = {
      itemType,
      itemId,
      label: entry.label ?? null,
      status,
      correctionReason:
        status === "needs_correction" && typeof entry.correctionReason === "string"
          ? entry.correctionReason.trim() || null
          : null,
      reviewedBy: entry.reviewedBy || null,
      reviewedAt: entry.reviewedAt || null,
      updatedAt: entry.updatedAt || null,
    };
  }
  return result;
}

function normalizeCustomAmenityId(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `custom:${slug || "amenity"}`;
}

function extractAmenityName(item: any): string {
  if (typeof item === "string") return item.trim();
  if (item && typeof item === "object") {
    return String(
      item.name || item.facilityName || item.facility_name || item.title || ""
    ).trim();
  }
  return "";
}

/**
 * Extracts current amenities with stable identifiers.
 * Primary source is linked `club_facilities` (using documentId, falling back to id).
 * Any unlinked entries in `facilities` JSON receive a deterministic `custom:<slug>` id.
 */
export function extractCurrentAmenities(pendingDraft: any): Array<{
  itemId: string;
  id: number | null;
  documentId: string | null;
  name: string;
  logo: any;
}> {
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  const amenities: Array<{
    itemId: string;
    id: number | null;
    documentId: string | null;
    name: string;
    logo: any;
  }> = [];

  const linked = Array.isArray(pendingDraft?.club_facilities)
    ? pendingDraft.club_facilities
    : [];

  for (const fac of linked) {
    if (!fac) continue;
    const docId = fac.documentId || fac.document_id || null;
    const numId = fac.id !== undefined && fac.id !== null ? Number(fac.id) : null;
    const itemId = String(docId || numId || "").trim();
    if (!itemId || seenIds.has(itemId)) continue;

    const name = extractAmenityName(fac) || `Amenity ${itemId}`;
    seenIds.add(itemId);
    seenNames.add(name.toLowerCase());
    amenities.push({
      itemId,
      id: numId,
      documentId: docId ? String(docId) : null,
      name,
      logo: fac.logo ?? null,
    });
  }

  let rawFacilities = pendingDraft?.facilities;
  if (typeof rawFacilities === "string") {
    try {
      rawFacilities = JSON.parse(rawFacilities);
    } catch {
      rawFacilities = [];
    }
  }

  if (Array.isArray(rawFacilities)) {
    for (const raw of rawFacilities) {
      if (!raw) continue;
      if (typeof raw === "object") {
        const docId = raw.documentId || raw.document_id || null;
        const numId =
          raw.id !== undefined && raw.id !== null && !isNaN(Number(raw.id))
            ? Number(raw.id)
            : null;
        const candidateId = docId ? String(docId) : numId !== null ? String(numId) : null;
        if (candidateId && seenIds.has(candidateId)) continue;
      }

      const name = extractAmenityName(raw);
      if (!name) continue;
      if (seenNames.has(name.toLowerCase())) continue;

      const customId = normalizeCustomAmenityId(name);
      if (seenIds.has(customId)) continue;

      seenIds.add(customId);
      seenNames.add(name.toLowerCase());
      amenities.push({
        itemId: customId,
        id: null,
        documentId: null,
        name,
        logo: null,
      });
    }
  }

  return amenities;
}

/**
 * Extracts current club photos with stable identifiers (documentId, falling back to id).
 */
export function extractCurrentPhotos(pendingDraft: any): Array<{
  itemId: string;
  id: number | null;
  documentId: string | null;
  imageInfo: string;
  images: any[];
}> {
  const rawPhotos = Array.isArray(pendingDraft?.club_photos)
    ? pendingDraft.club_photos
    : Array.isArray(pendingDraft?.clubPhotos)
    ? pendingDraft.clubPhotos
    : [];

  const seenIds = new Set<string>();
  const photos: Array<{
    itemId: string;
    id: number | null;
    documentId: string | null;
    imageInfo: string;
    images: any[];
  }> = [];

  for (const photo of rawPhotos) {
    if (!photo) continue;
    const docId = photo.documentId || photo.document_id || null;
    const numId =
      photo.id !== undefined && photo.id !== null ? Number(photo.id) : null;
    const itemId = String(docId || numId || "").trim();
    if (!itemId || seenIds.has(itemId)) continue;

    seenIds.add(itemId);
    photos.push({
      itemId,
      id: numId,
      documentId: docId ? String(docId) : null,
      imageInfo: String(photo.imageInfo ?? photo.image_info ?? ""),
      images: Array.isArray(photo.images) ? photo.images : [],
    });
  }

  return photos;
}

export function buildReviewItemsView(pendingDraft: any): {
  amenities: AmenityReviewItem[];
  photos: PhotoReviewItem[];
  summary: ReviewSummary;
  itemReviews: Record<string, OnboardingItemReview>;
} {
  const existing = parseItemReviews(
    pendingDraft?.itemReviews ?? pendingDraft?.item_reviews
  );

  const currentAmenities = extractCurrentAmenities(pendingDraft);
  const currentPhotos = extractCurrentPhotos(pendingDraft);

  const prunedReviews: Record<string, OnboardingItemReview> = {};

  const amenities: AmenityReviewItem[] = currentAmenities.map((amenity) => {
    const key = makeReviewKey("amenity", amenity.itemId);
    const saved = existing[key];
    const status: ReviewItemStatus = saved?.status || "pending_review";
    const correctionReason =
      status === "needs_correction" ? saved?.correctionReason || null : null;

    prunedReviews[key] = {
      itemType: "amenity",
      itemId: amenity.itemId,
      label: amenity.name,
      status,
      correctionReason,
      reviewedBy: saved?.reviewedBy || null,
      reviewedAt: saved?.reviewedAt || null,
      updatedAt: saved?.updatedAt || null,
    };

    return {
      itemType: "amenity",
      itemId: amenity.itemId,
      id: amenity.id,
      documentId: amenity.documentId,
      name: amenity.name,
      logo: amenity.logo,
      status,
      correctionReason,
      reviewedBy: saved?.reviewedBy || null,
      reviewedAt: saved?.reviewedAt || null,
    };
  });

  const photos: PhotoReviewItem[] = currentPhotos.map((photo) => {
    const key = makeReviewKey("photo", photo.itemId);
    const saved = existing[key];
    const status: ReviewItemStatus = saved?.status || "pending_review";
    const correctionReason =
      status === "needs_correction" ? saved?.correctionReason || null : null;

    prunedReviews[key] = {
      itemType: "photo",
      itemId: photo.itemId,
      label: photo.imageInfo || `Photo ${photo.itemId}`,
      status,
      correctionReason,
      reviewedBy: saved?.reviewedBy || null,
      reviewedAt: saved?.reviewedAt || null,
      updatedAt: saved?.updatedAt || null,
    };

    return {
      itemType: "photo",
      itemId: photo.itemId,
      id: photo.id,
      documentId: photo.documentId,
      imageInfo: photo.imageInfo,
      images: photo.images,
      status,
      correctionReason,
      reviewedBy: saved?.reviewedBy || null,
      reviewedAt: saved?.reviewedAt || null,
      reviewNote:
        status === "verified" ? "Admin reviewed submitted photo" : null,
    };
  });

  const summary = computeReviewSummary(amenities, photos);

  return {
    amenities,
    photos,
    summary,
    itemReviews: prunedReviews,
  };
}

export function computeReviewSummary(
  amenities: Array<{
    itemId: string;
    name: string;
    status: ReviewItemStatus;
    correctionReason: string | null;
  }>,
  photos: Array<{
    itemId: string;
    imageInfo: string;
    status: ReviewItemStatus;
    correctionReason: string | null;
  }>
): ReviewSummary {
  let verifiedCount = 0;
  let pendingCount = 0;
  let needsCorrectionCount = 0;
  const pendingItems: ReviewSummary["pendingItems"] = [];
  const needsCorrectionItems: ReviewSummary["needsCorrectionItems"] = [];

  for (const a of amenities) {
    if (a.status === "verified") {
      verifiedCount++;
    } else if (a.status === "needs_correction") {
      needsCorrectionCount++;
      needsCorrectionItems.push({
        itemType: "amenity",
        itemId: a.itemId,
        label: a.name,
        correctionReason: a.correctionReason,
      });
    } else {
      pendingCount++;
      pendingItems.push({
        itemType: "amenity",
        itemId: a.itemId,
        label: a.name,
      });
    }
  }

  for (const p of photos) {
    const label = p.imageInfo?.trim() || `Photo ${p.itemId}`;
    if (p.status === "verified") {
      verifiedCount++;
    } else if (p.status === "needs_correction") {
      needsCorrectionCount++;
      needsCorrectionItems.push({
        itemType: "photo",
        itemId: p.itemId,
        label,
        correctionReason: p.correctionReason,
      });
    } else {
      pendingCount++;
      pendingItems.push({
        itemType: "photo",
        itemId: p.itemId,
        label,
      });
    }
  }

  const totalItems = amenities.length + photos.length;
  const canAccept = pendingCount === 0 && needsCorrectionCount === 0;
  const reviewStatus: AggregateReviewStatus =
    needsCorrectionCount > 0
      ? "needs_correction"
      : canAccept
      ? "verified"
      : "pending_review";

  return {
    totalItems,
    verifiedCount,
    pendingCount,
    needsCorrectionCount,
    canAccept,
    reviewStatus,
    pendingItems,
    needsCorrectionItems,
  };
}

export function applyAdminItemReviews(params: {
  pendingDraft: any;
  updates: AdminItemReviewInput[];
  reviewer: ReviewerSnapshot;
  nowIso?: string;
}): {
  itemReviews: Record<string, OnboardingItemReview>;
  amenities: AmenityReviewItem[];
  photos: PhotoReviewItem[];
  summary: ReviewSummary;
  hasAmenityCorrection: boolean;
} {
  const { pendingDraft, updates, reviewer, nowIso = new Date().toISOString() } =
    params;

  if (!Array.isArray(updates)) {
    throw new OnboardingReviewValidationError(
      "items must be an array of review decisions."
    );
  }

  const currentView = buildReviewItemsView(pendingDraft);
  const amenityMap = new Map(
    currentView.amenities.map((a) => [a.itemId, a])
  );
  const photoMap = new Map(currentView.photos.map((p) => [p.itemId, p]));

  const nextReviews: Record<string, OnboardingItemReview> = {
    ...currentView.itemReviews,
  };

  for (const update of updates) {
    if (!update || typeof update !== "object") {
      throw new OnboardingReviewValidationError("Invalid review item entry.");
    }

    const itemType = update.itemType;
    if (itemType !== "amenity" && itemType !== "photo") {
      throw new OnboardingReviewValidationError(
        `Invalid itemType "${String(itemType)}". Must be "amenity" or "photo".`
      );
    }

    const itemId = String(update.itemId ?? "").trim();
    if (!itemId) {
      throw new OnboardingReviewValidationError(
        "Each review item must include a stable itemId."
      );
    }

    const targetItem =
      itemType === "amenity" ? amenityMap.get(itemId) : photoMap.get(itemId);
    if (!targetItem) {
      throw new OnboardingReviewValidationError(
        `${itemType === "amenity" ? "Amenity" : "Photo"} with itemId "${itemId}" was not found on this pending application.`
      );
    }

    const status = update.status;
    if (!VALID_ITEM_STATUSES.has(status)) {
      throw new OnboardingReviewValidationError(
        `Invalid review status "${String(status)}" for ${itemType} "${itemId}".`
      );
    }

    const reason =
      typeof update.correctionReason === "string"
        ? update.correctionReason.trim()
        : "";

    if (status === "needs_correction" && !reason) {
      throw new OnboardingReviewValidationError(
        `A correction reason is required when marking ${itemType} "${
          itemType === "amenity"
            ? (targetItem as AmenityReviewItem).name
            : (targetItem as PhotoReviewItem).imageInfo || itemId
        }" as needs_correction.`,
        400,
        { itemType, itemId }
      );
    }

    const key = makeReviewKey(itemType, itemId);
    nextReviews[key] = {
      itemType,
      itemId,
      label:
        itemType === "amenity"
          ? (targetItem as AmenityReviewItem).name
          : (targetItem as PhotoReviewItem).imageInfo || `Photo ${itemId}`,
      status,
      correctionReason: status === "needs_correction" ? reason : null,
      reviewedBy: reviewer,
      reviewedAt: nowIso,
      updatedAt: nextReviews[key]?.updatedAt || null,
    };
  }

  const nextView = buildReviewItemsView({
    ...pendingDraft,
    itemReviews: nextReviews,
  });

  const hasAmenityCorrection = nextView.amenities.some(
    (a) => a.status === "needs_correction"
  );

  return {
    itemReviews: nextView.itemReviews,
    amenities: nextView.amenities,
    photos: nextView.photos,
    summary: nextView.summary,
    hasAmenityCorrection,
  };
}

/**
 * Resets a specific photo's review status to pending_review when the owner updates it,
 * while keeping all other verified items verified.
 */
export function resetPhotoReviewOnUpdate(
  rawItemReviews: unknown,
  photoItemId: string,
  newLabel?: string,
  nowIso = new Date().toISOString()
): Record<string, OnboardingItemReview> {
  const reviews = parseItemReviews(rawItemReviews);
  const key = makeReviewKey("photo", photoItemId);
  reviews[key] = {
    itemType: "photo",
    itemId: String(photoItemId).trim(),
    label: newLabel ?? reviews[key]?.label ?? `Photo ${photoItemId}`,
    status: "pending_review",
    correctionReason: null,
    reviewedBy: null,
    reviewedAt: null,
    updatedAt: nowIso,
  };
  return reviews;
}

/**
 * Updates itemReviews when the owner updates amenities in configureClub.
 * Unchanged verified amenities stay verified; new amenities start as pending_review;
 * removed amenities are pruned.
 */
export function syncReviewsOnAmenityUpdate(
  rawItemReviews: unknown,
  pendingDraftWithNewAmenities: any,
  options: { resetNeedsCorrection?: boolean; nowIso?: string } = {}
): Record<string, OnboardingItemReview> {
  const { resetNeedsCorrection = false, nowIso = new Date().toISOString() } =
    options;
  const existing = parseItemReviews(rawItemReviews);
  const currentAmenities = extractCurrentAmenities(pendingDraftWithNewAmenities);
  const next: Record<string, OnboardingItemReview> = {};

  // Preserve all existing photo reviews untouched
  for (const [key, review] of Object.entries(existing)) {
    if (review.itemType === "photo") {
      next[key] = review;
    }
  }

  // Sync current amenities
  for (const amenity of currentAmenities) {
    const key = makeReviewKey("amenity", amenity.itemId);
    const prev = existing[key];
    if (prev && prev.status === "verified") {
      next[key] = {
        ...prev,
        label: amenity.name,
      };
    } else if (
      prev &&
      prev.status === "needs_correction" &&
      !resetNeedsCorrection
    ) {
      next[key] = {
        ...prev,
        label: amenity.name,
      };
    } else {
      next[key] = {
        itemType: "amenity",
        itemId: amenity.itemId,
        label: amenity.name,
        status: "pending_review",
        correctionReason: null,
        reviewedBy: null,
        reviewedAt: null,
        updatedAt: prev ? nowIso : null,
      };
    }
  }

  return next;
}

/**
 * Resets items that needed correction (or explicitly specified updatedItemIds)
 * back to pending_review upon owner resubmission, while preserving all unchanged
 * verified items.
 */
export function resetReviewsOnResubmission(params: {
  pendingDraft: any;
  updatedItemIds?: string[];
  nowIso?: string;
}): {
  itemReviews: Record<string, OnboardingItemReview>;
  summary: ReviewSummary;
  resetCount: number;
} {
  const {
    pendingDraft,
    updatedItemIds,
    nowIso = new Date().toISOString(),
  } = params;

  const view = buildReviewItemsView(pendingDraft);
  const updatedSet = Array.isArray(updatedItemIds)
    ? new Set(updatedItemIds.map((id) => String(id).trim()).filter(Boolean))
    : null;

  let resetCount = 0;
  const nextReviews: Record<string, OnboardingItemReview> = {};

  for (const [key, review] of Object.entries(view.itemReviews)) {
    const shouldReset =
      review.status === "needs_correction" &&
      (!updatedSet || updatedSet.has(review.itemId) || updatedSet.has(key));

    if (shouldReset) {
      resetCount++;
      nextReviews[key] = {
        ...review,
        status: "pending_review",
        correctionReason: null,
        reviewedBy: null,
        reviewedAt: null,
        updatedAt: nowIso,
      };
    } else if (
      updatedSet &&
      (updatedSet.has(review.itemId) || updatedSet.has(key)) &&
      review.status !== "verified"
    ) {
      nextReviews[key] = {
        ...review,
        status: "pending_review",
        correctionReason: null,
        reviewedBy: null,
        reviewedAt: null,
        updatedAt: nowIso,
      };
    } else {
      nextReviews[key] = review;
    }
  }

  const nextView = buildReviewItemsView({
    ...pendingDraft,
    itemReviews: nextReviews,
  });

  return {
    itemReviews: nextView.itemReviews,
    summary: nextView.summary,
    resetCount,
  };
}
