"use client";

import { CinemaModal } from "./CinemaModal";
import { Button } from "./ui";

/** Cinema-blur confirmation modal (never uses window.confirm). */
export function ConfirmDialog({
 open,
 title,
 message,
 confirmLabel = "Delete",
 cancelLabel = "Cancel",
 confirmVariant = "danger",
 busy = false,
 onCancel,
 onConfirm,
}: {
 open: boolean;
 title: string;
 message: string;
 confirmLabel?: string;
 cancelLabel?: string;
 confirmVariant?: "danger" | "primary";
 busy?: boolean;
 onCancel: () => void;
 onConfirm: () => void;
}) {
 return (
  <CinemaModal
   open={open}
   onClose={() => {
    if (!busy) onCancel();
   }}
   title={title}
   maxWidthClass="max-w-md"
  >
   <p className="text-sm leading-6 text-ink-secondary">{message}</p>
   <div className="mt-6 flex justify-end gap-2">
    <Button autoFocus variant="secondary" size="sm" disabled={busy} onClick={onCancel}>
     {cancelLabel}
    </Button>
    <Button variant={confirmVariant} size="sm" disabled={busy} onClick={onConfirm}>
     {busy ? "Please wait..." : confirmLabel}
    </Button>
   </div>
  </CinemaModal>
 );
}

export const ConfirmModal = ConfirmDialog;
