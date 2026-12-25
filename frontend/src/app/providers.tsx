"use client";

import type { ReactNode } from "react";
import { Theme } from "@astryxdesign/core/theme";
import { defaultThemeSlug, themes } from "@/astryx-themes";

export function Providers({ children }: Readonly<{ children: ReactNode }>) {
  return <Theme theme={themes[defaultThemeSlug]}>{children}</Theme>;
}
