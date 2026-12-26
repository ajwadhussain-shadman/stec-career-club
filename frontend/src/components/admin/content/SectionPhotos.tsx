"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Button, CheckboxField, MICRO_LABEL, Notice, SelectField, TextField } from "../ui";
import { ImageUploader, PHOTO_FORMATS_NOTE, type UploadHelpers } from "../ImageUploader";
import { useToast } from "../Toast";
import { DragGrip, MoveButtons, useReorder, type DragHandleProps } from "../useReorder";
import { api, errorMessage, uploadWithProgress } from "@/lib/api";
import { cn } from "@/lib/cn";
import type { AdminMediaItem, MediaSection } from "@/types/cms";

const MAX_VIDEO_BYTES = 30 * 1024 * 1024;
const VIDEO_EXTENSIONS = [".mp4", ".webm"];
const VIDEO_MIME_TYPES = new Set(["video/mp4", "video/webm"]);

interface DirectUploadSignature {
 cloudName: string;
 apiKey: string;
 timestamp: number;
 signature: string;
 folder: string;
 resourceType: "image" | "video";
}

interface CloudinaryVideoUploadResult {
 secure_url: string;
 public_id: string;
 width: number;
 height: number;
 duration?: number;
 bytes?: number;
 format?: string;
 resource_type?: string;
}

function extensionOf(name: string): string {
 const dot = name.lastIndexOf(".");
 return dot >= 0 ? name.slice(dot).toLowerCase() : "";
}

function validateBannerVideo(file: File): string | null {
 const ext = extensionOf(file.name);
 if (!VIDEO_EXTENSIONS.includes(ext)) {
  return "Choose a video file in MP4 or WebM format.";
 }
 const mime = (file.type || "").toLowerCase();
 if (
  mime &&
  mime !== "application/octet-stream" &&
  !VIDEO_MIME_TYPES.has(mime)
 ) {
  return `"${file.name}" doesn't look like an MP4 or WebM video. Please pick a different file.`;
 }
 if (file.size === 0) return "That video file is empty. Please choose another video.";
 if (file.size > MAX_VIDEO_BYTES) {
  const mb = (file.size / (1024 * 1024)).toFixed(1);
  return `"${file.name}" is ${mb} MB. Banner videos must be 30 MB or smaller.`;
 }
 return null;
}

function uploadBannerVideoDirect(
 file: File,
 signed: DirectUploadSignature,
 onProgress: (percent: number) => void,
): Promise<CloudinaryVideoUploadResult> {
 return new Promise((resolve, reject) => {
  const xhr = new XMLHttpRequest();
  xhr.open(
   "POST",
   `https://api.cloudinary.com/v1_1/${signed.cloudName}/${signed.resourceType}/upload`,
  );
  xhr.upload.onprogress = (event) => {
   if (event.lengthComputable && event.total > 0) {
    onProgress(Math.round((event.loaded / event.total) * 100));
   }
  };
  xhr.onerror = () => {
   reject(
    new Error(
     "Can't reach Cloudinary to upload the video. Check your connection and try again.",
    ),
   );
  };
  xhr.onabort = () => reject(new Error("Video upload was cancelled."));
  xhr.onload = () => {
   let payload: (CloudinaryVideoUploadResult & { error?: { message?: string } }) | null =
    null;
   try {
    payload = JSON.parse(xhr.responseText || "null") as
     | (CloudinaryVideoUploadResult & { error?: { message?: string } })
     | null;
   } catch {
    payload = null;
   }
   if (
    xhr.status >= 200 &&
    xhr.status < 300 &&
    payload?.secure_url &&
    payload.public_id
   ) {
    onProgress(100);
    resolve(payload);
    return;
   }
   reject(
    new Error(
     payload?.error?.message ||
      `The video upload didn't finish (Cloudinary error ${xhr.status}).`,
    ),
   );
  };

  const formData = new FormData();
  formData.append("file", file);
  formData.append("api_key", signed.apiKey);
  formData.append("timestamp", String(signed.timestamp));
  formData.append("signature", signed.signature);
  formData.append("folder", signed.folder);
  xhr.send(formData);
 });
}

export const PHOTO_SECTION_INFO: Record<
 MediaSection,
 { tab: string; heading: string; description: string; addLabel: string }
> = {
 banner: {
  tab: "Top Banner Photos",
  heading: "Top Banner Photos",
  description:
   "These photos and videos appear in the big slideshow at the top of the homepage. Use Move Up / Move Down to change their order.",
  addLabel: "banner",
 },
 campus: {
  tab: "Campus Photos",
  heading: "Campus Photos",
  description:
   "Photos of our campus shown in the Campus section of the homepage. Use Move Up / Move Down to change the order.",
  addLabel: "campus",
 },
 gallery: {
  tab: "Club Photo Gallery",
  heading: "Club Photo Gallery",
  description:
   "Photos shown in the club gallery. Add a short caption for each photo so visitors know what they are looking at.",
  addLabel: "gallery",
 },
};

function PhotoCard({
 item,
 index,
 total,
 reorderBusy,
 dragProps,
 onMove,
 onReplace,
 onDelete,
 onUpdated,
}: {
 item: AdminMediaItem;
 index: number;
 total: number;
 reorderBusy: boolean;
 dragProps: DragHandleProps;
 onMove: (index: number, direction: -1 | 1) => void;
 onReplace: (file: File, helpers: UploadHelpers, altText: string) => Promise<void>;
 onDelete: () => Promise<void>;
 onUpdated: (item: AdminMediaItem) => void;
}) {
 const { toast } = useToast();
 const isVideo = item.mediaType === "video";
 const [title, setTitle] = useState(item.title);
 const [description, setDescription] = useState(item.description);
 const [altText, setAltText] = useState(item.altText);
 const [fitMode, setFitMode] = useState<"cover" | "contain">(
  item.fitMode === "contain" ? "contain" : "cover",
 );
 const [saving, setSaving] = useState(false);
 const [toggling, setToggling] = useState(false);
 const [confirmingDelete, setConfirmingDelete] = useState(false);
 const [deleting, setDeleting] = useState(false);
 const dirty =
  title !== item.title ||
  description !== item.description ||
  altText !== item.altText ||
  fitMode !== (item.fitMode === "contain" ? "contain" : "cover");

 // Photo detail fields sit inside the Site Content form, so Enter should not
 // accidentally submit the main text form.
 const keepEnterLocal = (event: KeyboardEvent<HTMLInputElement>) => {
  if (event.key === "Enter") event.preventDefault();
 };

 async function saveDetails() {
  setSaving(true);
  try {
   const response = await api.patch<{ item: AdminMediaItem }>(
    `/admin/media/${item.id}`,
    { title, description, altText, fitMode },
   );
   onUpdated(response.item);
   setTitle(response.item.title);
   setDescription(response.item.description);
   setAltText(response.item.altText);
   setFitMode(response.item.fitMode === "contain" ? "contain" : "cover");
   toast(`${isVideo ? "Video" : "Photo"} details saved.`, "success");
  } catch (cause) {
   toast(errorMessage(cause), "error");
  } finally {
   setSaving(false);
  }
 }

 async function handleDeleteVideo() {
  setDeleting(true);
  try {
   await onDelete();
  } catch (cause) {
   toast(errorMessage(cause), "error");
   setDeleting(false);
  }
 }

 async function toggleWebsiteVisibility() {
  setToggling(true);
  try {
   const response = await api.patch<{ item: AdminMediaItem }>(
    `/admin/media/${item.id}`,
    { isActive: !item.isActive },
   );
   onUpdated(response.item);
   toast(
    response.item.isActive
     ? `This ${isVideo ? "video is" : "photo is"} now shown on the website.`
     : `This ${isVideo ? "video is" : "photo is"} now hidden from the website.`,
    "success",
   );
  } catch (cause) {
   toast(errorMessage(cause), "error");
  } finally {
   setToggling(false);
  }
 }

 const titleLabel = isVideo
  ? "Video Title (optional)"
  : item.section === "gallery"
   ? "Caption (optional)"
   : "Photo Title (optional)";
 const titlePlaceholder =
  item.section === "banner"
   ? "Example: Welcome to Career Club STEC"
   : item.section === "campus"
    ? "Example: Main campus building"
    : "Example: Annual career fair 2026";
 const descriptionPlaceholder =
  item.section === "campus"
   ? "Example: The main academic building and student courtyard"
   : "Example: Students talking with industry guests";

 return (
  <article
   {...dragProps}
   className={cn(
    "border border-hairline bg-canvas p-4",
    dragProps.draggable && "cursor-grab active:cursor-grabbing",
   )}
  >
   <header className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-3">
    <div className="flex flex-wrap items-center gap-2.5">
     <DragGrip />
     <span className="text-[11px] font-medium tabular-nums text-ink-muted">
      {String(index + 1).padStart(2, "0")}
     </span>
     {isVideo ? (
      <span className="inline-flex items-center rounded-md border border-hairline bg-surface px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
       Video
      </span>
     ) : null}
     <span
      className={cn(
       "inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium",
       item.isActive
        ? "bg-emerald-50 text-emerald-800"
        : "bg-surface text-ink-muted",
      )}
     >
      {item.isActive ? "Shown on website" : "Hidden from website"}
     </span>
    </div>
    <MoveButtons
     index={index}
     total={total}
     busy={reorderBusy}
     onMove={onMove}
     label={item.title || "photo"}
    />
   </header>

   <div className="mt-4 grid gap-5 lg:grid-cols-[220px_1fr]">
    <div>
     {isVideo ? (
      <div>
       <div className="overflow-hidden rounded-lg border border-hairline bg-ink">
        <video
         src={item.url}
         poster={item.posterUrl ?? item.urls.card}
         controls
         muted
         playsInline
         preload="metadata"
         className="aspect-[16/10] w-full object-cover"
        />
       </div>
       <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <Button
         variant="danger"
         size="sm"
         disabled={reorderBusy || deleting}
         onClick={() => setConfirmingDelete(true)}
        >
         Delete Video
        </Button>
        {item.durationSec != null ? (
         <span className="text-[11px] tabular-nums text-ink-muted">
          {Math.round(item.durationSec)}s
         </span>
        ) : null}
       </div>
       {confirmingDelete ? (
        <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-lg border border-claret/25 bg-claret/5 px-3 py-2.5">
         <span className="text-xs leading-5 text-ink">
          Remove this video? This can&apos;t be undone.
         </span>
         <Button
          variant="danger"
          size="sm"
          disabled={deleting}
          onClick={() => void handleDeleteVideo()}
         >
          {deleting ? "Deleting..." : "Confirm Delete"}
         </Button>
         <Button
          variant="ghost"
          size="sm"
          disabled={deleting}
          onClick={() => setConfirmingDelete(false)}
         >
          Keep Video
         </Button>
        </div>
       ) : null}
       <p className="mt-1.5 text-[11px] leading-5 text-ink-muted">
        Muted preview with poster frame. Reorder, fit and visibility save
        instantly.
       </p>
      </div>
     ) : (
      <ImageUploader
       previewUrl={item.urls.card}
       previewAlt={item.altText || item.title || "Photo preview"}
       replaceLabel="Replace Photo"
       deleteLabel="Delete Photo"
       disabled={reorderBusy}
       onReplace={(file, helpers) => onReplace(file, helpers, altText)}
       onDelete={onDelete}
      />
     )}
    </div>

    <div className="min-w-0 space-y-3.5">
     <TextField
      label={titleLabel}
      value={title}
      onChange={(event) => setTitle(event.target.value)}
      onKeyDown={keepEnterLocal}
      maxLength={160}
      placeholder={titlePlaceholder}
     />
     <TextField
      label="Short Description (optional)"
      value={description}
      onChange={(event) => setDescription(event.target.value)}
      onKeyDown={keepEnterLocal}
      maxLength={1000}
      placeholder={descriptionPlaceholder}
     />
     <TextField
      label="Description for Screen Readers (optional)"
      value={altText}
      onChange={(event) => setAltText(event.target.value)}
      onKeyDown={keepEnterLocal}
      maxLength={300}
      placeholder="Example: Three students holding certificates at an award ceremony"
      hint="Used if someone can't see the photo. Also saved when you replace the photo."
     />
     {item.section === "banner" ? (
      <SelectField
       label="Photo Fit"
       value={fitMode}
       onChange={(event) => setFitMode(event.target.value === "contain" ? "contain" : "cover")}
       hint={`Choose how this ${isVideo ? "video" : "image"} sits inside the homepage banner frame.`}
      >
       <option value="cover">Fill Frame (wide media)</option>
       <option value="contain">Show Full Media (logos or posters)</option>
      </SelectField>
     ) : null}
     <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
      <CheckboxField
       label="Show on Website"
       hint={
        item.isActive
         ? `Visitors can see this ${isVideo ? "video" : "photo"}.`
         : `Visitors can't see this ${isVideo ? "video" : "photo"} right now.`
       }
       checked={item.isActive}
       disabled={toggling}
       onChange={() => void toggleWebsiteVisibility()}
      />
      <Button
       variant="primary"
       size="sm"
       disabled={saving || !dirty}
       onClick={() => void saveDetails()}
      >
       {saving ? "Saving..." : `Save ${isVideo ? "Video" : "Photo"} Details`}
      </Button>
     </div>
    </div>
   </div>
  </article>
 );
}

/**
 * Photo manager for one section (banner / campus / gallery). Used both inside
 * the matching Homepage & Club Info sections and inside the Photos & Banners tab.
 */
export function SectionPhotos({
 section,
 className,
}: {
 section: MediaSection;
 className?: string;
}) {
 const { toast } = useToast();
 const info = PHOTO_SECTION_INFO[section];
 const [items, setItems] = useState<AdminMediaItem[]>([]);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);
 const [reloadKey, setReloadKey] = useState(0);
 const videoInputRef = useRef<HTMLInputElement | null>(null);
 const [videoUploading, setVideoUploading] = useState(false);
 const [videoProgress, setVideoProgress] = useState(0);
 const [videoError, setVideoError] = useState<string | null>(null);

 useEffect(() => {
  let active = true;
  void (async () => {
   try {
    const response = await api.get<{ items: AdminMediaItem[] }>(
     `/admin/media?section=${section}`,
    );
    if (!active) return;
    setItems(response.items);
    setError(null);
   } catch (cause) {
    if (!active) return;
    setError(errorMessage(cause));
   } finally {
    if (active) setLoading(false);
   }
  })();
  return () => {
   active = false;
  };
 }, [section, reloadKey]);

 const reorder = useReorder<AdminMediaItem>({
  items,
  setItems,
  getId: (item) => item.id,
  persist: async (orderedIds) => {
   const response = await api.patch<{ items: AdminMediaItem[] }>(
    "/admin/media/reorder",
    { section, orderedIds },
   );
   setItems(response.items);
  },
  onError: (message) => {
   if (message) toast(message, "error");
  },
 });

 async function uploadMany(files: File[], helpers: UploadHelpers) {
  const formData = new FormData();
  formData.append("section", section);
  formData.append("isActive", "true");
  for (const file of files) formData.append("images", file);
  const response = await uploadWithProgress<{ items: AdminMediaItem[] }>(
   "/admin/media",
   formData,
   helpers.onProgress,
  );
  setItems((previous) => [...previous, ...response.items]);
  toast(
   response.items.length === 1
    ? `Photo added to ${info.heading}.`
    : `${response.items.length} photos added to ${info.heading}.`,
   "success",
  );
 }

 async function replacePhoto(
  item: AdminMediaItem,
  file: File,
  helpers: UploadHelpers,
  altText: string,
 ) {
  const formData = new FormData();
  formData.append("image", file);
  if (altText.trim()) formData.append("altText", altText.trim());
  const response = await uploadWithProgress<{ item: AdminMediaItem }>(
   `/admin/media/${item.id}/replace`,
   formData,
   helpers.onProgress,
  );
  setItems((previous) =>
   previous.map((entry) => (entry.id === item.id ? response.item : entry)),
  );
  toast("Photo replaced. The old photo was removed.", "success");
 }

 async function deletePhoto(item: AdminMediaItem) {
  await api.del(`/admin/media/${item.id}`);
  setItems((previous) =>
   previous.filter((entry) => entry.id !== item.id),
  );
  toast(item.mediaType === "video" ? "Video deleted." : "Photo deleted.", "success");
 }

 async function uploadBannerVideo(file: File) {
  setVideoError(null);
  const validation = validateBannerVideo(file);
  if (validation) {
   setVideoError(validation);
   return;
  }

  setVideoUploading(true);
  setVideoProgress(0);
  try {
   const signed = await api.post<DirectUploadSignature>(
    "/admin/media/sign-upload",
    { section: "banner", resourceType: "video" },
   );
   const upload = await uploadBannerVideoDirect(file, signed, setVideoProgress);
   const mime =
    (file.type || "").toLowerCase() === "video/webm" ||
    String(upload.format || "").toLowerCase() === "webm"
     ? "video/webm"
     : "video/mp4";
   const response = await api.post<{ item: AdminMediaItem }>(
    "/admin/media/register-video",
    {
     section: "banner",
     url: upload.secure_url,
     publicId: upload.public_id,
     fitMode: "cover",
     width: Number(upload.width),
     height: Number(upload.height),
     durationSec: Number.isFinite(Number(upload.duration))
      ? Number(upload.duration)
      : 0,
     mimeType: mime,
     sizeBytes: file.size,
    },
   );
   setItems((previous) => [...previous, response.item]);
   toast("Video banner added to the top slideshow.", "success");
  } catch (cause) {
   setVideoError(errorMessage(cause));
  } finally {
   setVideoUploading(false);
   setVideoProgress(0);
   if (videoInputRef.current) videoInputRef.current.value = "";
  }
 }

 return (
  <div
   className={cn(
    "border border-hairline bg-canvas-alt/50 p-4 sm:p-5",
    className,
   )}
  >
   <div className="flex flex-wrap items-start justify-between gap-3">
    <div>
     <h3 className="font-display text-base font-semibold tracking-[-0.01em] text-ink">
      {info.heading}
     </h3>
     <p className="mt-1 max-w-[70ch] text-xs leading-5 text-ink-muted">
      {info.description}
     </p>
     <p className="mt-1 max-w-[70ch] text-xs leading-5 text-ink-muted">
      Photos and video details save automatically when you upload, replace,
      reorder, or press Save inside the item.
     </p>
    </div>
    {!loading ? (
     <span className="text-xs text-ink-muted">
      {items.length} {section === "banner" ? "item" : "photo"}
      {items.length === 1 ? "" : "s"}
     </span>
    ) : null}
   </div>

   <div className="mt-4 border border-dashed border-line-strong bg-canvas p-4">
    <p className="mb-2.5 text-xs leading-5 text-ink-secondary">
     {section === "banner"
      ? "Add photos for the top slideshow. You can pick up to 12 photos at once."
      : section === "campus"
       ? "Add campus photos. You can pick up to 12 photos at once."
       : "Add gallery photos. You can pick up to 12 photos at once."}
    </p>
    <ImageUploader
     multiple
     uploadLabel={section === "banner" ? "Upload Banner Photo" : "Upload Photos"}
     hint={PHOTO_FORMATS_NOTE}
     onUpload={uploadMany}
    />
    {section === "banner" ? (
     <div className="mt-3 border-t border-hairline pt-3">
      <input
       ref={videoInputRef}
       type="file"
       accept=".mp4,.webm,video/mp4,video/webm"
       className="sr-only"
       aria-label="Choose a banner video"
       onChange={(event) => {
        const file = event.target.files?.[0];
        if (file) void uploadBannerVideo(file);
       }}
      />
      <div className="flex flex-wrap items-center gap-2.5">
       <Button
        variant="secondary"
        size="sm"
        disabled={videoUploading || reorder.busy}
        onClick={() => {
         setVideoError(null);
         videoInputRef.current?.click();
        }}
       >
        {videoUploading ? "Uploading Video..." : "Upload Banner Video"}
       </Button>
       <span className="text-[11px] leading-5 text-ink-muted">
        Direct browser upload to Cloudinary
       </span>
      </div>
      {videoUploading ? (
       <div className="mt-2.5" aria-live="polite">
        <div className="h-1.5 w-full overflow-hidden bg-[#E5E3DC]">
         <div
          className="h-full bg-[#14294B] transition-[width] duration-200"
          style={{ width: `${Math.max(0, Math.min(100, videoProgress))}%` }}
         />
        </div>
        <p className="mt-1 text-[11px] tabular-nums text-ink-muted">
         Uploading video... {videoProgress}%
        </p>
       </div>
      ) : null}
      {videoError ? (
       <p role="alert" className="mt-2 text-xs leading-5 text-claret">
        {videoError}
       </p>
      ) : null}
      <p className="mt-2 text-xs leading-5 text-ink-muted">
       MP4 or WebM (under 30 MB, muted loop). Wide horizontal clips work best
       behind the hero text.
      </p>
     </div>
    ) : null}
    {section === "banner" ? (
     <p className="mt-2 text-xs leading-5 text-ink-muted">
      Wide horizontal campus or event photos look best behind the white hero
      text. If you upload a square logo or poster, choose &ldquo;Show Full
      Image&rdquo; so nothing gets cut off.
     </p>
    ) : null}
   </div>

   {error ? (
    <div className="mt-4 space-y-2">
     <Notice tone="error">{error}</Notice>
     <Button
      variant="secondary"
      size="sm"
      onClick={() => {
       setLoading(true);
       setError(null);
       setReloadKey((key) => key + 1);
      }}
     >
      Try Again
     </Button>
    </div>
   ) : null}

   {loading ? (
    <div className="mt-4 space-y-3" aria-busy="true">
     {[0, 1].map((index) => (
      <div
       key={index}
       className="h-48 animate-pulse border border-hairline bg-surface/60"
      />
     ))}
    </div>
   ) : error ? null : items.length === 0 ? (
    <div className="arch-grid mt-4 border border-hairline px-6 py-10 text-center">
     <p className={MICRO_LABEL}>
      {section === "banner" ? "No banner media yet" : "No photos yet"}
     </p>
     <p className="mx-auto mt-2 max-w-[46ch] text-sm leading-6 text-ink-secondary">
      {section === "banner" ? (
       <>
        Click <strong>Upload Banner Photo</strong> or{" "}
        <strong>Upload Banner Video</strong> above to add your first banner.
        It will appear on the website right away.
       </>
      ) : (
       <>
        Click <strong>Upload Photos</strong> above to add your first photo. It
        will appear on the website right away.
       </>
      )}
     </p>
    </div>
   ) : (
    <div className="mt-4 space-y-3">
     {items.map((item, index) => (
      <div
       key={item.id}
       className={cn(
        reorder.dragIndex === index && "opacity-50",
        reorder.overIndex === index &&
         reorder.dragIndex !== null &&
         "ring-2 ring-accent",
       )}
      >
       <PhotoCard
        item={item}
        index={index}
        total={items.length}
        reorderBusy={reorder.busy}
        dragProps={reorder.handleProps(index)}
        onMove={reorder.move}
        onReplace={(file, helpers, altText) =>
         replacePhoto(item, file, helpers, altText)
        }
        onDelete={() => deletePhoto(item)}
        onUpdated={(updated) =>
         setItems((previous) =>
          previous.map((entry) =>
           entry.id === updated.id ? updated : entry,
          ),
         )
        }
       />
      </div>
     ))}
    </div>
   )}

  </div>
 );
}
