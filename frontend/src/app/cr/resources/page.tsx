import type { Metadata } from "next";
import { CrResourcesPage } from "@/components/cr/CrResourcesPage";

export const metadata: Metadata = {
 title: "Notes & Questions | CR Panel",
};

export default function CrResourcesRoutePage() {
 return <CrResourcesPage />;
}
