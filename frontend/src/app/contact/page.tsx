import type { Metadata } from "next";
import { Suspense } from "react";
import { ContactPage } from "@/components/site/ContactPage";

export const metadata: Metadata = {
 title: "Contact",
 description:
  "Contact Career Club STEC (CCS) at Sylhet Textile Engineering College, South Surma, Sylhet. Send questions, ideas or feedback to the club team through the campus contact form.",
};

function ContactFallback() {
 return (
  <div className="flex min-h-screen flex-col bg-canvas-alt">
   <div className="h-16 border-b border-hairline bg-canvas" />
   <main className="flex-1">
    <section className="border-b border-hairline bg-canvas-alt">
     <div className="mx-auto w-full max-w-6xl px-5 py-12 sm:px-8 lg:py-16">
      <div className="h-4 w-28 rounded bg-surface" />
      <div className="mt-4 h-11 w-52 rounded-xl bg-surface" />
      <div className="mt-4 h-4 w-full max-w-xl rounded bg-surface" />
     </div>
    </section>
   </main>
  </div>
 );
}

export default function ContactRoutePage() {
 return (
  <Suspense fallback={<ContactFallback />}>
   <ContactPage />
  </Suspense>
 );
}
