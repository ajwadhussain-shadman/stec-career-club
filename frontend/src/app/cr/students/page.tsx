import type { Metadata } from "next";
import { CrStudentsPage } from "@/components/cr/CrStudentsPage";

export const metadata: Metadata = {
 title: "My Batch Students | CR Panel",
};

export default function CrStudentsRoutePage() {
 return <CrStudentsPage />;
}
