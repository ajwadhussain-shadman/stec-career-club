import type { Metadata } from "next";
import { DonatePage } from "@/components/site/DonatePage";

export const metadata: Metadata = {
 title: "Donate",
 description:
  "Support Career Club STEC (CCS) with a voluntary donation. Club membership is free and automatic for every STEC student.",
};

export default function DonateRoutePage() {
 return <DonatePage />;
}
