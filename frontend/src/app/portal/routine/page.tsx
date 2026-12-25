import type { Metadata } from "next";
import { PortalRoutinePage } from "@/components/portal/PortalRoutinePage";

export const metadata: Metadata = {
 title: "Class Routine | Student Portal",
 description:
  "See this week's classes with any changes and your batch's regular Saturday to Friday routine.",
};

export default function PortalRoutineRoutePage() {
 return <PortalRoutinePage />;
}
