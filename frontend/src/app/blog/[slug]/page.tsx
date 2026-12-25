import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BlogPostView } from "@/components/site/BlogPostView";
import { Footer } from "@/components/site/Footer";
import { Navbar } from "@/components/site/Navbar";
import { fetchPublicPost, fetchPublicSiteContent } from "@/lib/publicServer";

export const metadata: Metadata = {
 title: "Blog",
};

// This route waits for the post lookup so a missing or draft slug returns a real 404.
export const instant = false;

async function BlogPostContent({ slug }: { slug: string }) {
 const [result, settings] = await Promise.all([
  fetchPublicPost(slug),
  fetchPublicSiteContent(),
 ]);

 if (result.kind === "notFound") notFound();

 if (result.kind === "error") {
  return (
   <div className="flex min-h-screen flex-col bg-canvas-alt">
    <Navbar />
    <main className="flex flex-1 items-center justify-center px-5 py-24 sm:px-8">
     <div className="w-full max-w-lg rounded-2xl border border-hairline bg-canvas p-8 sm:p-10">
      <p className="text-sm font-medium text-navy">Career Club STEC</p>
      <h1 className="mt-3 font-display text-3xl font-semibold tracking-[-0.03em] text-ink">
       Article could not load
      </h1>
      <p className="mt-3 text-sm leading-6 text-ink-muted">
       Please try again in a moment.
      </p>
      <Link
       href="/blog"
       className="mt-6 inline-flex items-center gap-2 text-[13px] font-semibold text-navy underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-navy"
      >
       <span aria-hidden>←</span> Back to Blog
      </Link>
     </div>
    </main>
    <Footer settings={settings} />
   </div>
  );
 }

 return <BlogPostView post={result.post} settings={settings} />;
}

export default async function BlogPostPage({
 params,
}: {
 params: Promise<{ slug: string }>;
}) {
 const { slug } = await params;
 if (!slug) notFound();
 return <BlogPostContent slug={slug} />;
}
