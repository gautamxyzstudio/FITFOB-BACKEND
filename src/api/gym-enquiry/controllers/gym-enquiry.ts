/**
 * gym-enquiry controller
 *
 * Core CRUD actions (for the admin panel) plus public actions for the website:
 *   GET  /api/website-enquiry/gyms?lat=..&lng=..&radius=5|10   -> approved gyms within the radius
 *   GET  /api/website-enquiry/gyms?city=Mohali                 -> approved gyms in a city
 *   GET  /api/website-enquiry/cities                           -> cities that have approved gyms
 *   POST /api/website-enquiry/submit                           -> customer enquiry
 *   POST /api/website-enquiry/list-your-gym                    -> gym owner listing enquiry
 *
 * Admin Panel management actions:
 *   GET  /api/admin/form-submissions                           -> list submissions with search, filters, tabs, pagination
 *   GET  /api/admin/form-submissions/:id                       -> get submission details & auto-mark read by admin
 *   POST /api/admin/form-submissions                           -> manually create submission (admin/subadmin)
 *   PUT  /api/admin/form-submissions/:id/status                -> update status with notes and activity history
 *   POST /api/admin/form-submissions/:id/read                  -> mark submission as read
 */

import { factories } from "@strapi/strapi";
import { Context } from "koa";
import { logAdminActivity } from "../../../utils/admin-activity-log";

const ENQUIRY_UID = "api::gym-enquiry.gym-enquiry" as any;
const CLUB_UID = "api::club-owner.club-owner" as any;

const ALLOWED_RADII = [5, 10];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DUPLICATE_WINDOW_MS = 24 * 60 * 60 * 1000;

type Club = {
  documentId: string;
  clubName: string | null;
  city: string | null;
  clubAddress: string | null;
  clubCategory: string | null;
  latitude: string | null;
  longitude: string | null;
};

function siteKeyOk(ctx: Context) {
  const expected = process.env.WEBSITE_ENQUIRY_KEY;
  if (!expected) return true;
  return ctx.request.header["x-site-key"] === expected;
}

function toNum(v: unknown): number | null {
  if (v === null || v === undefined || String(v).trim() === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function validCoords(lat: number | null, lng: number | null) {
  return (
    lat !== null && lng !== null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
  );
}

/** Great-circle distance in km. */
function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

const clean = (v: unknown, max: number) =>
  String(v ?? "")
    .trim()
    .slice(0, max);

async function approvedClubs(
  strapi: any,
  where: Record<string, unknown> = {},
): Promise<Club[]> {
  return strapi.db.query(CLUB_UID).findMany({
    select: [
      "documentId",
      "clubName",
      "city",
      "clubAddress",
      "clubCategory",
      "latitude",
      "longitude",
    ],
    where: { ...where, user: { verification_status: "approved" } },
    orderBy: { clubName: "asc" },
  });
}

/** Shape sent to the website: no coordinates, no owner contact details. */
function publicGym(c: Club, distanceKm: number | null = null) {
  return {
    id: c.documentId,
    name: c.clubName || "Unnamed gym",
    city: c.city || null,
    address: c.clubAddress || null,
    category: c.clubCategory || null,
    distanceKm: distanceKm === null ? null : Math.round(distanceKm * 10) / 10,
  };
}

/** Upload files through Strapi upload plugin service. */
async function uploadFiles(strapi: any, files: any): Promise<number[]> {
  if (!files) return [];
  const fileList = Array.isArray(files) ? files : [files];
  const uploadedIds: number[] = [];
  for (const file of fileList) {
    if (!file) continue;
    try {
      const uploaded = await strapi.plugin("upload").service("upload").upload({
        data: {},
        files: file,
      });
      if (Array.isArray(uploaded)) {
        uploaded.forEach((u: any) => {
          if (u?.id) uploadedIds.push(u.id);
        });
      } else if (uploaded?.id) {
        uploadedIds.push(uploaded.id);
      }
    } catch (err) {
      strapi.log.warn("[gym-enquiry] photo upload warning:", err);
    }
  }
  return uploadedIds;
}

/** Helper to resolve current user's role and admin permissions */
async function resolveUserRole(strapi: any, user: any) {
  if (!user) return { roleName: "Guest", isAdmin: false, isSubAdmin: false };
  const fullUser = await strapi.db
    .query("plugin::users-permissions.user")
    .findOne({
      where: { id: user.id },
      populate: { role: true },
    });
  const roleName = fullUser?.role?.name || fullUser?.role?.type || "Admin";
  const normalized = roleName.toLowerCase().replace(/[\s_-]+/g, "");
  const isSuperAdmin = normalized === "superadmin" || normalized === "admin";
  const isSubAdmin =
    normalized.includes("subadmin") ||
    normalized === "sub-admin" ||
    normalized === "staff" ||
    normalized === "manager";

  return {
    user: fullUser,
    roleName,
    isAdmin: isSuperAdmin,
    isSubAdmin,
  };
}

export default factories.createCoreController(ENQUIRY_UID, ({ strapi }) => ({
  /* ========================================================================
     PUBLIC WEBSITE ACTIONS
  ======================================================================== */

  async websiteGyms(ctx: Context) {
    if (!siteKeyOk(ctx)) return ctx.forbidden("Invalid site key");
    try {
      const q = ctx.query as Record<string, string>;
      const lat = toNum(q.lat ?? q.latitude);
      const lng = toNum(q.lng ?? q.lon ?? q.longitude);

      if (validCoords(lat, lng)) {
        const radius = ALLOWED_RADII.includes(Number(q.radius))
          ? Number(q.radius)
          : 10;
        const gyms = (await approvedClubs(strapi))
          .map((c) => {
            const cLat = toNum(c.latitude);
            const cLng = toNum(c.longitude);
            if (!validCoords(cLat, cLng)) return null;
            return { club: c, d: haversineKm(lat!, lng!, cLat!, cLng!) };
          })
          .filter((x): x is { club: Club; d: number } => !!x && x.d <= radius)
          .sort((a, b) => a.d - b.d)
          .slice(0, 50)
          .map((x) => publicGym(x.club, x.d));
        return ctx.send({ mode: "nearby", radiusKm: radius, data: gyms });
      }

      const city = clean(q.city, 80);
      if (city) {
        const gyms = (
          await approvedClubs(strapi, { city: { $eqi: city } })
        ).map((c) => publicGym(c));
        return ctx.send({ mode: "city", city, data: gyms });
      }

      return ctx.badRequest("Send lat & lng (with radius 5 or 10) or a city.");
    } catch (err) {
      strapi.log.error("[website-enquiry] gyms failed", err);
      return ctx.internalServerError("Could not load gyms");
    }
  },

  async websiteCities(ctx: Context) {
    if (!siteKeyOk(ctx)) return ctx.forbidden("Invalid site key");
    try {
      const counts = new Map<string, { name: string; gyms: number }>();
      for (const c of await approvedClubs(strapi)) {
        const name = (c.city || "").trim();
        if (!name) continue;
        const key = name.toLowerCase();
        const entry = counts.get(key) ?? { name, gyms: 0 };
        entry.gyms += 1;
        counts.set(key, entry);
      }
      const data = [...counts.values()].sort((a, b) =>
        a.name.localeCompare(b.name),
      );
      return ctx.send({ data });
    } catch (err) {
      strapi.log.error("[website-enquiry] cities failed", err);
      return ctx.internalServerError("Could not load cities");
    }
  },

  /** Public Customer Enquiry Submission */
  async websiteSubmit(ctx: Context) {
    if (!siteKeyOk(ctx)) return ctx.forbidden("Invalid site key");
    try {
      const body: any = (ctx.request as any).body ?? {};
      const fullName = clean(body.fullName, 120);
      const email = clean(body.email, 160).toLowerCase();
      const phone = clean(body.phone, 20);
      const locationMethod = body.locationMethod === "gps" ? "gps" : "manual";
      const lat = toNum(body.latitude);
      const lng = toNum(body.longitude);
      const radius = ALLOWED_RADII.includes(Number(body.radiusKm))
        ? Number(body.radiusKm)
        : null;
      const hasCoords = locationMethod === "gps" && validCoords(lat, lng);

      if (fullName.length < 2) return ctx.badRequest("Please enter your name.");
      if (!EMAIL_RE.test(email))
        return ctx.badRequest("Please enter a valid email address.");
      if (!/^\+?[0-9 ]{10,16}$/.test(phone))
        return ctx.badRequest("Please enter a valid phone number.");

      const isListing = body.gymSource === "listing";
      let gymData: Record<string, unknown>;
      let duplicateWhere: Record<string, unknown>;

      if (isListing) {
        // Gym from website listing
        const listingId = clean(body.listingId, 32);
        const gymName = clean(body.gymName, 160);
        if (!listingId || !gymName)
          return ctx.badRequest("Please choose a gym.");
        const d = toNum(body.distanceKm);
        gymData = {
          gymSource: "listing",
          listingId,
          clubName: gymName,
          gymAddress: clean(body.gymAddress, 255) || null,
          city: clean(body.gymCity, 80) || null,
          distanceKm:
            hasCoords && d !== null && d >= 0 && d <= 50
              ? Math.round(d * 100) / 100
              : null,
        };
        duplicateWhere = { listingId };
      } else {
        // Approved Fitfob partner gym (club-owner).
        const gymId = clean(body.gymId, 64);
        if (!gymId) return ctx.badRequest("Please choose a gym.");
        const [club] = await approvedClubs(strapi, { documentId: gymId });
        if (!club)
          return ctx.badRequest(
            "That gym is not available. Please choose another.",
          );
        const cLat = toNum(club.latitude);
        const cLng = toNum(club.longitude);
        gymData = {
          gymSource: "partner",
          club_owner: { connect: [{ documentId: club.documentId }] },
          clubName: club.clubName,
          gymAddress: club.clubAddress,
          city: club.city,
          distanceKm:
            hasCoords && validCoords(cLat, cLng)
              ? Math.round(haversineKm(lat!, lng!, cLat!, cLng!) * 100) / 100
              : null,
        };
        duplicateWhere = { club_owner: { documentId: gymId } };
      }

      // Check duplicates within 24h
      const since = new Date(Date.now() - DUPLICATE_WINDOW_MS).toISOString();
      const existing = await strapi.db.query(ENQUIRY_UID).findOne({
        select: ["documentId"],
        where: { email, ...duplicateWhere, createdAt: { $gte: since } },
      });
      if (existing) return ctx.send({ ok: true, duplicate: true });

      const requestId = `FF-${Math.floor(10000 + Math.random() * 89999)}`;

      await strapi.documents(ENQUIRY_UID).create({
        data: {
          fullName,
          email,
          phone,
          userType: "customer",
          submissionSource: "website",
          ...gymData,
          locationMethod,
          latitude: hasCoords ? lat : null,
          longitude: hasCoords ? lng : null,
          searchRadiusKm: hasCoords ? radius : null,
          enquiryStatus: "new",
          source: "website",
          requestId,
          read_by_admins: [],
          activity_history: [
            {
              action: "submitted",
              toStatus: "new",
              notes: "Submitted via website customer enquiry",
              timestamp: new Date().toISOString(),
            },
          ],
        },
      });

      return ctx.send({ ok: true, requestId });
    } catch (err) {
      strapi.log.error("[website-enquiry] submit failed", err);
      return ctx.internalServerError("Could not save your enquiry");
    }
  },

  /** Public Gym Owner Listing Submission (/list-your-gym) */
  async websiteListYourGym(ctx: Context) {
    if (!siteKeyOk(ctx)) return ctx.forbidden("Invalid site key");
    try {
      const rawBody = (ctx.request as any).body ?? {};
      const rawFiles = (ctx.request as any).files ?? {};

      // Body can be JSON or form-data fields
      let body: any = rawBody;
      if (typeof rawBody.data === "string") {
        try {
          body = JSON.parse(rawBody.data);
        } catch {
          body = rawBody;
        }
      }

      const gymName = clean(body.gymName, 160);
      const address = clean(body.address || body.gymAddress, 255);
      const city = clean(body.city, 80);
      const pincode = clean(body.pincode, 10);
      const monthlyFee = clean(body.monthlyFee, 40);

      const firstName = clean(body.firstName, 60);
      const lastName = clean(body.lastName, 60);
      const email = clean(body.email, 160).toLowerCase();
      const mobile = clean(body.mobile || body.phone, 20);
      const role = clean(body.role || body.ownerRole, 60) || "Owner";

      const openingHours = clean(body.openingHours, 120);

      let gymTypes: string[] = [];
      if (Array.isArray(body.gymTypes)) {
        gymTypes = body.gymTypes.map((t: any) => clean(t, 40)).filter(Boolean);
      } else if (typeof body.gymTypes === "string") {
        try {
          gymTypes = JSON.parse(body.gymTypes);
        } catch {
          gymTypes = body.gymTypes
            .split(",")
            .map((s: string) => s.trim())
            .filter(Boolean);
        }
      }

      let amenities: string[] = [];
      if (Array.isArray(body.amenities)) {
        amenities = body.amenities
          .map((a: any) => clean(a, 60))
          .filter(Boolean);
      } else if (typeof body.amenities === "string") {
        try {
          amenities = JSON.parse(body.amenities);
        } catch {
          amenities = body.amenities
            .split(",")
            .map((s: string) => s.trim())
            .filter(Boolean);
        }
      }

      if (!gymName || gymName.length < 2)
        return ctx.badRequest("Please enter your gym name.");
      if (!address || address.length < 3)
        return ctx.badRequest("Please enter your gym address.");
      if (!city || city.length < 2)
        return ctx.badRequest("Please enter your city.");
      if (!pincode) return ctx.badRequest("Please enter a valid pincode.");
      if (!firstName) return ctx.badRequest("Please enter your first name.");
      if (!EMAIL_RE.test(email))
        return ctx.badRequest("Please enter a valid email address.");
      if (!mobile) return ctx.badRequest("Please enter a valid mobile number.");

      // Process uploaded photos
      let photoIds: number[] = [];
      if (body.photoIds) {
        const rawIds = Array.isArray(body.photoIds)
          ? body.photoIds
          : [body.photoIds];
        photoIds.push(
          ...rawIds
            .map((id: any) => Number(id))
            .filter((n: number) => !isNaN(n)),
        );
      }
      const uploadedFileIds = await uploadFiles(
        strapi,
        rawFiles.photos || rawFiles.images || rawFiles.files,
      );
      photoIds = [...photoIds, ...uploadedFileIds];

      const requestId = `FF-${Math.floor(10000 + Math.random() * 89999)}`;
      const fullName = `${firstName} ${lastName}`.trim();

      const created = await strapi.documents(ENQUIRY_UID).create({
        data: {
          fullName,
          firstName,
          lastName,
          email,
          phone: mobile,
          userType: "gym_owner",
          submissionSource: "website",
          ownerRole: role,
          clubName: gymName,
          gymAddress: address,
          city,
          pincode,
          monthlyFee: monthlyFee || null,
          gymTypes,
          amenities,
          openingHours: openingHours || null,
          photos: photoIds.length > 0 ? photoIds : null,
          requestId,
          gymSource: "direct",
          enquiryStatus: "new",
          source: "website",
          read_by_admins: [],
          activity_history: [
            {
              action: "submitted",
              toStatus: "new",
              notes: "Submitted via website gym owner onboarding form",
              timestamp: new Date().toISOString(),
            },
          ],
        },
      });

      return ctx.send({
        ok: true,
        requestId,
        id: (created as any)?.id,
        documentId: (created as any)?.documentId,
      });
    } catch (err) {
      strapi.log.error("[website-enquiry] list-your-gym failed", err);
      return ctx.internalServerError("Could not save gym listing");
    }
  },

  /* ========================================================================
     ADMIN PANEL MANAGEMENT ACTIONS
  ======================================================================== */

  /** List all form submissions with tabs (All, Unread, Read), filters, search, sorting & pagination */
  async adminListSubmissions(ctx: Context) {
    try {
      const adminUser = ctx.state.user;
      if (!adminUser) return ctx.unauthorized("Authentication required");

      const roleInfo = await resolveUserRole(strapi, adminUser);
      const q = ctx.query as Record<string, string>;

      const userType = q.userType || q.category; // "customer" | "gym_owner" | "all"
      const readStatus = q.readStatus || "all"; // "all" | "unread" | "read"
      const status = q.status; // "new" | "contacted" | "in_progress" | "verified" | "converted" | "rejected" | "closed"
      const source = q.source || q.submissionSource; // "website" | "admin" | "subadmin"
      const search = (q.search || "").trim();

      const page = Math.max(1, parseInt(q.page || "1", 10) || 1);
      const pageSize = Math.min(
        100,
        Math.max(1, parseInt(q.pageSize || q.rowsPerPage || "10", 10) || 10),
      );

      const sortBy = q.sortBy || "createdAt";
      const sortOrder =
        (q.sortOrder || "desc").toLowerCase() === "asc" ? "asc" : "desc";

      // Base query filters
      const where: Record<string, unknown> = {};

      if (userType && userType !== "all") {
        where.userType = userType;
      }

      if (status && status !== "all") {
        where.enquiryStatus = status;
      }

      if (source && source !== "all") {
        where.submissionSource = source;
      }

      // Fetch candidate records
      const allMatches: any[] = await strapi.db.query(ENQUIRY_UID).findMany({
        where,
        select: [
          "id",
          "documentId",
          "fullName",
          "email",
          "phone",
          "submissionSource",
          "enquiryStatus",
          "source",
          "createdAt",
          "lastName",
          "firstName",
          "requestId",
          "clubName",
          "city",
          "userType",
          "read_by_admins",
        ],
        populate: {
          createdByAdmin: {
            select: ["id", "username", "email", "fullName"],
          },
        },
        orderBy: {
          [sortBy]: sortOrder,
        },
      });

      // Filter by search in-memory for comprehensive multi-field matching
      let filtered = allMatches;
      if (search) {
        const term = search.toLowerCase();
        filtered = filtered.filter((item: any) => {
          const matchFull = (item.fullName || "").toLowerCase().includes(term);
          const matchFirst = (item.firstName || "")
            .toLowerCase()
            .includes(term);
          const matchLast = (item.lastName || "").toLowerCase().includes(term);
          const matchEmail = (item.email || "").toLowerCase().includes(term);
          const matchPhone = (item.phone || "").toLowerCase().includes(term);
          const matchClub = (item.clubName || "").toLowerCase().includes(term);
          const matchCity = (item.city || "").toLowerCase().includes(term);
          const matchReq = (item.requestId || "").toLowerCase().includes(term);
          return (
            matchFull ||
            matchFirst ||
            matchLast ||
            matchEmail ||
            matchPhone ||
            matchClub ||
            matchCity ||
            matchReq
          );
        });
      }

      // Compute read status relative to current admin
      const currentAdminId = adminUser.id;
      const enriched = filtered.map((item: any) => {
        const readers: any[] = Array.isArray(item.read_by_admins)
          ? item.read_by_admins
          : [];
        const isRead = readers.some(
          (r: any) =>
            r &&
            (r.id === currentAdminId ||
              r === currentAdminId ||
              r.userId === currentAdminId),
        );
        return {
          ...item,
          isRead,
          readCount: readers.length,
        };
      });

      // Tab counts
      const countAll = enriched.length;
      const countUnread = enriched.filter((item) => !item.isRead).length;
      const countRead = enriched.filter((item) => item.isRead).length;

      // Filter by tab: unread or read
      let resultRows = enriched;
      if (readStatus === "unread") {
        resultRows = enriched.filter((item) => !item.isRead);
      } else if (readStatus === "read") {
        resultRows = enriched.filter((item) => item.isRead);
      }

      // Apply pagination
      const total = resultRows.length;
      const offset = (page - 1) * pageSize;
      const paginatedData = resultRows.slice(offset, offset + pageSize);
      const totalPages = Math.ceil(total / pageSize);

      return ctx.send({
        data: paginatedData,
        meta: {
          pagination: {
            page,
            pageSize,
            total,
            totalPages,
          },
          counts: {
            all: countAll,
            unread: countUnread,
            read: countRead,
          },
          role: roleInfo.roleName,
          isAdmin: roleInfo.isAdmin,
          isSubAdmin: roleInfo.isSubAdmin,
        },
      });
    } catch (err) {
      strapi.log.error("[admin-form-submission] list failed", err);
      return ctx.internalServerError("Failed to fetch form submissions");
    }
  },

  /** Get single form submission details & automatically mark as read by current admin */
  async adminGetSubmission(ctx: Context) {
    try {
      const adminUser = ctx.state.user;
      if (!adminUser) return ctx.unauthorized("Authentication required");

      const { id } = ctx.params as any;
      if (!id) return ctx.badRequest("Submission ID is required");

      const roleInfo = await resolveUserRole(strapi, adminUser);
      const isNumeric = !isNaN(Number(id)) && /^\d+$/.test(String(id).trim());

      const submission: any = await strapi.db.query(ENQUIRY_UID).findOne({
        where: isNumeric
          ? { id: Number(id) }
          : { documentId: String(id).trim() },
        populate: {
          photos: {
            select: ["id", "url", "name", "size", "mime"],
          },
          createdByAdmin: {
            select: ["id", "username", "email", "fullName", "phoneNumber"],
          },
          club_owner: {
            select: ["id", "documentId", "clubName", "city", "clubAddress"],
          },
        },
      });

      if (!submission) return ctx.notFound("Form submission not found");

      // Auto-append current admin to read_by_admins if not already present
      let readers: any[] = Array.isArray(submission.read_by_admins)
        ? submission.read_by_admins
        : [];
      const alreadyRead = readers.some(
        (r: any) =>
          r &&
          (r.id === adminUser.id ||
            r === adminUser.id ||
            r.userId === adminUser.id),
      );

      if (!alreadyRead) {
        const readerEntry = {
          id: adminUser.id,
          name: adminUser.fullName || adminUser.username || "Admin",
          email: adminUser.email || "",
          role: roleInfo.roleName,
          readAt: new Date().toISOString(),
        };
        readers = [...readers, readerEntry];

        await strapi.db.query(ENQUIRY_UID).update({
          where: { id: submission.id },
          data: {
            read_by_admins: readers,
          },
        });
        submission.read_by_admins = readers;
      }

      return ctx.send({
        data: {
          ...submission,
          isRead: true,
          read_by_admins: readers,
        },
      });
    } catch (err) {
      strapi.log.error("[admin-form-submission] get failed", err);
      return ctx.internalServerError("Failed to fetch form submission details");
    }
  },

  /** Manually add a submission from the admin panel (by Admin or Sub-Admin) */
  async adminCreateSubmission(ctx: Context) {
    try {
      const adminUser = ctx.state.user;
      if (!adminUser) return ctx.unauthorized("Authentication required");

      const roleInfo = await resolveUserRole(strapi, adminUser);
      const body: any = (ctx.request as any).body ?? {};

      const userType = body.userType === "gym_owner" ? "gym_owner" : "customer";
      const submissionSource = roleInfo.isSubAdmin ? "subadmin" : "admin";

      const fullName = clean(
        body.fullName || `${body.firstName || ""} ${body.lastName || ""}`,
        120,
      );
      const email = clean(body.email, 160).toLowerCase();
      const phone = clean(body.phone || body.mobile, 20);

      if (!fullName || fullName.length < 2)
        return ctx.badRequest("Name is required.");
      if (!EMAIL_RE.test(email))
        return ctx.badRequest("Valid email address is required.");
      if (!phone) return ctx.badRequest("Phone number is required.");

      const requestId = `FF-${Math.floor(10000 + Math.random() * 89999)}`;
      const now = new Date().toISOString();

      const created = await strapi.documents(ENQUIRY_UID).create({
        data: {
          fullName,
          firstName: clean(body.firstName, 60) || null,
          lastName: clean(body.lastName, 60) || null,
          email,
          phone,
          userType,
          submissionSource,
          createdByAdmin: adminUser.id,
          ownerRole: clean(body.ownerRole || body.role, 60) || null,
          clubName: clean(body.clubName || body.gymName, 160) || null,
          gymAddress: clean(body.gymAddress || body.address, 255) || null,
          city: clean(body.city, 80) || null,
          pincode: clean(body.pincode, 10) || null,
          monthlyFee: clean(body.monthlyFee, 40) || null,
          gymTypes: Array.isArray(body.gymTypes) ? body.gymTypes : null,
          amenities: Array.isArray(body.amenities) ? body.amenities : null,
          openingHours: clean(body.openingHours, 120) || null,
          photos: Array.isArray(body.photoIds) ? body.photoIds : null,
          requestId,
          enquiryStatus: body.enquiryStatus || "new",
          source: submissionSource,
          notes: clean(body.notes, 1000) || null,
          read_by_admins: [
            {
              id: adminUser.id,
              name: adminUser.fullName || adminUser.username || "Admin",
              email: adminUser.email || "",
              role: roleInfo.roleName,
              readAt: now,
            },
          ],
          activity_history: [
            {
              action: "created",
              toStatus: body.enquiryStatus || "new",
              notes:
                clean(body.notes, 500) ||
                `Created manually by ${roleInfo.roleName} (${adminUser.username})`,
              adminId: adminUser.id,
              adminName: adminUser.fullName || adminUser.username,
              adminRole: roleInfo.roleName,
              timestamp: now,
            },
          ],
        },
      });

      // Log in admin activity logs
      await logAdminActivity({
        adminUserId: adminUser.id,
        actionType: "create",
        entityName: "gym-enquiry",
        entityId: (created as any)?.id,
        description: `Created new ${userType} submission #${requestId} by ${roleInfo.roleName}`,
      });

      return ctx.send({
        ok: true,
        data: created,
      });
    } catch (err) {
      strapi.log.error("[admin-form-submission] create failed", err);
      return ctx.internalServerError("Failed to create submission");
    }
  },

  /** Update submission status with notes and append to activity history */
  async adminUpdateStatus(ctx: Context) {
    try {
      const adminUser = ctx.state.user;
      if (!adminUser) return ctx.unauthorized("Authentication required");

      const { id } = ctx.params as any;
      if (!id) return ctx.badRequest("Submission ID is required");

      const body: any = (ctx.request as any).body ?? {};
      const newStatus = clean(body.status || body.enquiryStatus, 40);
      const notes = clean(body.notes, 1000);

      const validStatuses = [
        "new",
        "contacted",
        "in_progress",
        "verified",
        "converted",
        "rejected",
        "closed",
      ];
      if (!validStatuses.includes(newStatus)) {
        return ctx.badRequest("Invalid status provided");
      }

      const roleInfo = await resolveUserRole(strapi, adminUser);
      const isNumeric = !isNaN(Number(id)) && /^\d+$/.test(String(id).trim());

      const submission: any = await strapi.db.query(ENQUIRY_UID).findOne({
        where: isNumeric
          ? { id: Number(id) }
          : { documentId: String(id).trim() },
      });

      if (!submission) return ctx.notFound("Form submission not found");

      const previousStatus = submission.enquiryStatus || "new";
      const now = new Date().toISOString();

      const historyEntry = {
        action: "status_change",
        fromStatus: previousStatus,
        toStatus: newStatus,
        notes: notes || "",
        adminId: adminUser.id,
        adminName: adminUser.fullName || adminUser.username || "Admin",
        adminRole: roleInfo.roleName,
        timestamp: now,
      };

      const updatedHistory = Array.isArray(submission.activity_history)
        ? [...submission.activity_history, historyEntry]
        : [historyEntry];

      const updated = await strapi.db.query(ENQUIRY_UID).update({
        where: { id: submission.id },
        data: {
          enquiryStatus: newStatus,
          activity_history: updatedHistory,
          ...(notes ? { notes } : {}),
        },
      });

      // Audit log
      await logAdminActivity({
        adminUserId: adminUser.id,
        actionType: "update",
        entityName: "gym-enquiry",
        entityId: submission.id,
        description: `Submission #${
          submission.requestId || submission.id
        } status changed from ${previousStatus} to ${newStatus}`,
      });

      return ctx.send({
        ok: true,
        data: {
          ...updated,
          activity_history: updatedHistory,
        },
      });
    } catch (err) {
      strapi.log.error("[admin-form-submission] update status failed", err);
      return ctx.internalServerError("Failed to update status");
    }
  },

  /** Mark submission as read by current admin */
  async adminMarkRead(ctx: Context) {
    try {
      const adminUser = ctx.state.user;
      if (!adminUser) return ctx.unauthorized("Authentication required");

      const { id } = ctx.params as any;
      if (!id) return ctx.badRequest("Submission ID is required");

      const roleInfo = await resolveUserRole(strapi, adminUser);
      const isNumeric = !isNaN(Number(id)) && /^\d+$/.test(String(id).trim());

      const submission: any = await strapi.db.query(ENQUIRY_UID).findOne({
        where: isNumeric
          ? { id: Number(id) }
          : { documentId: String(id).trim() },
        select: ["id", "read_by_admins"],
      });

      if (!submission) return ctx.notFound("Form submission not found");

      let readers: any[] = Array.isArray(submission.read_by_admins)
        ? submission.read_by_admins
        : [];
      const alreadyRead = readers.some(
        (r: any) =>
          r &&
          (r.id === adminUser.id ||
            r === adminUser.id ||
            r.userId === adminUser.id),
      );

      if (!alreadyRead) {
        readers = [
          ...readers,
          {
            id: adminUser.id,
            name: adminUser.fullName || adminUser.username || "Admin",
            email: adminUser.email || "",
            role: roleInfo.roleName,
            readAt: new Date().toISOString(),
          },
        ];

        await strapi.db.query(ENQUIRY_UID).update({
          where: { id: submission.id },
          data: { read_by_admins: readers },
        });
      }

      return ctx.send({
        ok: true,
        message: "Marked as read",
        read_by_admins: readers,
      });
    } catch (err) {
      strapi.log.error("[admin-form-submission] mark read failed", err);
      return ctx.internalServerError("Failed to mark submission as read");
    }
  },
}));
