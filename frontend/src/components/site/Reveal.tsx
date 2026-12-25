"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Lightweight scroll reveal: adds data-visible once the section enters view.
 * CSS handles the opacity/translate transition and disables it entirely under
 * prefers-reduced-motion.
 */
export function Reveal({
 children,
 className,
}: {
 children: ReactNode;
 className?: string;
}) {
 const ref = useRef<HTMLDivElement | null>(null);
 const [visible, setVisible] = useState(false);

 useEffect(() => {
  const node = ref.current;
  if (!node) return;

  if (typeof IntersectionObserver === "undefined") {
   const timer = window.setTimeout(() => setVisible(true), 0);
   return () => window.clearTimeout(timer);
  }

  const observer = new IntersectionObserver(
   (entries) => {
    for (const entry of entries) {
     if (entry.isIntersecting) {
      setVisible(true);
      observer.disconnect();
      break;
     }
    }
   },
   { threshold: 0.12, rootMargin: "0px 0px -6% 0px" },
  );
  observer.observe(node);
  return () => observer.disconnect();
 }, []);

 return (
  <div
   ref={ref}
   data-visible={visible ? "true" : "false"}
   className={cn("ccs-reveal", className)}
  >
   {children}
  </div>
 );
}
