"use client";

import Link from "next/link";
import { cn } from "@/lib/cn";
import { authClient } from "@/lib/auth-client";

/** Discrete inline Admin CMS link shown only to signed-in APPROVED admins. */
export function AdminInlineLink({
 tone = "light",
 label = "Admin CMS",
}: {
 tone?: "light" | "dark";
 label?: string;
}) {
 const { data: session } = authClient.useSession();

 if (!session) return null;

 const user = session.user as typeof session.user & {
  role?: string;
  status?: string;
 };
 if (user.role !== "ADMIN" || user.status !== "APPROVED") return null;

 return (
  <Link
   href="/admin"
   className={cn(
    "group inline-flex items-center gap-1.5 text-[12px] font-medium underline decoration-1 underline-offset-4 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4",
    tone === "dark"
     ? "text-canvas/60 decoration-canvas/25 hover:text-canvas hover:decoration-canvas/60 focus-visible:outline-bronze-light"
     : "text-ink-secondary decoration-line-strong hover:text-navy hover:decoration-navy focus-visible:outline-navy",
   )}
  >
   {label}
   <span
    aria-hidden
    className="transition-transform duration-200 group-hover:translate-x-0.5"
   >
    →
   </span>
  </Link>
 );
}
