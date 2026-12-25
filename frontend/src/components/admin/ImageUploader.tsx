"use client";

import Image from "next/image";
import {
 useId,
 useRef,
 useState,
 type DragEvent,
} from "react";
import { errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { Button, MICRO_LABEL, TextField } from "./ui";

export interface UploadHelpers {
 onProgress: (percent: number) => void;
}

export interface ImageUploaderProps {
 label?: string;
 hint?: string;
 multiple?: boolean;
 disabled?: boolean;
 previewUrl?: string | null;
 previewAlt?: string;
 previewFit?: "cover" | "contain";
 uploadLabel?: string;
 replaceLabel?: string;
 deleteLabel?: string;
 className?: string;
 altText?: string;
 onAltTextChange?: (value: string) => void;
 altTextLabel?: string;
 onUpload?: (files: File[], helpers: UploadHelpers) => Promise<void>;
 onReplace?: (file: File, helpers: UploadHelpers) => Promise<void>;
 onDelete?: () => Promise<void>;
 onRequestDelete?: () => void;
 onPreviewClick?: () => void;
}

const ACCEPT_ATTR =
 ".jpg,.jpeg,.png,.webp,.heic,.heif,image/jpeg,image/png,image/webp,image/heic,image/heif";
const ALLOWED_EXTENSIONS = [
 ".jpg",
 ".jpeg",
 ".png",
 ".webp",
 ".heic",
 ".heif",
];
const ALLOWED_MIME_TYPES = new Set([
 "image/jpeg",
 "image/jpg",
 "image/png",
 "image/webp",
 "image/heic",
 "image/heif",
 "image/heic-sequence",
 "image/heif-sequence",
]);
const MAX_BYTES = 10 * 1024 * 1024;
const MAX_FILES = 12;

export const PHOTO_FORMATS_NOTE =
 "JPG, PNG, WebP, or iPhone HEIC photo — max 10 MB";

function extensionOf(name: string): string {
 const dot = name.lastIndexOf(".");
 return dot >= 0 ? name.slice(dot).toLowerCase() : "";
}

function isHeicFile(file: File): boolean {
 const ext = extensionOf(file.name);
 const mime = (file.type || "").toLowerCase();
 return ext === ".heic" || ext === ".heif" || mime.includes("heic") || mime.includes("heif");
}

/** Client-side guard: formats, non-empty files, 10 MB per photo, max 12 at once. */
export function validateSelectedImages(
 files: File[],
 multiple: boolean,
): string | null {
 if (files.length === 0) return "Choose at least one photo first.";
 if (!multiple && files.length > 1) return "Please choose one photo at a time.";
 if (files.length > MAX_FILES) {
  return `You can choose up to ${MAX_FILES} photos at a time.`;
 }

 for (const file of files) {
  const ext = extensionOf(file.name);
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
   return `"${file.name}" isn't a supported photo. Use JPG, PNG, WebP, or an iPhone HEIC photo.`;
  }
  const mime = (file.type || "").toLowerCase();
  if (mime && !ALLOWED_MIME_TYPES.has(mime)) {
   return `"${file.name}" doesn't look like a photo file. Please pick a different image.`;
  }
  if (file.size === 0) {
   return `"${file.name}" is empty. Please choose another photo.`;
  }
  if (file.size > MAX_BYTES) {
   const mb = (file.size / (1024 * 1024)).toFixed(1);
   return `"${file.name}" is ${mb} MB. Each photo must be 10 MB or smaller.`;
  }
 }

 return null;
}

/**
 * Reusable photo upload box: choose or drag photos, friendly format checks
 * (JPG/PNG/WebP/HEIC, up to 10 MB), upload progress, clear preview, and
 * Replace / Delete buttons once a photo is present.
 */
export function ImageUploader({
 label,
 hint,
 multiple = false,
 disabled = false,
 previewUrl,
 previewAlt,
 previewFit = "cover",
 uploadLabel,
 replaceLabel = "Replace Photo",
 deleteLabel = "Delete Photo",
 className,
 altText,
 onAltTextChange,
 altTextLabel,
 onUpload,
 onReplace,
 onDelete,
 onRequestDelete,
 onPreviewClick,
}: ImageUploaderProps) {
 const inputId = useId();
 const inputRef = useRef<HTMLInputElement | null>(null);
 const [uploading, setUploading] = useState(false);
 const [progress, setProgress] = useState(0);
 const [error, setError] = useState<string | null>(null);
 const [notice, setNotice] = useState<string | null>(null);
 const [dragActive, setDragActive] = useState(false);
 const [confirmingDelete, setConfirmingDelete] = useState(false);
 const [deleting, setDeleting] = useState(false);

 const blocked = disabled || uploading || deleting;
 const hasPreview = Boolean(previewUrl);
 const chooseLabel =
  uploadLabel ?? (multiple ? "Upload Photos" : "Choose Photo");

 function openPicker() {
  if (blocked) return;
  inputRef.current?.click();
 }

 async function processFiles(selected: File[]) {
  setError(null);
  setNotice(null);
  setConfirmingDelete(false);

  const validation = validateSelectedImages(selected, multiple);
  if (validation) {
   setError(validation);
   return;
  }

  const helpers: UploadHelpers = {
   onProgress: (percent) => setProgress(Math.max(0, Math.min(100, percent))),
  };

  setUploading(true);
  setProgress(0);

  if (selected.some(isHeicFile)) {
   setNotice(
    "iPhone HEIC photo selected. Its preview will show up on the page once the upload finishes.",
   );
  }

  try {
   if (!multiple && hasPreview && onReplace) {
    await onReplace(selected[0]!, helpers);
   } else if (onUpload) {
    await onUpload(selected, helpers);
   } else if (!multiple && onReplace && selected[0]) {
    await onReplace(selected[0], helpers);
   }
   setNotice(null);
  } catch (cause) {
   setError(errorMessage(cause));
  } finally {
   setUploading(false);
   if (inputRef.current) inputRef.current.value = "";
  }
 }

 async function handleDelete() {
  if (!onDelete) return;
  setError(null);
  setDeleting(true);
  try {
   await onDelete();
   setConfirmingDelete(false);
  } catch (cause) {
   setError(errorMessage(cause));
  } finally {
   setDeleting(false);
  }
 }

 function handleDragOver(event: DragEvent<HTMLElement>) {
  event.preventDefault();
  if (!blocked) setDragActive(true);
 }

 function handleDragLeave(event: DragEvent<HTMLElement>) {
  event.preventDefault();
  setDragActive(false);
 }

 function handleDrop(event: DragEvent<HTMLElement>) {
  event.preventDefault();
  setDragActive(false);
  if (blocked) return;
  const files = Array.from(event.dataTransfer.files ?? []);
  if (files.length > 0) void processFiles(files);
 }

 return (
  <div className={cn("w-full", className)}>
   {label ? (
    <p className={cn(MICRO_LABEL, "mb-2")}>{label}</p>
   ) : null}

   {onAltTextChange ? (
    <TextField
     className="mb-3"
     label={altTextLabel ?? "Describe the photo"}
     value={altText ?? ""}
     onChange={(event) => onAltTextChange(event.target.value)}
     maxLength={300}
     placeholder="Example: Students at the club welcome ceremony"
     hint="Short description for people who can't see the photo. Used when you upload or replace it."
    />
   ) : null}

   <input
    ref={inputRef}
    id={inputId}
    type="file"
    accept={ACCEPT_ATTR}
    multiple={multiple}
    disabled={blocked}
    aria-label={label ?? (multiple ? "Choose photos" : "Choose a photo")}
    className="sr-only"
    onChange={(event) => {
     const files = Array.from(event.target.files ?? []);
     if (files.length > 0) void processFiles(files);
    }}
   />

   {hasPreview && previewUrl ? (
    <>
     <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={cn(
       "relative aspect-[16/10] w-full overflow-hidden border bg-surface transition-shadow",
       dragActive
        ? "border-accent ring-2 ring-accent/25"
        : "border-hairline",
      )}
     >
      <Image
       src={previewUrl}
       alt={previewAlt || "Uploaded photo preview"}
       fill
       unoptimized
       sizes="(min-width: 1024px) 380px, 100vw"
       className={previewFit === "contain" ? "object-contain bg-canvas-alt" : "object-cover"}
      />
      {onPreviewClick && !uploading ? (
       <>
        <button
         type="button"
         onClick={(event) => {
          event.stopPropagation();
          onPreviewClick();
         }}
         className="absolute inset-0 z-10 cursor-zoom-in focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-navy"
         aria-label="View full photo"
        >
         <span className="sr-only">View full photo</span>
        </button>
        <span
         aria-hidden
         className="pointer-events-none absolute bottom-2 right-2 z-10 rounded-md bg-ink/75 px-2 py-1 text-[11px] font-medium text-canvas"
        >
         Click to zoom
        </span>
       </>
      ) : null}
      {uploading ? (
       <div className="absolute inset-0 z-20 flex items-center justify-center bg-ink/45 text-xs font-medium text-canvas backdrop-blur-[2px]">
        Uploading photo... {progress}%
       </div>
      ) : null}
     </div>

     <div className="mt-2.5 flex flex-wrap items-center gap-2">
      {onReplace ? (
       <Button
        variant="secondary"
        size="sm"
        disabled={blocked}
        onClick={openPicker}
       >
        {uploading ? `Uploading... ${progress}%` : replaceLabel}
       </Button>
      ) : null}
      {onDelete || onRequestDelete ? (
       <Button
        variant="danger"
        size="sm"
        disabled={blocked}
        onClick={() => {
         if (onRequestDelete) onRequestDelete();
         else setConfirmingDelete(true);
        }}
       >
        {deleteLabel}
       </Button>
      ) : null}
      {onReplace ? (
       <span className="text-[11px] text-ink-muted">
        or drag a new photo onto the preview
       </span>
      ) : null}
     </div>
     <p className="mt-1.5 text-[11px] leading-5 text-ink-muted">
      {hint ?? PHOTO_FORMATS_NOTE}
     </p>
    </>
   ) : (
    <div
     onClick={openPicker}
     onDragOver={handleDragOver}
     onDragLeave={handleDragLeave}
     onDrop={handleDrop}
     className={cn(
      "flex cursor-pointer flex-col items-center justify-center gap-2.5 border border-dashed px-4 py-6 text-center transition-colors",
      dragActive
       ? "border-accent bg-accent-soft"
       : "border-line-strong bg-canvas-alt hover:border-navy",
      blocked && "pointer-events-none opacity-60",
     )}
    >
     <span className="text-sm font-medium text-ink">
      {uploading
       ? `Uploading photo... ${progress}%`
       : multiple
        ? "Drag photos here, or choose them from your device"
        : "Drag a photo here, or choose one from your device"}
     </span>
     <Button
      variant="secondary"
      size="sm"
      disabled={blocked}
      onClick={(event) => {
       event.stopPropagation();
       openPicker();
      }}
     >
      {uploading ? `Uploading... ${progress}%` : chooseLabel}
     </Button>
     <span className="text-xs leading-5 text-ink-muted">
      {hint ?? PHOTO_FORMATS_NOTE}
     </span>
    </div>
   )}

   {uploading ? (
    <div className="mt-2.5" aria-live="polite">
     <div className="h-1 w-full overflow-hidden rounded-lg bg-surface">
      <div
       className="h-full bg-accent transition-[width] duration-200"
       style={{ width: `${Math.max(4, progress)}%` }}
      />
     </div>
     <p className="mt-1 text-[11px] text-ink-muted">
      {progress < 100 ? `Uploading photo... ${progress}%` : "Almost done..."}
     </p>
    </div>
   ) : null}

   {notice ? (
    <p role="status" className="mt-2 text-xs leading-5 text-accent">
     {notice}
    </p>
   ) : null}

   {error ? (
    <p role="alert" className="mt-2 text-xs leading-5 text-claret">
     {error}
    </p>
   ) : null}

   {confirmingDelete && onDelete ? (
    <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-lg border border-claret/25 bg-claret/5 px-3 py-2.5">
     <span className="text-xs leading-5 text-ink">
      Remove this photo? This can&apos;t be undone.
     </span>
     <Button
      variant="danger"
      size="sm"
      disabled={deleting}
      onClick={() => void handleDelete()}
     >
      {deleting ? "Deleting..." : "Delete Photo"}
     </Button>
     <Button
      variant="ghost"
      size="sm"
      disabled={deleting}
      onClick={() => setConfirmingDelete(false)}
     >
      Keep Photo
     </Button>
    </div>
   ) : null}
  </div>
 );
}
