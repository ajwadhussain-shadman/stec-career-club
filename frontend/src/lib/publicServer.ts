import type { BlogPost, SiteContent } from "@/types/cms";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000/api"
).replace(/\/+$/, "");

export type PublicPostResult =
  | { kind: "ok"; post: BlogPost }
  | { kind: "notFound" }
  | { kind: "error" };

export async function fetchPublicPost(slug: string): Promise<PublicPostResult> {
  try {
    const response = await fetch(
      `${API_BASE_URL}/public/blog/${encodeURIComponent(slug)}`,
      { cache: "no-store" },
    );
    if (response.status === 404) return { kind: "notFound" };
    if (!response.ok) return { kind: "error" };
    const payload = (await response.json()) as { post?: BlogPost };
    if (!payload.post) return { kind: "notFound" };
    return { kind: "ok", post: payload.post };
  } catch {
    return { kind: "error" };
  }
}

export async function fetchPublicSiteContent(): Promise<SiteContent | null> {
  try {
    const response = await fetch(`${API_BASE_URL}/public/site-content`, {
      cache: "no-store",
    });
    if (!response.ok) return null;
    return (await response.json()) as SiteContent;
  } catch {
    return null;
  }
}
