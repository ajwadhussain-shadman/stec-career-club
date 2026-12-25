import type { Metadata } from "next";
import { CrEventsPage } from "@/components/cr/CrEventsPage";

export const metadata: Metadata = {
 title: "Event Ideas | CR Panel",
};

export default function CrEventsRoutePage() {
 return <CrEventsPage />;
}
