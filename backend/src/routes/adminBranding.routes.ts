import { Router, type NextFunction, type Request, type Response } from "express";
import multer from "multer";
import { adminOf } from "../lib/adminOps.js";
import { AUDIT, writeAuditLog } from "../lib/audit.js";
import { getOrCreateSiteContent, serializeBranding } from "../lib/cms.js";
import {
  deleteCloudinaryAsset,
  uploadBrandingLogo,
} from "../lib/cloudinary.js";
import { ApiError, parseOrThrow } from "../lib/http.js";
import { requireAdmin } from "../middleware/requireAdmin.js";
import { requireCloudinary } from "../middleware/requireCloudinary.js";
import { requireDatabase } from "../middleware/requireDatabase.js";
import { brandingLogoUpload } from "../middleware/upload.js";
import {
  SITE_CONTENT_KEY,
  SiteContentModel,
  type SiteContentShape,
} from "../models/SiteContent.js";
import {
  brandingSettingsUpdateSchema,
  brandingSlotSchema,
} from "../validators/cms.validators.js";

export const adminBrandingRouter: Router = Router();
adminBrandingRouter.use(requireAdmin, requireDatabase);

type BrandingSlot = "navbar" | "footer";

function slotOf(req: Request): BrandingSlot {
  return parseOrThrow(brandingSlotSchema, String(req.params.slot ?? "").trim());
}

function requireLogoFile(req: Request): Express.Multer.File {
  if (!req.file) {
    throw new ApiError(400, "NO_FILE", "Choose a logo image to upload.");
  }
  return req.file;
}

function uploadLogo(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  brandingLogoUpload.single("image")(req, res, (error: unknown) => {
    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      next(
        new ApiError(
          413,
          "BRANDING_LOGO_TOO_LARGE",
          "Logo must be 5 MB or smaller.",
        ),
      );
      return;
    }
    next(error);
  });
}

async function currentContent() {
  const content = await getOrCreateSiteContent();
  return content as unknown as SiteContentShape;
}

/** Current Navbar/Footer branding for the admin panel (no publicIds exposed). */
adminBrandingRouter.get("/", async (_req, res) => {
  const content = await currentContent();
  res.set("Cache-Control", "no-store");
  res.status(200).json({ branding: serializeBranding(content) });
});

/** Upload a new Navbar or Footer logo into CLOUDINARY_FOLDER/branding. */
adminBrandingRouter.post(
  "/logo/:slot",
  requireCloudinary,
  uploadLogo,
  async (req, res) => {
    const slot = slotOf(req);
    const file = requireLogoFile(req);
    const existing = await currentContent();
    const previousPublicId =
      slot === "navbar"
        ? existing.navbarLogoPublicId
        : existing.footerLogoPublicId;

    const uploaded = await uploadBrandingLogo(file);
    const update =
      slot === "navbar"
        ? {
            navbarLogoUrl: uploaded.url,
            navbarLogoPublicId: uploaded.publicId,
            brandingUpdatedAt: new Date(),
          }
        : {
            footerLogoUrl: uploaded.url,
            footerLogoPublicId: uploaded.publicId,
            brandingUpdatedAt: new Date(),
          };

    let updated: SiteContentShape | null = null;
    try {
      const doc = await SiteContentModel.findOneAndUpdate(
        { key: SITE_CONTENT_KEY },
        { $set: update },
        {
          new: true,
          runValidators: true,
          upsert: true,
          setDefaultsOnInsert: true,
        },
      ).lean();
      updated = doc as unknown as SiteContentShape | null;
    } catch (error) {
      await deleteCloudinaryAsset(uploaded.publicId);
      throw error;
    }
    if (!updated) {
      await deleteCloudinaryAsset(uploaded.publicId);
      throw new ApiError(500, "BRANDING_UPDATE_FAILED", "Could not save the logo.");
    }

    if (previousPublicId && previousPublicId !== uploaded.publicId) {
      await deleteCloudinaryAsset(previousPublicId);
    }

    const actor = adminOf(res);
    await writeAuditLog({
      actor,
      action: AUDIT.BRANDING_LOGO_UPDATED,
      targetEntity: "SiteContent",
      targetId: SITE_CONTENT_KEY,
      summary: `Updated the ${slot} logo${previousPublicId ? " and removed the previous Cloudinary asset" : ""}.`,
    });

    res.set("Cache-Control", "no-store");
    res.status(200).json({ branding: serializeBranding(updated) });
  },
);

/** Update alt text and white-tile toggles; never accepts URLs or publicIds. */
adminBrandingRouter.patch("/", async (req, res) => {
  const parsed = parseOrThrow(brandingSettingsUpdateSchema, req.body ?? {});
  const update = {
    ...parsed,
    brandingUpdatedAt: new Date(),
  };
  const doc = await SiteContentModel.findOneAndUpdate(
    { key: SITE_CONTENT_KEY },
    { $set: update },
    {
      new: true,
      runValidators: true,
      upsert: true,
      setDefaultsOnInsert: true,
    },
  ).lean();
  if (!doc) {
    throw new ApiError(500, "BRANDING_UPDATE_FAILED", "Could not save the branding settings.");
  }

  const actor = adminOf(res);
  await writeAuditLog({
    actor,
    action: AUDIT.BRANDING_SETTINGS_UPDATED,
    targetEntity: "SiteContent",
    targetId: SITE_CONTENT_KEY,
    summary: `Updated branding settings: ${Object.keys(parsed).join(", ")}.`,
  });

  res.set("Cache-Control", "no-store");
  res.status(200).json({
    branding: serializeBranding(doc as unknown as SiteContentShape),
  });
});

/** Reset a slot to the default static crest and remove its Cloudinary asset. */
adminBrandingRouter.delete("/logo/:slot", async (req, res) => {
  const slot = slotOf(req);
  const existing = await currentContent();
  const previousPublicId =
    slot === "navbar"
      ? existing.navbarLogoPublicId
      : existing.footerLogoPublicId;
  const update =
    slot === "navbar"
      ? {
          navbarLogoUrl: null,
          navbarLogoPublicId: null,
          brandingUpdatedAt: new Date(),
        }
      : {
          footerLogoUrl: null,
          footerLogoPublicId: null,
          brandingUpdatedAt: new Date(),
        };

  const doc = await SiteContentModel.findOneAndUpdate(
    { key: SITE_CONTENT_KEY },
    { $set: update },
    {
      new: true,
      runValidators: true,
      upsert: true,
      setDefaultsOnInsert: true,
    },
  ).lean();
  if (!doc) {
    throw new ApiError(500, "BRANDING_UPDATE_FAILED", "Could not reset the logo.");
  }

  if (previousPublicId) {
    await deleteCloudinaryAsset(previousPublicId);
  }

  const actor = adminOf(res);
  await writeAuditLog({
    actor,
    action: AUDIT.BRANDING_LOGO_RESET,
    targetEntity: "SiteContent",
    targetId: SITE_CONTENT_KEY,
    summary: `Reset the ${slot} logo to the default crest${previousPublicId ? " and deleted its Cloudinary asset" : ""}.`,
  });

  res.set("Cache-Control", "no-store");
  res.status(200).json({
    branding: serializeBranding(doc as unknown as SiteContentShape),
  });
});
