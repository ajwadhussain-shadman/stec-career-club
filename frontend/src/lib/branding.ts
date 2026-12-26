import { SITE_LOGO_SRC } from "@/config/site";
import type { SiteBranding } from "@/types/cms";

export const DEFAULT_LOGO_ALT = "Career Club STEC logo";
export const BRANDING_UPDATED_EVENT = "ccs:branding-updated";

export const DEFAULT_BRANDING: SiteBranding = {
 navbarLogoUrl: null,
 navbarLogoAlt: DEFAULT_LOGO_ALT,
 navbarLogoShowWhiteTile: false,
 footerLogoUrl: null,
 footerLogoAlt: DEFAULT_LOGO_ALT,
 footerLogoShowWhiteTile: true,
 updatedAt: null,
};

/** Resolve a stored logo URL with the static crest as a safe fallback. */
export function resolveBrandLogo(
 url?: string | null,
 fallback: string = SITE_LOGO_SRC,
): string {
 const clean = (url ?? "").trim();
 return clean || fallback;
}

export function normalizeBranding(
 value?: Partial<SiteBranding> | null,
): SiteBranding {
 return {
  navbarLogoUrl: value?.navbarLogoUrl?.trim() || null,
  navbarLogoAlt: value?.navbarLogoAlt?.trim() || DEFAULT_LOGO_ALT,
  navbarLogoShowWhiteTile: value?.navbarLogoShowWhiteTile === true,
  footerLogoUrl: value?.footerLogoUrl?.trim() || null,
  footerLogoAlt: value?.footerLogoAlt?.trim() || DEFAULT_LOGO_ALT,
  footerLogoShowWhiteTile: value?.footerLogoShowWhiteTile !== false,
  updatedAt: value?.updatedAt ?? null,
 };
}

/** Notify mounted BrandingProvider consumers after an admin mutation. */
export function publishBrandingUpdate(branding: SiteBranding): void {
 if (typeof window === "undefined") return;
 window.dispatchEvent(
  new CustomEvent<SiteBranding>(BRANDING_UPDATED_EVENT, {
   detail: normalizeBranding(branding),
  }),
 );
}
