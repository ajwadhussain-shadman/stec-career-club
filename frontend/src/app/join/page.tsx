import type { Metadata } from "next";
import { JoinPage } from "@/components/site/JoinPage";

export const metadata: Metadata = {
 title: "Join Career Club STEC (CCS)",
 description:
  "Every STEC student is a club member by default. Create your student account with Google or email and password to get your class routine, study notes, and event updates.",
};

export default function JoinRoutePage() {
 return <JoinPage />;
}
