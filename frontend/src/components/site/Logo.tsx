"use client";

import Image from "next/image";
import { useState } from "react";
import { SITE_LOGO_SRC } from "@/config/site";
import { useBranding } from "@/components/BrandingProvider";
import { DEFAULT_LOGO_ALT, resolveBrandLogo } from "@/lib/branding";

/**
 * Club crest / uploaded branding image. Uses the live Navbar logo by default
 * and falls back to the built-in crest if a remote asset fails to load.
 */
export function Logo({
 size = 44,
 className = "",
 slot = "navbar",
 src,
 alt,
}: {
 size?: number;
 className?: string;
 slot?: "navbar" | "footer";
 src?: string | null;
 alt?: string;
}) {
 const { branding } = useBranding();
 const configuredSrc =
  src !== undefined
   ? src
   : slot === "footer"
     ? branding.footerLogoUrl
     : branding.navbarLogoUrl;
 const configuredAlt =
  (
   alt ??
   (slot === "footer" ? branding.footerLogoAlt : branding.navbarLogoAlt)
  ).trim() || DEFAULT_LOGO_ALT;
 const resolvedSrc = resolveBrandLogo(configuredSrc, SITE_LOGO_SRC);
 const [failedSrc, setFailedSrc] = useState<string | null>(null);
 const finalSrc =
  resolvedSrc !== SITE_LOGO_SRC && failedSrc === resolvedSrc
   ? SITE_LOGO_SRC
   : resolvedSrc;

 return (
  <Image
   src={finalSrc}
   alt={configuredAlt}
   width={size}
   height={size}
   unoptimized
   className={className}
   onError={() => {
    if (finalSrc !== SITE_LOGO_SRC) setFailedSrc(resolvedSrc);
   }}
  />
 );
}
