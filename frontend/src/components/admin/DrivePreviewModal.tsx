"use client";

import { useState } from "react";
import type { StudyResource } from "@/types/admin";
import { CinemaModal } from "./CinemaModal";

interface DriveLinkShape {
 title: string;
 driveType: StudyResource["driveType"];
 driveId: string;
 resourceKey: string | null;
 embedUrl: string | null;
 openUrl: string;
 downloadUrl: string | null;
}

function folderEmbedUrl(driveId: string, resourceKey: string | null, mode: "list" | "grid") {
 const query = [`id=${encodeURIComponent(driveId)}`];
 if (resourceKey) query.push(`resourcekey=${encodeURIComponent(resourceKey)}`);
 return `https://drive.google.com/embeddedfolderview?${query.join("&")}#${mode}`;
}

const DRIVE_TYPE_LABEL: Record<StudyResource["driveType"], string> = {
 FILE: "Drive File",
 FOLDER: "Drive Folder",
 DOC: "Google Doc",
 SHEET: "Google Sheet",
 SLIDES: "Google Slides",
};

/**
 * Drive-only preview modal: Files/Docs/Slides embed inline; folders toggle
 * between list and grid; Sheets show no iframe (Google limitation). Every
 * state keeps an "Open in Google Drive" fallback link.
 */
export function DrivePreviewModal({
 open,
 resource,
 onClose,
}: {
 open: boolean;
 resource: DriveLinkShape | null;
 onClose: () => void;
}) {
 const [folderMode, setFolderMode] = useState<"list" | "grid">("list");

 if (!resource) return null;

 const isFolder = resource.driveType === "FOLDER";
 const src =
  isFolder
   ? folderEmbedUrl(resource.driveId, resource.resourceKey, folderMode)
   : resource.embedUrl;
 const sheetUnsupported = resource.driveType === "SHEET";
 const canEmbed = Boolean(src) && !sheetUnsupported;

 return (
  <CinemaModal
   open={open}
   onClose={onClose}
   title={resource.title || "Google Drive Preview"}
   description="See the Google Drive file or folder right here. If it doesn't open, the owner needs to share it as “Anyone with the link → Viewer”."
   maxWidthClass="max-w-5xl"
  >
   <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-3">
    <div className="flex flex-wrap items-center gap-2">
     <span className="rounded-sm bg-surface px-2.5 py-1 text-xs font-medium text-ink-secondary">
      {DRIVE_TYPE_LABEL[resource.driveType]}
     </span>
     {isFolder ? (
      <div
       role="group"
       aria-label="Folder view"
       className="inline-flex overflow-hidden rounded-lg border border-hairline"
      >
       {(["list", "grid"] as const).map((mode) => (
        <button
         key={mode}
         type="button"
         aria-pressed={folderMode === mode}
         onClick={() => setFolderMode(mode)}
         className={`px-3 py-1 text-xs font-semibold capitalize transition-colors ${
          folderMode === mode
           ? "bg-navy text-canvas"
           : "bg-canvas text-ink-secondary hover:text-ink"
         }`}
        >
         {mode === "list" ? "List" : "Grid"}
        </button>
       ))}
      </div>
     ) : null}
    </div>
    <div className="flex flex-wrap items-center gap-2">
     {resource.downloadUrl ? (
      <a
       href={resource.downloadUrl}
       target="_blank"
       rel="noopener noreferrer"
       className="rounded-lg border border-line-strong bg-canvas px-3.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-navy"
      >
       Download ↗
      </a>
     ) : null}
     <a
      href={resource.openUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="rounded-lg bg-navy px-3.5 py-1.5 text-xs font-semibold text-canvas transition-colors hover:bg-navy-hover"
     >
      Open in Google Drive ↗
     </a>
    </div>
   </div>

   <div className="mt-4 overflow-hidden border border-hairline bg-surface">
    {canEmbed ? (
     <iframe
      key={src ?? "embed"}
      src={src ?? undefined}
      title={`${resource.title || "Google Drive"} preview`}
      className="h-[60vh] min-h-[380px] w-full bg-canvas"
      sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms"
      referrerPolicy="no-referrer"
      loading="lazy"
     />
    ) : (
     <div className="arch-grid flex min-h-[240px] flex-col items-center justify-center gap-2 px-6 py-10 text-center">
      <p className="text-sm font-medium text-ink-muted">
       Preview Not Available Here
      </p>
      <p className="max-w-[50ch] text-sm leading-6 text-ink-secondary">
       {sheetUnsupported
        ? "Google Sheets can't be previewed on this page. Click “Open in Google Drive” to view it, or download it as an Excel file."
        : "This link can't be previewed here. Click “Open in Google Drive” to view it."}
      </p>
     </div>
    )}
   </div>
  </CinemaModal>
 );
}
