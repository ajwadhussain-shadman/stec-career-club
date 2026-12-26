import type { MetadataRoute } from "next";
import { SITE_URL } from "@/config/site";

export default function robots(): MetadataRoute.Robots {
 return {
  rules: {
   userAgent: "*",
   allow: "/",
   disallow: [
    "/admin",
    "/portal",
    "/cr",
    "/api",
    "/academics",
    "/notifications",
    "/forgot-password",
    "/reset-password",
   ],
  },
  sitemap: `${SITE_URL}/sitemap.xml`,
 };
}
