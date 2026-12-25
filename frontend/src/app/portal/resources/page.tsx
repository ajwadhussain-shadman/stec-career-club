import type { Metadata } from "next";
import { PortalResourcesPage } from "@/components/portal/PortalResourcesPage";

export const metadata: Metadata = {
 title: "Notes & Past Questions | Student Portal",
 description:
  "Preview lecture notes and previous exam questions shared with your batch, and report a broken Drive link.",
};

export default function PortalResourcesRoutePage() {
 return <PortalResourcesPage />;
}
