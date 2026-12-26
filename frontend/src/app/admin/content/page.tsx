import { Suspense } from "react";
import { MICRO_LABEL } from "@/components/admin/ui";
import { AdminContentClient } from "@/components/admin/content/AdminContentClient";

function ContentLoading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading website content sections">
      <div className="h-10 w-full max-w-sm animate-pulse rounded-lg bg-surface" />
      <div className="h-64 animate-pulse border border-hairline bg-surface/60" />
    </div>
  );
}

export default function AdminContentPage() {
  return (
    <div className="space-y-5">
      <div>
        <p className={MICRO_LABEL}>Website Content</p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-[-0.025em] text-ink">
          Homepage &amp; Club Info
        </h1>
        <p className="mt-1 max-w-[75ch] text-[13px] leading-6 text-ink-secondary">
          Change everything visitors see on the club website: homepage text and
          photos, Navbar and Footer logos, club leaders, news, notices, partners
          and messages from visitors. Pick one section below to open just that
          part.
        </p>
      </div>

      <Suspense fallback={<ContentLoading />}>
        <AdminContentClient />
      </Suspense>
    </div>
  );
}
