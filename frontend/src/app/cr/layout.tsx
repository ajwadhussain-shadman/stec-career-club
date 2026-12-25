import type { Metadata } from "next";
import type { ReactNode } from "react";
import { CrRouteShell } from "@/components/cr/CrRouteShell";

export const metadata: Metadata = {
 title: "CR Panel",
 description:
  "Class Representative panel for batch routine, study links, students, notices, and event ideas.",
};

export default function CrLayout({ children }: { children: ReactNode }) {
 return <CrRouteShell>{children}</CrRouteShell>;
}
