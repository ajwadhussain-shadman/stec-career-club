import type { Metadata } from "next";
import { Suspense } from "react";
import { BlogIndex } from "@/components/site/BlogIndex";

export const metadata: Metadata = {
 title: "Blog & Notices",
 description:
  "Read Career Club STEC career tips, event recaps, research notes and public notices.",
};

function BlogFallback() {
 return (
  <div className="flex min-h-screen flex-col bg-canvas-alt">
   <div className="h-16 border-b border-hairline bg-canvas" />
   <main className="flex-1">
    <section className="border-b border-hairline bg-canvas-alt">
     <div className="mx-auto w-full max-w-6xl px-5 py-12 sm:px-8 lg:py-16">
      <div className="h-4 w-28 rounded bg-surface" />
      <div className="mt-4 h-11 w-full max-w-xl rounded-xl bg-surface" />
      <div className="mt-4 h-4 w-full max-w-2xl rounded bg-surface" />
     </div>
    </section>
   </main>
  </div>
 );
}

export default function BlogPage() {
 return (
  <Suspense fallback={<BlogFallback />}>
   <BlogIndex />
  </Suspense>
 );
}
