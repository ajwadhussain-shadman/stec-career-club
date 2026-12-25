import type { Metadata } from "next";
import { Suspense } from "react";
import { EventDetail } from "@/components/site/EventDetail";

export const metadata: Metadata = {
 title: "Event & Programme",
};

async function EventDetailContent({
 params,
}: {
 params: Promise<{ slug: string }>;
}) {
 const { slug } = await params;
 return <EventDetail slug={slug} />;
}

function EventDetailFallback() {
 return (
  <div className="flex min-h-screen flex-col bg-canvas">
   <div className="h-16 border-b border-hairline bg-canvas" />
   <div className="border-b border-hairline bg-canvas-alt">
    <div
     className="mx-auto w-full max-w-6xl animate-pulse px-5 py-12 sm:px-8"
     aria-label="Loading event"
    >
     <div className="h-3 w-28 bg-surface" />
     <div className="mt-6 h-12 w-full max-w-2xl bg-surface" />
     <div className="mt-4 h-4 w-full max-w-xl bg-surface" />
     <div className="mt-8 aspect-[16/9] w-full bg-surface" />
    </div>
   </div>
  </div>
 );
}

export default function EventDetailPage({
 params,
}: {
 params: Promise<{ slug: string }>;
}) {
 return (
  <Suspense fallback={<EventDetailFallback />}>
   <EventDetailContent params={params} />
  </Suspense>
 );
}
