import type { Metadata } from "next";
import { PortalNoticesPage } from "@/components/portal/PortalNoticesPage";

export const metadata: Metadata = {
 title: "Notices & Events | Student Portal",
 description:
  "Read active club and batch notices and see upcoming Career Club STEC events and programmes.",
};

export default function PortalNoticesRoutePage() {
 return <PortalNoticesPage />;
}
