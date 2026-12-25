import type { Metadata } from "next";
import { CrOverviewPage } from "@/components/cr/CrOverviewPage";

export const metadata: Metadata = {
 title: "Overview | CR Panel",
};

export default function CrOverviewRoutePage() {
 return <CrOverviewPage />;
}
