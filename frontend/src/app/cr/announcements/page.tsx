import type { Metadata } from "next";
import { CrAnnouncementsPage } from "@/components/cr/CrAnnouncementsPage";

export const metadata: Metadata = {
 title: "Batch Notices | CR Panel",
};

export default function CrAnnouncementsRoutePage() {
 return <CrAnnouncementsPage />;
}
