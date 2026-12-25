import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PortalRouteShell } from "@/components/portal/PortalRouteShell";

export const metadata: Metadata = {
 title: "Student Portal",
 description:
  "Open your Career Club STEC student portal for today's classes, class routine, study notes, notices, events, and your profile.",
};

export default function PortalLayout({ children }: { children: ReactNode }) {
 return <PortalRouteShell>{children}</PortalRouteShell>;
}
