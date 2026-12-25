import { ApiError } from "./http.js";

/**
 * Strict Google Drive / Docs link parser for Lecture Notes & Previous Exam
 * Questions (zero file uploads). HTTPS only, exact hosts drive.google.com or
 * docs.google.com; shorteners and other hosts are rejected.
 */

export const DRIVE_TYPES = ["FILE", "FOLDER", "DOC", "SHEET", "SLIDES"] as const;
export type DriveType = (typeof DRIVE_TYPES)[number];

export interface ParsedDriveLink {
  driveUrl: string;
  driveType: DriveType;
  driveId: string;
  resourceKey: string | null;
  embedUrl: string | null;
  openUrl: string;
  downloadUrl: string | null;
}

const ID_PATTERN = /^[a-zA-Z0-9_-]{10,}$/;

function invalid(message: string): never {
  throw new ApiError(400, "INVALID_DRIVE_URL", message);
}

function validId(value: string | null | undefined): string | null {
  if (!value) return null;
  return ID_PATTERN.test(value) ? value : null;
}

export function parseDriveUrl(rawUrl: string): ParsedDriveLink {
  const trimmed = rawUrl.trim();
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    invalid("Enter a valid Google Drive or Google Docs URL.");
  }

  if (url.protocol !== "https:") {
    invalid("Only HTTPS Google Drive / Docs links are accepted.");
  }

  const host = url.hostname.toLowerCase();
  if (host !== "drive.google.com" && host !== "docs.google.com") {
    invalid("Only drive.google.com or docs.google.com links are accepted.");
  }

  const segments = url.pathname.split("/").filter(Boolean);
  const resourceKey = url.searchParams.get("resourcekey");
  let driveType: DriveType | null = null;
  let driveId: string | null = null;

  if (host === "drive.google.com") {
    if (segments[0] === "file" && segments[1] === "d") {
      driveType = "FILE";
      driveId = validId(segments[2]);
    } else if (segments[0] === "drive" && segments.includes("folders")) {
      const folderIndex = segments.indexOf("folders");
      driveType = "FOLDER";
      driveId = validId(segments[folderIndex + 1]);
    } else if (segments[0] === "open" || segments[0] === "uc") {
      driveType = "FILE";
      driveId = validId(url.searchParams.get("id"));
    } else if (segments[0] === "drive" && segments[1] === "u" && segments[3] === "folders") {
      driveType = "FOLDER";
      driveId = validId(segments[4]);
    }
  } else if (segments[0] === "document" && segments[1] === "d") {
    driveType = "DOC";
    driveId = validId(segments[2]);
  } else if (segments[0] === "spreadsheets" && segments[1] === "d") {
    driveType = "SHEET";
    driveId = validId(segments[2]);
  } else if (segments[0] === "presentation" && segments[1] === "d") {
    driveType = "SLIDES";
    driveId = validId(segments[2]);
  }

  if (!driveType || !driveId) {
    invalid(
      "Unrecognized Drive/Docs link. Use a file, folder, document, spreadsheet or presentation link.",
    );
  }

  const rkQuery = resourceKey ? `resourcekey=${encodeURIComponent(resourceKey)}` : "";

  let embedUrl: string | null = null;
  let openUrl: string;
  let downloadUrl: string | null = null;

  switch (driveType) {
    case "FILE":
      openUrl = `https://drive.google.com/file/d/${driveId}/view${rkQuery ? `?${rkQuery}` : ""}`;
      embedUrl = `https://drive.google.com/file/d/${driveId}/preview${rkQuery ? `?${rkQuery}` : ""}`;
      downloadUrl = `https://drive.google.com/uc?export=download&id=${driveId}${rkQuery ? `&${rkQuery}` : ""}`;
      break;
    case "FOLDER":
      openUrl = `https://drive.google.com/drive/folders/${driveId}${rkQuery ? `?${rkQuery}` : ""}`;
      embedUrl = buildFolderEmbedUrl({ driveId, resourceKey }, "list");
      downloadUrl = null;
      break;
    case "DOC":
      openUrl = `https://docs.google.com/document/d/${driveId}/edit`;
      embedUrl = `https://docs.google.com/document/d/${driveId}/preview?embedded=true`;
      downloadUrl = `https://docs.google.com/document/d/${driveId}/export?format=pdf`;
      break;
    case "SHEET":
      openUrl = `https://docs.google.com/spreadsheets/d/${driveId}/edit`;
      // Standard Sheets URLs do not support iframe embedding.
      embedUrl = null;
      downloadUrl = `https://docs.google.com/spreadsheets/d/${driveId}/export?format=xlsx`;
      break;
    case "SLIDES":
      openUrl = `https://docs.google.com/presentation/d/${driveId}/embed`;
      embedUrl = `https://docs.google.com/presentation/d/${driveId}/embed`;
      downloadUrl = `https://docs.google.com/presentation/d/${driveId}/export/pdf`;
      break;
  }

  return {
    driveUrl: trimmed,
    driveType,
    driveId,
    resourceKey,
    embedUrl,
    openUrl,
    downloadUrl,
  };
}

/** Folder embeds support a #list / #grid mode, preserving resourcekey. */
export function buildFolderEmbedUrl(
  link: { driveId: string; resourceKey: string | null },
  mode: "list" | "grid",
): string {
  const query = [`id=${encodeURIComponent(link.driveId)}`];
  if (link.resourceKey) {
    query.push(`resourcekey=${encodeURIComponent(link.resourceKey)}`);
  }
  return `https://drive.google.com/embeddedfolderview?${query.join("&")}#${mode}`;
}
