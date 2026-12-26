"use client";

import {
 createContext,
 useCallback,
 useContext,
 useEffect,
 useState,
 type ReactNode,
} from "react";
import { api } from "@/lib/api";
import {
 BRANDING_UPDATED_EVENT,
 DEFAULT_BRANDING,
 normalizeBranding,
} from "@/lib/branding";
import type { SiteBranding, SiteContent } from "@/types/cms";

interface BrandingContextValue {
 branding: SiteBranding;
 refreshBranding: () => Promise<void>;
}

const BrandingContext = createContext<BrandingContextValue | null>(null);

/**
 * Fetches the live Navbar/Footer branding from the public site bootstrap
 * endpoint with no-store caching and stays in sync after admin mutations.
 */
export function BrandingProvider({ children }: { children: ReactNode }) {
 const [branding, setBranding] = useState<SiteBranding>(DEFAULT_BRANDING);

 const refreshBranding = useCallback(async () => {
  try {
   const payload = await api.get<SiteContent>("/public/site");
   if (payload?.branding) {
    setBranding(normalizeBranding(payload.branding));
   }
  } catch {
   // Keep the current/default branding if the public endpoint is unreachable.
  }
 }, []);

 useEffect(() => {
  let active = true;

  const load = async () => {
   try {
    const payload = await api.get<SiteContent>("/public/site");
    if (active && payload?.branding) {
     setBranding(normalizeBranding(payload.branding));
    }
   } catch {
    // Keep the fallback crest when the API is unavailable.
   }
  };

  const handleUpdated = (event: Event) => {
   const detail = (event as CustomEvent<SiteBranding>).detail;
   if (active && detail) setBranding(normalizeBranding(detail));
  };

  const handleFocus = () => {
   void load();
  };
  const handleVisibility = () => {
   if (document.visibilityState === "visible") void load();
  };

  void load();
  window.addEventListener(BRANDING_UPDATED_EVENT, handleUpdated);
  window.addEventListener("focus", handleFocus);
  window.addEventListener("pageshow", handleFocus);
  document.addEventListener("visibilitychange", handleVisibility);

  return () => {
   active = false;
   window.removeEventListener(BRANDING_UPDATED_EVENT, handleUpdated);
   window.removeEventListener("focus", handleFocus);
   window.removeEventListener("pageshow", handleFocus);
   document.removeEventListener("visibilitychange", handleVisibility);
  };
 }, []);

 return (
  <BrandingContext.Provider value={{ branding, refreshBranding }}>
   {children}
  </BrandingContext.Provider>
 );
}

export function useBranding(): BrandingContextValue {
 const value = useContext(BrandingContext);
 return (
  value ?? {
   branding: DEFAULT_BRANDING,
   refreshBranding: async () => {},
  }
 );
}
