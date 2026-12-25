import type { Metadata } from "next";
import { PortalProfilePage } from "@/components/portal/PortalProfilePage";

export const metadata: Metadata = {
 title: "My Profile | Student Portal",
 description:
  "View your approved student account details and update your phone number.",
};

export default function PortalProfileRoutePage() {
 return <PortalProfilePage />;
}
