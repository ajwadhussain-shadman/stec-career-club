import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/cn";
import { formatDhakaDate } from "@/lib/dhakaTime";
import { BLOG_CATEGORY_LABELS } from "@/lib/publicContent";
import type { BlogPost, SiteContent } from "@/types/cms";
import { Footer } from "./Footer";
import { MarkdownBody } from "./MarkdownBody";
import { Navbar } from "./Navbar";

const SECTION_PAD = "mx-auto w-full max-w-6xl px-5 sm:px-8";

export function BlogPostView({
 post,
 settings,
}: {
 post: BlogPost;
 settings: SiteContent | null;
}) {
 const categoryLabel = BLOG_CATEGORY_LABELS[post.category] ?? post.category;
 const dateLabel = formatDhakaDate(post.publishedAt ?? post.createdAt);
 const authorLine = [post.authorName.trim(), post.authorRole.trim()]
  .filter(Boolean)
  .join(" — ");

 return (
  <div className="flex min-h-screen flex-col bg-canvas-alt">
   <Navbar />
   <main className="flex-1">
    <article>
     <header className="border-b border-hairline bg-canvas-alt">
      <div className={cn(SECTION_PAD, "py-10 lg:py-14")}>
       <div className="mx-auto max-w-[68ch]">
        <Link
         href="/blog"
         className="inline-flex items-center gap-2 text-[13px] font-medium text-ink-secondary transition-colors hover:text-ink"
        >
         <span aria-hidden>←</span> Back to Blog
        </Link>

        <div className="mt-7 flex flex-wrap items-center gap-x-3 gap-y-2">
         <span className="rounded-md border border-hairline bg-surface px-2.5 py-1 text-xs font-medium text-ink-secondary">
          {categoryLabel}
         </span>
         {dateLabel ? (
          <span className="text-xs text-ink-muted tabular-nums">{dateLabel}</span>
         ) : null}
        </div>

        <h1 className="mt-4 text-balance font-display text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-5xl">
         {post.title}
        </h1>

        {post.excerpt.trim() ? (
         <p className="mt-5 text-[15px] leading-7 text-ink-muted sm:text-base sm:leading-8">
          {post.excerpt}
         </p>
        ) : null}

        {authorLine ? (
         <p className="mt-5 text-sm text-ink-muted">{authorLine}</p>
        ) : null}
       </div>
      </div>
     </header>

     <div className={cn(SECTION_PAD, "py-10 lg:py-14")}>
      {post.coverImage ? (
       <div className="mx-auto mb-10 max-w-4xl overflow-hidden rounded-2xl border border-hairline bg-surface">
        <div className="relative aspect-[16/9] w-full">
         <Image
          src={post.coverImage.urls.banner}
          alt={post.coverImage.altText || post.title}
          fill
          unoptimized
          priority
          sizes="(min-width: 896px) 896px, 100vw"
          className="object-cover"
         />
        </div>
       </div>
      ) : null}

      <div className="mx-auto max-w-[68ch]">
       {post.contentMarkdown.trim() ? (
        <MarkdownBody content={post.contentMarkdown} />
       ) : (
        <p className="text-[15px] leading-8 text-ink-muted">
         This article does not have any body text yet.
        </p>
       )}

       <div className="mt-12 border-t border-hairline pt-6">
        <Link
         href="/blog"
         className="inline-flex items-center gap-2 text-[13px] font-semibold text-navy underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-navy"
        >
         <span aria-hidden>←</span> Back to Blog
        </Link>
       </div>
      </div>
     </div>
    </article>
   </main>
   <Footer settings={settings} />
  </div>
 );
}
