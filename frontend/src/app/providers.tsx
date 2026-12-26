"use client";

import type { ReactNode } from "react";
import { Theme } from "@astryxdesign/core/theme";
import { defaultThemeSlug, themes } from "@/astryx-themes";
import { BrandingProvider } from "@/components/BrandingProvider";

export function Providers({ children }: Readonly<{ children: ReactNode }>) {
 return (
  <Theme theme={themes[defaultThemeSlug]}>
   <BrandingProvider>{children}</BrandingProvider>
  </Theme>
 );
}
