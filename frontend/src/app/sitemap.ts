import type { MetadataRoute } from "next";
import { SITE_URL } from "@/config/site";

const PUBLIC_ROUTES: Array<{
 path: string;
 changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
 priority: number;
}> = [
 { path: "", changeFrequency: "weekly", priority: 1 },
 { path: "/events", changeFrequency: "weekly", priority: 0.8 },
 { path: "/about", changeFrequency: "monthly", priority: 0.7 },
 { path: "/blog", changeFrequency: "weekly", priority: 0.7 },
 { path: "/donate", changeFrequency: "monthly", priority: 0.6 },
 { path: "/join", changeFrequency: "monthly", priority: 0.6 },
 { path: "/contact", changeFrequency: "yearly", priority: 0.5 },
];

export default function sitemap(): MetadataRoute.Sitemap {
 return PUBLIC_ROUTES.map((route) => ({
  url: `${SITE_URL}${route.path}`,
  changeFrequency: route.changeFrequency,
  priority: route.priority,
 }));
}
