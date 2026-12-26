import type { Metadata } from "next";
import { PublicHome } from "@/components/site/PublicHome";

export const metadata: Metadata = {
 title: { absolute: "Career Club STEC (CCS) — Sylhet Textile Engineering College" },
 description:
  "Career Club STEC (CCS) is a student-led career club founded on 5 March 2026 at Sylhet Textile Engineering College (Est. 2025, BUTEX-affiliated), South Surma, Sylhet. Explore events, programmes, career tips, campus moments and join the club.",
};

export default function HomePage() {
 return <PublicHome />;
}
