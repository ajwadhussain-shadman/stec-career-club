"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
 COMPACT_FILTER_ACTIVE,
 COMPACT_FILTER_BUTTON,
 COMPACT_FILTER_INACTIVE,
 PAGE_CONTAINER,
 SECTION_HEADING,
 SECTION_PADDING,
 SECTION_SUBTITLE,
} from "@/config/site";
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

type CategoryFilter = "all" | BlogCategory;

function BlogCard({ post }: { post: BlogPost }) {
 const categoryLabel = BLOG_CATEGORY_LABELS[post.category] ?? post.category;
 const dateLabel = formatDhakaDate(post.publishedAt ?? post.createdAt);

 return (
  <article className="group relative flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-hairline bg-canvas transition-colors duration-300 hover:border-navy/35">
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
       sizes="(min-width: 1280px) 280px, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
       className="object-cover contrast-[1.02]"
      />
     ) : (
      <PhotoPlaceholder
       label="Article cover coming soon"
       bordered={false}
       className="absolute inset-0"
      />
     )}
    </div>

    <div className="flex flex-1 flex-col p-3.5 sm:p-4">
     <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
      <span className="rounded-md border border-hairline bg-surface px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
       {categoryLabel}
      </span>
      {dateLabel ? (
       <span className="text-[11px] text-ink-muted tabular-nums">
        {dateLabel}
       </span>
      ) : null}
     </div>

     <h3 className="mt-2 font-display text-[14px] font-semibold leading-[1.3] text-ink sm:text-[15px]">
      {post.title}
     </h3>

     {post.excerpt.trim() ? (
      <p className="mt-2 line-clamp-2 text-[12.5px] leading-[1.5] text-ink-muted sm:text-[13px]">
       {post.excerpt}
      </p>
     ) : null}

     <div className="mt-auto flex items-center justify-between gap-3 border-t border-hairline pt-3">
      <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-navy sm:text-[13px]">
       Read article
       <span
        aria-hidden
        className="inline-block transition-transform duration-200 group-hover:translate-x-1"
       >
        →
       </span>
      </span>
      {post.authorName.trim() ? (
       <span className="max-w-[48%] truncate text-[11px] text-ink-muted">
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
    <div className={cn(PAGE_CONTAINER, SECTION_PADDING)}>
     <div className="h-4 w-28 rounded bg-surface" />
     <div className="mt-3 h-9 w-full max-w-xl rounded-lg bg-surface" />
     <div className="mt-3 h-4 w-full max-w-2xl rounded bg-surface" />
    </div>
   </section>
   <section className={cn(PAGE_CONTAINER, SECTION_PADDING)}>
    <div className="h-9 w-80 rounded-lg bg-surface" />
    <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
     {[0, 1, 2, 3].map((item) => (
      <div key={item} className="h-64 rounded-2xl bg-surface" />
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
  <div className="flex min-h-screen flex-col overflow-x-clip bg-canvas-alt">
   <Navbar />
   {loading ? (
    <BlogSkeleton />
   ) : error ? (
    <main className="flex flex-1 items-center justify-center px-4 py-20 sm:px-6">
     <div className="w-full max-w-lg rounded-2xl border border-hairline bg-canvas p-6 sm:p-8">
      <p className="text-[13px] font-medium text-navy">Career Club STEC</p>
      <h1 className="mt-2.5 font-display text-[1.6rem] font-semibold tracking-[-0.02em] text-ink">
       Blog could not load
      </h1>
      <p className="mt-2.5 text-[13.5px] leading-[1.55] text-ink-muted">{error}</p>
      <button
       type="button"
       onClick={() => void retry()}
       className="mt-5 inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-navy px-3.5 py-2 text-[13px] font-semibold text-canvas transition-colors hover:bg-navy-hover"
      >
       Try again <span aria-hidden>→</span>
      </button>
     </div>
    </main>
   ) : (
    <main className="flex-1">
     <section className="border-b border-hairline bg-canvas-alt">
      <div className={cn(PAGE_CONTAINER, SECTION_PADDING)}>
       <p className="text-[12.5px] font-medium text-ink-muted">Career Club STEC</p>
       <h1 className={cn(SECTION_HEADING, "mt-2 max-w-[22ch] text-balance")}>
        Blog &amp; Notices
       </h1>
       <p className={cn(SECTION_SUBTITLE, "mt-2.5")}>
        Career tips, event recaps, research notes and club notices.
       </p>
      </div>
     </section>

     <section className={cn(PAGE_CONTAINER, SECTION_PADDING)}>
      {announcements.length > 0 ? (
       <div className="mb-8 border-b border-hairline pb-7">
        <div className="flex items-baseline justify-between gap-4">
         <h2 className={SECTION_HEADING}>Public notices</h2>
         <span className="text-[12.5px] text-ink-muted tabular-nums">
          {announcements.length}
         </span>
        </div>
        <div className="mt-4 space-y-3">
         {announcements.map((notice) => (
          <article
           key={notice.id}
           className="rounded-2xl border border-hairline bg-canvas p-4 sm:p-5"
          >
           <div className="flex flex-wrap items-center gap-2">
            {notice.priority === "URGENT" ? (
             <span className="rounded-md border border-claret/25 bg-claret/5 px-2 py-0.5 text-[11px] font-medium text-claret">
              Urgent
             </span>
            ) : (
             <span className="rounded-md border border-hairline bg-surface px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
              Notice
             </span>
            )}
            {notice.createdAt ? (
             <span className="text-[11px] text-ink-muted tabular-nums">
              {formatDhakaDate(notice.createdAt)}
             </span>
            ) : null}
            {notice.expiresAt ? (
             <span className="text-[11px] text-ink-muted tabular-nums">
              Ends {formatDhakaDate(notice.expiresAt)}
             </span>
            ) : null}
           </div>
           <h3 className="mt-2 font-display text-[15px] font-semibold leading-[1.3] text-ink">
            {notice.title}
           </h3>
           <p className="mt-1.5 max-w-[68ch] whitespace-pre-line text-[13px] leading-[1.55] text-ink-secondary">
            {notice.body}
           </p>
          </article>
         ))}
        </div>
       </div>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
       <div>
        <h2 className={SECTION_HEADING}>Latest articles</h2>
        <p className={cn(SECTION_SUBTITLE, "mt-1.5")}>
         Filter by topic to find practical notes and updates.
        </p>
       </div>
       <div
        role="group"
        aria-label="Filter articles by category"
        className="flex flex-wrap items-center gap-1.5"
       >
        {BLOG_CATEGORY_OPTIONS.map((option) => (
         <button
          key={option.value}
          type="button"
          aria-pressed={category === option.value}
          onClick={() => setCategory(option.value)}
          className={cn(
           COMPACT_FILTER_BUTTON,
           category === option.value
            ? COMPACT_FILTER_ACTIVE
            : COMPACT_FILTER_INACTIVE,
          )}
         >
          {option.label}
         </button>
        ))}
       </div>
      </div>

      {filteredPosts.length === 0 ? (
       <div className="mt-6 rounded-2xl border border-dashed border-line-strong bg-canvas px-5 py-8 text-center">
        <p className="font-display text-[16px] font-semibold tracking-[-0.015em] text-ink">
         Nothing here yet
        </p>
        <p className="mx-auto mt-1.5 max-w-[48ch] text-[13.5px] leading-[1.55] text-ink-muted">
         {posts.length === 0
          ? "Published articles will appear here once added in the admin panel."
          : "No articles match this topic yet."}
        </p>
        {posts.length > 0 && category !== "all" ? (
         <button
          type="button"
          onClick={() => setCategory("all")}
          className="mt-3 text-[13px] font-semibold text-navy underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-navy"
         >
          Show all articles
         </button>
        ) : null}
       </div>
      ) : (
       <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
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
