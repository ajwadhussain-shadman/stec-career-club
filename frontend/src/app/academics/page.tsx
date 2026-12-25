import type { Metadata } from "next";
import { Suspense } from "react";
import { AcademicsPage } from "@/components/academics/AcademicsPage";

export const metadata: Metadata = {
 title: { absolute: "Academics — Career Club STEC" },
 description:
  "Class routines, off-day updates, lecture notes, and past exam questions for approved STEC students.",
};

function AcademicsFallback() {
 return (
  <div className="flex min-h-screen flex-col bg-canvas-alt">
   <div className="h-16 border-b border-hairline bg-canvas" />
   <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-12 sm:px-8 lg:py-20">
    <div className="rounded-3xl border border-hairline bg-canvas p-8 sm:p-10 lg:p-12" aria-busy="true">
     <div className="h-4 w-40 rounded bg-surface" />
     <div className="mt-4 h-11 w-full max-w-lg rounded-lg bg-surface" />
     <div className="mt-4 h-5 w-full max-w-xl rounded bg-surface" />
    </div>
   </main>
  </div>
 );
}

export default function AcademicsRoutePage() {
 return (
  <Suspense fallback={<AcademicsFallback />}>
   <AcademicsPage />
  </Suspense>
 );
}
