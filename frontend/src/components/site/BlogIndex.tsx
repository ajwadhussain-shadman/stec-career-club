"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CHROME } from "@/config/site";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDhakaDate } from "@/lib/dhakaTime";
import {
  BLOG_CATEGORY_LABELS,
  BLOG_CATEGORY_OPTIONS,
} from "@/lib/publicContent";
import type {
  BlogCategory,
  BlogPost,
  PublicAnnouncement,
  SiteContent,
} from "@/types/cms";
import { Footer } from "./Footer";
import { Navbar } from "./Navbar";
import { PhotoPlaceholder } from "./PhotoPlaceholder";

const SECTION_PAD = "mx-auto w-full max-w-6xl px-5 sm:px-8";
const PRIMARY_BUTTON =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-navy px-5 py-2.5 text-sm font-semibold text-canvas transition-colors hover:bg-navy-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy";
const FILTER_BUTTON =
  "rounded-lg border px-4 py-2 text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy";

type CategoryFilter = "all" | BlogCategory;

function BlogCard({ post }: { post: BlogPost }) {
 const categoryLabel = BLOG_CATEGORY_LABELS[post.category] ?? post.category;
 const dateLabel = formatDhakaDate(post.publishedAt ?? post.createdAt);

 return (
  <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-hairline bg-canvas transition-colors duration-300 hover:border-navy/35">
   <Link
    href={`/blog/${post.slug}`}
    className="flex h-full flex-col focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-navy"
   >
    <div className="relative aspect-[16/10] overflow-hidden border-b border-hairline bg-surface">
     {post.coverImage ? (
      <Image
       src={post.coverImage.urls.card}
       alt={post.coverImage.altText || post.title}
       fill
       unoptimized
       sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
       className="object-cover contrast-[1.02]"
      />
     ) : (
      <PhotoPlaceholder
       label={CHROME.posterFrame}
       bordered={false}
       className="absolute inset-0"
      />
     )}
    </div>

    <div className="flex flex-1 flex-col p-6">
     <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <span className="rounded-md border border-hairline bg-surface px-2.5 py-1 text-xs font-medium text-ink-secondary">
       {categoryLabel}
      </span>
      {dateLabel ? (
       <span className="text-xs text-ink-muted tabular-nums">{dateLabel}</span>
      ) : null}
     </div>

     <h3 className="mt-3 font-display text-xl font-semibold leading-[1.18] tracking-[-0.02em] text-ink sm:text-[1.35rem]">
      {post.title}
     </h3>

     {post.excerpt.trim() ? (
      <p className="mt-3 line-clamp-3 text-sm leading-6 text-ink-muted">
       {post.excerpt}
      </p>
     ) : null}

     <div className="mt-auto flex items-center justify-between gap-3 border-t border-hairline pt-5">
      <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-navy">
       Read article
       <span
        aria-hidden
        className="inline-block transition-transform duration-200 group-hover:translate-x-1"
       >
        →
       </span>
      </span>
      {post.authorName.trim() ? (
       <span className="max-w-[48%] truncate text-xs text-ink-muted">
        {post.authorName}
       </span>
      ) : null}
     </div>
    </div>
   </Link>
  </article>
 );
}

function BlogSkeleton() {
 return (
  <main className="flex-1">
   <section className="border-b border-hairline bg-canvas-alt">
    <div className={cn(SECTION_PAD, "py-12 lg:py-16")}>
     <div className="h-4 w-28 rounded bg-surface" />
     <div className="mt-4 h-11 w-full max-w-xl rounded-xl bg-surface" />
     <div className="mt-4 h-4 w-full max-w-2xl rounded bg-surface" />
    </div>
   </section>
   <section className={cn(SECTION_PAD, "py-10 lg:py-14")}>
    <div className="h-10 w-80 rounded-lg bg-surface" />
    <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
     {[0, 1, 2].map((item) => (
      <div key={item} className="h-80 rounded-2xl bg-surface" />
     ))}
    </div>
   </section>
  </main>
 );
}

export function BlogIndex() {
 const [settings, setSettings] = useState<SiteContent | null>(null);
 const [posts, setPosts] = useState<BlogPost[]>([]);
 const [announcements, setAnnouncements] = useState<PublicAnnouncement[]>([]);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);
 const [category, setCategory] = useState<CategoryFilter>("all");

 const load = useCallback(async () => {
  const [siteContent, postsResponse, noticesResponse] = await Promise.all([
   api.get<SiteContent>("/public/site-content").catch(() => null),
   api.get<{ items: BlogPost[] }>("/public/blog"),
   api
    .get<{ items: PublicAnnouncement[] }>("/public/announcements")
    .catch(() => ({ items: [] as PublicAnnouncement[] })),
  ]);
  return {
   siteContent,
   posts: postsResponse.items ?? [],
   notices: noticesResponse.items ?? [],
  };
 }, []);

 useEffect(() => {
  let active = true;
  void (async () => {
   try {
    const result = await load();
    if (!active) return;
    setSettings(result.siteContent);
    setPosts(result.posts);
    setAnnouncements(result.notices);
    setError(null);
   } catch (cause) {
    if (!active) return;
    setError(errorMessage(cause));
   } finally {
    if (active) setLoading(false);
   }
  })();
  return () => {
   active = false;
  };
 }, [load]);

 const retry = useCallback(async () => {
  setLoading(true);
  setError(null);
  try {
   const result = await load();
   setSettings(result.siteContent);
   setPosts(result.posts);
   setAnnouncements(result.notices);
  } catch (cause) {
   setError(errorMessage(cause));
  } finally {
   setLoading(false);
  }
 }, [load]);

 const filteredPosts = useMemo(
  () =>
   category === "all"
    ? posts
    : posts.filter((post) => post.category === category),
  [posts, category],
 );

 return (
  <div className="flex min-h-screen flex-col bg-canvas-alt">
   <Navbar />
   {loading ? (
    <BlogSkeleton />
   ) : error ? (
    <main className="flex flex-1 items-center justify-center px-5 py-24 sm:px-8">
     <div className="w-full max-w-lg rounded-2xl border border-hairline bg-canvas p-8 sm:p-10">
      <p className="text-sm font-medium text-navy">Career Club STEC</p>
      <h1 className="mt-3 font-display text-3xl font-semibold tracking-[-0.03em] text-ink">
       Blog could not load
      </h1>
      <p className="mt-3 text-sm leading-6 text-ink-muted">{error}</p>
      <button type="button" onClick={() => void retry()} className={cn(PRIMARY_BUTTON, "mt-6")}>
       Try again
       <span aria-hidden>→</span>
      </button>
     </div>
    </main>
   ) : (
    <main className="flex-1">
     <section className="border-b border-hairline bg-canvas-alt">
      <div className={cn(SECTION_PAD, "py-12 lg:py-16")}>
       <p className="text-sm font-medium text-ink-muted">Career Club STEC</p>
       <h1 className="mt-3 max-w-[20ch] text-balance font-display text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-5xl">
        Blog &amp; Notices
       </h1>
       <p className="mt-5 max-w-[62ch] text-[15px] leading-7 text-ink-muted">
        Career tips, event recaps, research notes and club notices.
       </p>
      </div>
     </section>

     <section className={cn(SECTION_PAD, "py-10 lg:py-14")}>
      {announcements.length > 0 ? (
       <div className="mb-12 border-b border-hairline pb-10">
        <div className="flex items-baseline justify-between gap-4">
         <h2 className="font-display text-2xl font-semibold leading-[1.15] tracking-[-0.02em] text-ink">
          Public notices
         </h2>
         <span className="text-sm text-ink-muted tabular-nums">
          {announcements.length}
         </span>
        </div>
        <div className="mt-5 space-y-4">
         {announcements.map((notice) => (
          <article
           key={notice.id}
           className="rounded-2xl border border-hairline bg-canvas p-5 sm:p-6"
          >
           <div className="flex flex-wrap items-center gap-2">
            {notice.priority === "URGENT" ? (
             <span className="rounded-md border border-claret/25 bg-claret/5 px-2.5 py-1 text-xs font-medium text-claret">
              Urgent
             </span>
            ) : (
             <span className="rounded-md border border-hairline bg-surface px-2.5 py-1 text-xs font-medium text-ink-secondary">
              Notice
             </span>
            )}
            {notice.createdAt ? (
             <span className="text-xs text-ink-muted tabular-nums">
              {formatDhakaDate(notice.createdAt)}
             </span>
            ) : null}
            {notice.expiresAt ? (
             <span className="text-xs text-ink-muted tabular-nums">
              Ends {formatDhakaDate(notice.expiresAt)}
             </span>
            ) : null}
           </div>
           <h3 className="mt-3 font-display text-xl font-semibold leading-[1.18] tracking-[-0.02em] text-ink">
            {notice.title}
           </h3>
           <p className="mt-2 max-w-[68ch] whitespace-pre-line text-sm leading-6 text-ink-secondary">
            {notice.body}
           </p>
          </article>
         ))}
        </div>
       </div>
      ) : null}

      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
       <div>
        <h2 className="font-display text-2xl font-semibold leading-[1.15] tracking-[-0.02em] text-ink">
         Latest articles
        </h2>
        <p className="mt-2 text-sm leading-6 text-ink-muted">
         Filter by topic to find practical notes and updates.
        </p>
       </div>
       <div
        role="group"
        aria-label="Filter articles by category"
        className="flex flex-wrap items-center gap-2"
       >
        {BLOG_CATEGORY_OPTIONS.map((option) => (
         <button
          key={option.value}
          type="button"
          aria-pressed={category === option.value}
          onClick={() => setCategory(option.value)}
          className={cn(
           FILTER_BUTTON,
           category === option.value
            ? "border-navy bg-navy text-canvas"
            : "border-hairline bg-canvas text-ink-secondary hover:border-navy hover:text-navy",
          )}
         >
          {option.label}
         </button>
        ))}
       </div>
      </div>

      {filteredPosts.length === 0 ? (
       <div className="mt-8 rounded-2xl border border-dashed border-line-strong bg-canvas px-6 py-12 text-center">
        <p className="font-display text-lg font-semibold tracking-[-0.015em] text-ink">
         Nothing here yet
        </p>
        <p className="mx-auto mt-2 max-w-[48ch] text-sm leading-6 text-ink-muted">
         {posts.length === 0
          ? "Published articles will appear here once added in the admin panel."
          : "No articles match this topic yet."}
        </p>
        {posts.length > 0 && category !== "all" ? (
         <button
          type="button"
          onClick={() => setCategory("all")}
          className="mt-4 text-[13px] font-semibold text-navy underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-navy"
         >
          Show all articles
         </button>
        ) : null}
       </div>
      ) : (
       <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {filteredPosts.map((post) => (
         <BlogCard key={post.id} post={post} />
        ))}
       </div>
      )}
     </section>
    </main>
   )}
   <Footer settings={settings} />
  </div>
 );
}
