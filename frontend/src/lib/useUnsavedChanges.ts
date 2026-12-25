"use client";

import { useEffect } from "react";

/** Warns on tab close/reload while a long editor has unsaved changes. */
export function useUnsavedChanges(dirty: boolean): void {
 useEffect(() => {
  if (!dirty) return;
  const handler = (event: BeforeUnloadEvent) => {
   event.preventDefault();
   event.returnValue = "";
  };
  window.addEventListener("beforeunload", handler);
  return () => window.removeEventListener("beforeunload", handler);
 }, [dirty]);
}
