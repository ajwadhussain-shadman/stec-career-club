import type { Metadata } from "next";
import { CrRoutinePage } from "@/components/cr/CrRoutinePage";

export const metadata: Metadata = {
 title: "Class Routine | CR Panel",
};

export default function CrRoutineRoutePage() {
 return <CrRoutinePage />;
}
