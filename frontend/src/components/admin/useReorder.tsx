"use client";

import { useState, type DragEvent } from "react";
import { errorMessage } from "@/lib/api";

export interface DragHandleProps {
 draggable: boolean;
 onDragStart: (event: DragEvent<HTMLElement>) => void;
 onDragOver: (event: DragEvent<HTMLElement>) => void;
 onDrop: (event: DragEvent<HTMLElement>) => void;
 onDragEnd: () => void;
}

/**
 * Shared reorder logic: accessible Up/Down arrow buttons AND pointer drag &
 * drop. Changes apply optimistically, persist through the bulk reorder API,
 * and roll back automatically if the API call fails.
 */
export function useReorder<T>({
 items,
 setItems,
 getId,
 persist,
 onError,
}: {
 items: T[];
 setItems: (next: T[]) => void;
 getId: (item: T) => string;
 persist: (orderedIds: string[], optimistic: T[]) => Promise<void>;
 onError: (message: string) => void;
}) {
 const [busy, setBusy] = useState(false);
 const [dragIndex, setDragIndex] = useState<number | null>(null);
 const [overIndex, setOverIndex] = useState<number | null>(null);

 async function apply(next: T[]) {
  const previous = items;
  setBusy(true);
  setItems(next);
  try {
   await persist(next.map(getId), next);
   onError("");
  } catch (error) {
   setItems(previous);
   onError(errorMessage(error));
  } finally {
   setBusy(false);
   setDragIndex(null);
   setOverIndex(null);
  }
 }

 function move(index: number, direction: -1 | 1) {
  const target = index + direction;
  if (busy || target < 0 || target >= items.length) return;
  const next = [...items];
  const [moved] = next.splice(index, 1);
  if (!moved) return;
  next.splice(target, 0, moved);
  void apply(next);
 }

 function dropAt(targetIndex: number) {
  if (busy || dragIndex === null || dragIndex === targetIndex) {
   setDragIndex(null);
   setOverIndex(null);
   return;
  }
  const next = [...items];
  const [moved] = next.splice(dragIndex, 1);
  if (!moved) return;
  next.splice(targetIndex, 0, moved);
  void apply(next);
 }

 function handleProps(index: number): DragHandleProps {
  return {
   draggable: !busy,
   onDragStart: (event) => {
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", String(index));
    setDragIndex(index);
   },
   onDragOver: (event) => {
    event.preventDefault();
    if (overIndex !== index) setOverIndex(index);
   },
   onDrop: (event) => {
    event.preventDefault();
    dropAt(index);
   },
   onDragEnd: () => {
    setDragIndex(null);
    setOverIndex(null);
   },
  };
 }

 return { busy, dragIndex, overIndex, move, handleProps };
}

export function MoveButtons({
 index,
 total,
 busy,
 onMove,
 label,
}: {
 index: number;
 total: number;
 busy: boolean;
 onMove: (index: number, direction: -1 | 1) => void;
 label: string;
}) {
 return (
  <span className="inline-flex flex-wrap items-center gap-1">
   <button
    type="button"
    aria-label={`Move ${label} up`}
    title="Move Up"
    disabled={busy || index === 0}
    onClick={() => onMove(index, -1)}
    className="inline-flex items-center gap-1 rounded-lg border border-hairline bg-canvas px-2.5 py-1 text-[11px] font-semibold text-ink-secondary transition-colors hover:border-navy hover:text-navy disabled:cursor-not-allowed disabled:opacity-35"
   >
    <span aria-hidden>↑</span> Move Up
   </button>
   <button
    type="button"
    aria-label={`Move ${label} down`}
    title="Move Down"
    disabled={busy || index === total - 1}
    onClick={() => onMove(index, 1)}
    className="inline-flex items-center gap-1 rounded-lg border border-hairline bg-canvas px-2.5 py-1 text-[11px] font-semibold text-ink-secondary transition-colors hover:border-navy hover:text-navy disabled:cursor-not-allowed disabled:opacity-35"
   >
    <span aria-hidden>↓</span> Move Down
   </button>
  </span>
 );
}

export function DragGrip() {
 return (
  <span
   aria-hidden
   title="Drag to change order"
   className="inline-flex h-7 w-6 cursor-grab items-center justify-center text-ink-muted/70 active:cursor-grabbing"
  >
   <svg viewBox="0 0 12 16" className="h-4 w-3" fill="currentColor">
    <circle cx="3" cy="3" r="1.2" />
    <circle cx="9" cy="3" r="1.2" />
    <circle cx="3" cy="8" r="1.2" />
    <circle cx="9" cy="8" r="1.2" />
    <circle cx="3" cy="13" r="1.2" />
    <circle cx="9" cy="13" r="1.2" />
   </svg>
  </span>
 );
}
