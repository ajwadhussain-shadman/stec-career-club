import type { Metadata } from "next";
import { PortalTodayPage } from "@/components/portal/PortalTodayPage";

export const metadata: Metadata = {
 title: "Today | Student Portal",
 description:
  "See today's classes, latest notices, and upcoming Career Club STEC events.",
};

export default function PortalTodayRoutePage() {
 return <PortalTodayPage />;
}
