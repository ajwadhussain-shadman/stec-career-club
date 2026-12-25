"use client";

import { useEffect, useState } from "react";

/**
 * Client clock snapshot. Starts as null so server and first client render match,
 * then ticks asynchronously (never synchronously inside the effect).
 */
export function useNow(intervalMs = 60_000): number | null {
 const [now, setNow] = useState<number | null>(null);

 useEffect(() => {
  const tick = () => setNow(Date.now());
  const initial = window.setTimeout(tick, 0);
  const timer = window.setInterval(tick, intervalMs);
  return () => {
   window.clearTimeout(initial);
   window.clearInterval(timer);
  };
 }, [intervalMs]);

 return now;
}
