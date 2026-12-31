import { Router } from "express";
import { createHash, randomBytes } from "node:crypto";
import {
  CreateBusinessResponse,
  CreateBusinessBody,
  GetAdminBusinessesResponse,
  GetAdminEmailLogResponse,
  GetMyBusinessesResponse,
  GetPublicBusinessesResponse,
  ReviewBusinessBody,
  ReviewBusinessMediaBody,
  ReviewBusinessMediaResponse,
  ReviewBusinessResponse,
  SetAdminBusinessPauseResponse,
  SetAdminBusinessPauseBody,
  SetBusinessPauseResponse,
  SetBusinessPauseBody,
  UpdateBusinessResponse,
  UpdateBusinessBody,
  UpdateBusinessParams,
} from "@workspace/api-zod";
import {
  and,
  db,
  desc,
  eq,
  guardianApprovalsTable,
  businessesTable,
  isNull,
  studentProfilesTable,
  usersTable,
} from "@workspace/db";
import {
  getAccount,
  requireAccount,
  requireRole,
  requireSignedIn,
} from "../lib/authorization";
import { isPhotoObjectPath, MAX_IMAGE_BYTES, photoInfo, readPhoto } from "../lib/photo-storage";
import { readWebpInfo } from "../lib/webp";
import { getPublicOrigin as buildPublicOrigin } from "../lib/public-origin";
// @ts-ignore - this module preserves the original JavaScript email delivery helper.
import { getEmailLog, sendEmail, sendNotification } from "../lib/notify.js";

import { createRateLimiter } from "../lib/rate-limit";

const router = Router();
const studentAccess = [requireSignedIn, requireAccount, requireRole("student")];
const adminAccess = [requireSignedIn, requireAccount, requireRole("admin")];

function toPhotoUrl(objectPath: string) {
  return `/api/storage/objects/${objectPath.replace(/^\/objects\//, "")}`;
}

function toStudentBusiness(business: typeof businessesTable.$inferSelect, ownerName: string) {
  return {
    id: business.id,
    name: business.name,
    category: business.category,
    description: business.description,
    pricingText: business.pricingText,
    studentName: ownerName.split(/\s+/)[0] || "Student",
    photoPaths: business.photoPaths,
    photoUrls: business.photoPaths.map(toPhotoUrl),
    logoPath: business.logoPath ?? null,
    logoUrl: business.logoPath ? toPhotoUrl(business.logoPath) : null,
    hasPendingMedia: Boolean(business.pendingMedia),
    pendingPhotoPaths: business.pendingMedia?.photoPaths ?? [],
    pendingPhotoUrls: (business.pendingMedia?.photoPaths ?? []).map(toPhotoUrl),
    pendingLogoPath: business.pendingMedia?.logoPath ?? null,
    pendingLogoUrl: business.pendingMedia?.logoPath ? toPhotoUrl(business.pendingMedia.logoPath) : null,
    status: business.status,
    rejectionReason: business.rejectionReason,
    pausedBy: business.pausedBy,
    createdAt: business.createdAt.toISOString(),
    updatedAt: business.updatedAt.toISOString(),
  };
}

function toAdminBusiness(row: {
  business: typeof businessesTable.$inferSelect;
  ownerName: string;
  ownerEmail: string;
  age: number;
  privateAddress: string;
  guardianName: string;
  guardianEmail: string;
}) {
  return {
    ...toStudentBusiness(row.business, row.ownerName),
    ownerName: row.ownerName,
    ownerEmail: row.ownerEmail,
    age: row.age,
    privateAddress: row.privateAddress,
    guardianName: row.guardianName,
    guardianEmail: row.guardianEmail,
  };
}

async function getAdminBusiness(businessId: string) {
  const [row] = await db
    .select({
      business: businessesTable,
      ownerName: usersTable.name,
      ownerEmail: usersTable.email,
      age: studentProfilesTable.age,
      privateAddress: studentProfilesTable.homeAddress,
      guardianName: studentProfilesTable.guardianName,
      guardianEmail: studentProfilesTable.guardianEmail,
    })
    .from(businessesTable)
    .innerJoin(usersTable, eq(usersTable.id, businessesTable.ownerId))
    .innerJoin(studentProfilesTable, eq(studentProfilesTable.userId, businessesTable.ownerId))
    .where(eq(businessesTable.id, businessId))
    .limit(1);
  return row ? toAdminBusiness(row) : null;
}

async function validatePhotoPaths(paths: string[], ownerId: string) {
  if (paths.length > 3) return false;
  const ownUploadPrefix = `/objects/uploads/${ownerId}/`;
  for (const path of paths) {
    if (
      typeof path !== "string" ||
      !path.startsWith(ownUploadPrefix) ||
      !isPhotoObjectPath(path)
    ) {
      return false;
    }
    try {
      const info = await photoInfo(path);
      if (!info || info.contentType !== "image/webp" || info.size > MAX_IMAGE_BYTES) {
        return false;
      }
      const imageBytes = await readPhoto(path);
      const imageInfo = imageBytes ? readWebpInfo(imageBytes) : null;
      if (!imageInfo || imageInfo.width > 1600) {
        return false;
      }
    } catch {
      return false;
    }
  }
  return true;
}

// Photos are stored privately from the moment they are uploaded, and who may
// see each one is decided per request from the businesses table (see
// routes/storage.ts), so there is no separate per-file permission to set.
async function setPrivatePhotoOwners(_paths: string[], _ownerId: string) {}

async function emailAdminAboutBusiness(
  business: typeof businessesTable.$inferSelect,
  ownerName: string,
  ownerEmail: string,
  profile: {
    age: number;
    homeAddress: string;
    guardianName: string;
    guardianEmail: string;
  },
) {
  await sendNotification({
    subject: `Business review needed: ${business.name}`,
    intro: "A student business is ready for administrator review.",
    replyTo: ownerEmail,
    rows: [
      ["Student", `${ownerName} (${ownerEmail}), age ${profile.age}`],
      ["Business", business.name],
      ["Category", business.category],
      ["Description", business.description],
      ["Pricing", business.pricingText],
      ["Home address (private)", profile.homeAddress],
      ["Guardian", `${profile.guardianName} <${profile.guardianEmail}>`],
    ],
  });
}

router.get("/businesses/public", async (req, res) => {
  try {
    const rows = await db
      .select({
        business: businessesTable,
        ownerName: usersTable.name,
      })
      .from(businessesTable)
      .innerJoin(usersTable, eq(usersTable.id, businessesTable.ownerId))
      .where(eq(businessesTable.status, "live"))
      .orderBy(desc(businessesTable.createdAt));
    res.json(
      GetPublicBusinessesResponse.parse({
        businesses: rows.map(({ business, ownerName }) => {
        const student = toStudentBusiness(business, ownerName);
        return {
          id: student.id,
          name: student.name,
          category: student.category,
          description: student.description,
          pricingText: student.pricingText,
          studentName: student.studentName,
          photoUrls: student.photoUrls,
          logoUrl: student.logoUrl,
        };
        }),
      }),
    );
  } catch (error) {
    req.log.error({ err: error }, "Could not load public Launch Lane businesses");
    res.status(500).json({ error: "We couldn't load listings. Please try again." });
  }
});

router.get("/businesses/mine", ...studentAccess, async (req, res) => {
  const account = getAccount(res);
  try {
    const rows = await db
      .select({ business: businessesTable, ownerName: usersTable.name })
      .from(businessesTable)
      .innerJoin(usersTable, eq(usersTable.id, businessesTable.ownerId))
      .where(eq(businessesTable.ownerId, account.user.id))
      .orderBy(desc(businessesTable.createdAt));
    res.json(
      GetMyBusinessesResponse.parse({
        businesses: rows.map(({ business, ownerName }) =>
          toStudentBusiness(business, ownerName),
        ),
      }),
    );
  } catch (error) {
    req.log.error({ err: error }, "Could not load student businesses");
    res.status(500).json({ error: "We couldn't load your businesses. Please try again." });
  }
});

const businessLimiter = createRateLimiter({
  name: "business",
  windowMs: 60 * 60 * 1000,
  limit: 10,
  message: "Too many new businesses. Please wait an hour and try again.",
});

router.post("/businesses", businessLimiter, ...studentAccess, async (req, res) => {
  const account = getAccount(res);
  const parsed = CreateBusinessBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Check the business name, category, description, pricing, and photos." });
    return;
  }

  try {
    const [profile] = await db
      .select()
      .from(studentProfilesTable)
      .where(eq(studentProfilesTable.userId, account.user.id))
      .limit(1);
    if (!profile) {
      res.status(403).json({ error: "Complete your student profile before creating a business." });
      return;
    }
    if (!(await validatePhotoPaths(parsed.data.photoPaths, account.user.id))) {
      res.status(400).json({ error: "Photos must be your own resized WebP uploads and no larger than 210 KB each." });
      return;
    }
    const logoPath = parsed.data.logoPath ?? null;
    if (logoPath && !(await validatePhotoPaths([logoPath], account.user.id))) {
      res.status(400).json({ error: "The logo must be your own resized WebP upload and no larger than 210 KB." });
      return;
    }
    await setPrivatePhotoOwners(parsed.data.photoPaths, account.user.id);
    const [business] = await db
      .insert(businessesTable)
      .values({
        ownerId: account.user.id,
        ...parsed.data,
        logoPath,
        status: "pending_review",
      })
      .returning();
    const result = toStudentBusiness(business, account.user.name);
    await emailAdminAboutBusiness(business, account.user.name, account.user.email, profile);
    res.status(201).json(CreateBusinessResponse.parse(result));
  } catch (error) {
    req.log.error({ err: error }, "Could not create Launch Lane business");
    res.status(500).json({ error: "We couldn't save your business. Please try again." });
  }
});

router.patch("/businesses/:businessId", ...studentAccess, async (req, res) => {
  const account = getAccount(res);
  const params = UpdateBusinessParams.safeParse(req.params);
  const parsed = UpdateBusinessBody.safeParse(req.body);
  if (!params.success || !parsed.success || Object.keys(parsed.data).length === 0) {
    res.status(400).json({ error: "Enter at least one valid business update." });
    return;
  }

  try {
    const [business] = await db
      .select()
      .from(businessesTable)
      .where(
        and(
          eq(businessesTable.id, params.data.businessId),
          eq(businessesTable.ownerId, account.user.id),
        ),
      )
      .limit(1);
    if (!business) {
      res.status(404).json({ error: "Business not found." });
      return;
    }
    // Approved businesses (live or paused) keep their current photos/logo on
    // the listing; new ones wait in pendingMedia for admin review.
    const approved = business.status === "live" || business.status === "paused";
    const baseMedia = approved && business.pendingMedia
      ? business.pendingMedia
      : { photoPaths: business.photoPaths, logoPath: business.logoPath };
    const nextPhotos = parsed.data.photoPaths ?? baseMedia.photoPaths;
    if (!(await validatePhotoPaths(nextPhotos, account.user.id))) {
      res.status(400).json({ error: "Photos must be your own resized WebP uploads and no larger than 210 KB each." });
      return;
    }
    await setPrivatePhotoOwners(nextPhotos, account.user.id);
    const nextLogo = parsed.data.logoPath === undefined ? baseMedia.logoPath : parsed.data.logoPath;
    if (nextLogo && nextLogo !== business.logoPath && !(await validatePhotoPaths([nextLogo], account.user.id))) {
      res.status(400).json({ error: "The logo must be your own resized WebP upload and no larger than 210 KB." });
      return;
    }

    const nameOrCategoryChanged =
      (parsed.data.name !== undefined && parsed.data.name !== business.name) ||
      (parsed.data.category !== undefined && parsed.data.category !== business.category);
    const editableContentChanged =
      (parsed.data.description !== undefined && parsed.data.description !== business.description) ||
      (parsed.data.pricingText !== undefined && parsed.data.pricingText !== business.pricingText) ||
      (parsed.data.photoPaths !== undefined &&
        JSON.stringify(parsed.data.photoPaths) !== JSON.stringify(business.photoPaths)) ||
      nextLogo !== business.logoPath;
    const mediaDiffersFromLive =
      JSON.stringify(nextPhotos) !== JSON.stringify(business.photoPaths) ||
      (nextLogo ?? null) !== (business.logoPath ?? null);
    let status = business.status;
    let pausedBy = business.pausedBy;
    let rejectionReason = business.rejectionReason;
    const revokeGuardianApproval =
      nameOrCategoryChanged ||
      (business.status === "pending_guardian" && editableContentChanged);
    if (nameOrCategoryChanged || business.status === "rejected" || revokeGuardianApproval) {
      status = "pending_review";
      pausedBy = null;
      rejectionReason = null;
    }

    const updated = await db.transaction(async (tx) => {
      if (revokeGuardianApproval) {
        await tx
          .update(guardianApprovalsTable)
          .set({ consumedAt: new Date() })
          .where(
            and(
              eq(guardianApprovalsTable.targetType, "business"),
              eq(guardianApprovalsTable.targetId, business.id),
              isNull(guardianApprovalsTable.consumedAt),
            ),
          );
      }
      const { photoPaths: _photos, logoPath: _logo, ...textFields } = parsed.data;
      const stillApproved = approved && status === business.status;
      const media = stillApproved
        ? {
            photoPaths: business.photoPaths,
            logoPath: business.logoPath,
            pendingMedia: mediaDiffersFromLive
              ? { photoPaths: nextPhotos, logoPath: nextLogo ?? null }
              : null,
          }
        : { photoPaths: nextPhotos, logoPath: nextLogo ?? null, pendingMedia: null };
      const [row] = await tx
        .update(businessesTable)
        .set({
          ...textFields,
          ...media,
          status,
          pausedBy,
          rejectionReason,
          updatedAt: new Date(),
        })
        .where(eq(businessesTable.id, business.id))
        .returning();
      return row;
    });
    if (
      updated.status === "live" &&
      (updated.description !== business.description || updated.pricingText !== business.pricingText)
    ) {
      await sendNotification({
        subject: `Live listing edited: ${updated.name}`,
        intro: "A student edited the text of a live listing. The change is already public; pause the listing on /admin if it isn't okay.",
        replyTo: account.user.email,
        rows: [
          ["Owner", `${account.user.name} (${account.user.email})`],
          ["Description", updated.description],
          ["Pricing", updated.pricingText],
        ],
      });
    }
    const newlyPendingMedia =
      updated.pendingMedia &&
      JSON.stringify(updated.pendingMedia) !== JSON.stringify(business.pendingMedia);
    if (newlyPendingMedia) {
      await sendNotification({
        subject: `Photo review needed: ${updated.name}`,
        intro: "An approved student business changed its photos or logo. The listing keeps its current images until you approve the new ones on /admin.",
        replyTo: account.user.email,
        rows: [
          ["Business", updated.name],
          ["Owner", `${account.user.name} (${account.user.email})`],
          ["New photos", String(updated.pendingMedia?.photoPaths.length ?? 0)],
          ["Logo", updated.pendingMedia?.logoPath ? "New or kept logo" : "No logo"],
        ],
      });
    }
    if (status === "pending_review" && business.status !== "pending_review") {
      const [profile] = await db
        .select()
        .from(studentProfilesTable)
        .where(eq(studentProfilesTable.userId, account.user.id))
        .limit(1);
      if (profile) {
        await emailAdminAboutBusiness(updated, account.user.name, account.user.email, profile);
      }
    }
    res.json(UpdateBusinessResponse.parse(toStudentBusiness(updated, account.user.name)));
  } catch (error) {
    req.log.error({ err: error }, "Could not update student business");
    res.status(500).json({ error: "We couldn't update your business. Please try again." });
  }
});

router.post("/businesses/:businessId/pause", ...studentAccess, async (req, res) => {
  const account = getAccount(res);
  const params = UpdateBusinessParams.safeParse(req.params);
  const parsed = SetBusinessPauseBody.safeParse(req.body);
  if (!params.success || !parsed.success) {
    res.status(400).json({ error: "Invalid pause request." });
    return;
  }
  try {
    const [business] = await db
      .select()
      .from(businessesTable)
      .where(
        and(
          eq(businessesTable.id, params.data.businessId),
          eq(businessesTable.ownerId, account.user.id),
        ),
      )
      .limit(1);
    if (!business) {
      res.status(404).json({ error: "Business not found." });
      return;
    }
    if (
      (parsed.data.paused && business.status !== "live") ||
      (!parsed.data.paused &&
        (business.status !== "paused" || business.pausedBy !== "student"))
    ) {
      res.status(409).json({ error: "Only a live business can be paused, and only a student-paused business can be resumed here." });
      return;
    }
    const [updated] = await db
      .update(businessesTable)
      .set({
        status: parsed.data.paused ? "paused" : "live",
        pausedBy: parsed.data.paused ? "student" : null,
        updatedAt: new Date(),
      })
      .where(eq(businessesTable.id, business.id))
      .returning();
    res.json(SetBusinessPauseResponse.parse(toStudentBusiness(updated, account.user.name)));
  } catch (error) {
    req.log.error({ err: error }, "Could not change student business visibility");
    res.status(500).json({ error: "We couldn't change your business status. Please try again." });
  }
});

router.get("/admin/businesses", ...adminAccess, async (req, res) => {
  try {
    const rows = await db
      .select({
        business: businessesTable,
        ownerName: usersTable.name,
        ownerEmail: usersTable.email,
        age: studentProfilesTable.age,
        privateAddress: studentProfilesTable.homeAddress,
        guardianName: studentProfilesTable.guardianName,
        guardianEmail: studentProfilesTable.guardianEmail,
      })
      .from(businessesTable)
      .innerJoin(usersTable, eq(usersTable.id, businessesTable.ownerId))
      .innerJoin(studentProfilesTable, eq(studentProfilesTable.userId, businessesTable.ownerId))
      .orderBy(desc(businessesTable.createdAt));
    res.json(GetAdminBusinessesResponse.parse({ businesses: rows.map(toAdminBusiness) }));
  } catch (error) {
    req.log.error({ err: error }, "Could not load admin business queue");
    res.status(500).json({ error: "We couldn't load the business review queue." });
  }
});

router.post("/admin/businesses/:businessId/review", ...adminAccess, async (req, res) => {
  const params = UpdateBusinessParams.safeParse(req.params);
  const parsed = ReviewBusinessBody.safeParse(req.body);
  if (!params.success || !parsed.success) {
    res.status(400).json({ error: "Invalid business review request." });
    return;
  }
  const reason = parsed.data.reason?.trim() || "";
  if (parsed.data.action === "reject" && !reason) {
    res.status(400).json({ error: "Add a reason when rejecting a business." });
    return;
  }

  try {
    const current = await getAdminBusiness(params.data.businessId);
    if (!current) {
      res.status(404).json({ error: "Business not found." });
      return;
    }
    if (current.status !== "pending_review") {
      res.status(409).json({ error: "This business is no longer waiting for review." });
      return;
    }

    if (parsed.data.action === "reject") {
      const [updated] = await db
        .update(businessesTable)
        .set({
          status: "rejected",
          rejectionReason: reason,
          pausedBy: null,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(businessesTable.id, current.id),
            eq(businessesTable.status, "pending_review"),
          ),
        )
        .returning();
      if (!updated) {
        res.status(409).json({ error: "This business is no longer waiting for review." });
        return;
      }
      await sendEmail({
        to: [current.ownerEmail],
        cc: [current.guardianEmail],
        subject: `Launch Lane business update: ${current.name}`,
        text: `Your business was not approved yet.\n\nReason: ${reason}\n\nPlease update it in your Launch Lane dashboard and submit it for review again.`,
      });
      res.json(ReviewBusinessResponse.parse(await getAdminBusiness(updated.id)));
      return;
    }

    const token = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const approvalUrl = `${buildPublicOrigin({
      publicAppUrl: process.env.PUBLIC_APP_URL,
      forwardedHost: req.get("x-forwarded-host"),
      host: req.get("host"),
      forwardedProtocol: req.get("x-forwarded-proto"),
    })}/guardian/approval/${token}`;
    const updated = await db.transaction(async (tx) => {
      const [row] = await tx
        .update(businessesTable)
        .set({
          status: "pending_guardian",
          rejectionReason: null,
          pausedBy: null,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(businessesTable.id, current.id),
            eq(businessesTable.status, "pending_review"),
          ),
        )
        .returning();
      if (!row) return null;
      await tx.insert(guardianApprovalsTable).values({
        targetType: "business",
        targetId: row.id,
        tokenHash,
        expiresAt,
      });
      return row;
    });
    if (!updated) {
      res.status(409).json({ error: "This business is no longer waiting for review." });
      return;
    }

    await sendEmail({
      to: [current.guardianEmail],
      subject: `Please review ${current.name} on Launch Lane`,
      text: `Hello ${current.guardianName},\n\n${current.ownerName} has submitted ${current.name} (${current.category}) for a student business listing on Launch Lane. The administrator reviewed it. Please approve or decline the listing here:\n\n${approvalUrl}\n\nThis one-time link expires in seven days.`,
    });
    res.json(ReviewBusinessResponse.parse(await getAdminBusiness(updated.id)));
  } catch (error) {
    req.log.error({ err: error }, "Could not review student business");
    res.status(500).json({ error: "We couldn't complete the review. Please try again." });
  }
});

router.post("/admin/businesses/:businessId/media-review", ...adminAccess, async (req, res) => {
  const params = UpdateBusinessParams.safeParse(req.params);
  const parsed = ReviewBusinessMediaBody.safeParse(req.body);
  if (!params.success || !parsed.success) {
    res.status(400).json({ error: "Invalid photo review request." });
    return;
  }
  const reason = parsed.data.reason?.trim() || "";
  if (parsed.data.action === "reject" && !reason) {
    res.status(400).json({ error: "Add a reason when rejecting photos." });
    return;
  }
  try {
    const current = await getAdminBusiness(params.data.businessId);
    if (!current) {
      res.status(404).json({ error: "Business not found." });
      return;
    }
    const [row] = await db
      .select()
      .from(businessesTable)
      .where(eq(businessesTable.id, current.id))
      .limit(1);
    const pending = row?.pendingMedia;
    if (!row || !pending) {
      res.status(409).json({ error: "There are no new photos waiting for review." });
      return;
    }
    const [updated] = await db
      .update(businessesTable)
      .set(
        parsed.data.action === "approve"
          ? { photoPaths: pending.photoPaths, logoPath: pending.logoPath, pendingMedia: null, updatedAt: new Date() }
          : { pendingMedia: null, updatedAt: new Date() },
      )
      .where(and(eq(businessesTable.id, row.id), eq(businessesTable.updatedAt, row.updatedAt)))
      .returning();
    if (!updated) {
      res.status(409).json({ error: "The photos changed while you were reviewing. Please refresh." });
      return;
    }
    await sendEmail({
      to: [current.ownerEmail],
      cc: [current.guardianEmail],
      subject:
        parsed.data.action === "approve"
          ? `New photos approved: ${current.name}`
          : `New photos not approved: ${current.name}`,
      text:
        parsed.data.action === "approve"
          ? `Your new photos and logo for ${current.name} were approved and are now on your Launch Lane listing.`
          : `Your new photos or logo for ${current.name} were not approved, so your listing keeps its current images.\n\nReason: ${reason}\n\nYou can upload different ones from your Launch Lane dashboard.`,
    });
    res.json(ReviewBusinessMediaResponse.parse(await getAdminBusiness(updated.id)));
  } catch (error) {
    req.log.error({ err: error }, "Could not review business media");
    res.status(500).json({ error: "We couldn't complete the photo review. Please try again." });
  }
});

router.post("/admin/businesses/:businessId/pause", ...adminAccess, async (req, res) => {
  const params = UpdateBusinessParams.safeParse(req.params);
  const parsed = SetAdminBusinessPauseBody.safeParse(req.body);
  if (!params.success || !parsed.success) {
    res.status(400).json({ error: "Invalid business pause request." });
    return;
  }
  try {
    const [business] = await db
      .select()
      .from(businessesTable)
      .where(eq(businessesTable.id, params.data.businessId))
      .limit(1);
    if (!business) {
      res.status(404).json({ error: "Business not found." });
      return;
    }
    if (
      (parsed.data.paused && business.status !== "live" && business.status !== "paused") ||
      (!parsed.data.paused && business.status !== "paused")
    ) {
      res.status(409).json({ error: "Only a live or paused business can be managed here." });
      return;
    }
    await db
      .update(businessesTable)
      .set({
        status: parsed.data.paused ? "paused" : "live",
        pausedBy: parsed.data.paused ? "admin" : null,
        updatedAt: new Date(),
      })
      .where(eq(businessesTable.id, business.id));
    res.json(
      SetAdminBusinessPauseResponse.parse(await getAdminBusiness(business.id)),
    );
  } catch (error) {
    req.log.error({ err: error }, "Could not change administrator business visibility");
    res.status(500).json({ error: "We couldn't change this business status." });
  }
});

router.get("/admin/email-log", ...adminAccess, async (req, res) => {
  try {
    res.json(
      GetAdminEmailLogResponse.parse({
        emails: await getEmailLog(),
        notice: "Showing the latest 500 email attempts stored in the database.",
      }),
    );
  } catch (error) {
    req.log.error({ err: error }, "Could not load administrator email log");
    res.status(500).json({ error: "We couldn't load the email log." });
  }
});

export default router;
