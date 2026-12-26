"use client";

import Link from "next/link";
import {
  APP_NAME,
  FOOTER_LINKS,
  PAGE_CONTAINER,
} from "@/config/site";
import {
  COLLEGE_IDENTITY_LINE,
  formatFoundingDate,
} from "@/lib/founding";
import { cn } from "@/lib/cn";
import { useNow } from "@/lib/useNow";
import { useBranding } from "@/components/BrandingProvider";
import { Logo } from "./Logo";
import type { SiteContent } from "@/types/cms";

const SOCIAL_LABEL: Record<
  "facebook" | "linkedin" | "instagram" | "whatsapp",
  string
> = {
  facebook: "Facebook",
  linkedin: "LinkedIn",
  instagram: "Instagram",
  whatsapp: "WhatsApp",
};

function pickFooterLinks(hrefs: readonly string[]): Array<{
  label: string;
  href: string;
}> {
  return hrefs.flatMap((href) => {
    const link = FOOTER_LINKS.find((item) => item.href === href);
    return link ? [{ label: link.label, href: link.href }] : [];
  });
}

const EXPLORE_LINKS = pickFooterLinks([
  "/about",
  "/events",
  "/campus",
  "/academics",
  "/donate",
  "/join",
]);

const COMMUNITY_LINKS = pickFooterLinks([
  "/leadership",
  "/results",
  "/gallery",
  "/blog",
  "/contact",
]);

type SocialKind = "facebook" | "linkedin" | "instagram" | "whatsapp" | "link";

function socialKind(label: string, url: string): SocialKind {
  const value = `${label} ${url}`.toLowerCase();
  if (value.includes("facebook") || value.includes("fb.com")) {
    return "facebook";
  }
  if (value.includes("linkedin") || value.includes("lnkd.in")) {
    return "linkedin";
  }
  if (value.includes("instagram") || value.includes("instagr.am")) {
    return "instagram";
  }
  if (value.includes("whatsapp") || value.includes("wa.me")) {
    return "whatsapp";
  }
  return "link";
}

function SocialIcon({ kind }: { kind: SocialKind }) {
  if (kind === "instagram") {
    return (
      <svg
        viewBox="0 0 24 24"
        className="h-4 w-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="4" y="4" width="16" height="16" rx="4" />
        <circle cx="12" cy="12" r="3.4" />
        <circle cx="16.8" cy="7.2" r="0.6" fill="currentColor" stroke="none" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4"
      fill="currentColor"
      aria-hidden="true"
    >
      {kind === "facebook" ? (
        <path d="M13.4 20v-6.7h2.2l.4-2.6h-2.6V9c0-.8.2-1.3 1.3-1.3h1.4V5.4c-.2 0-1.1-.1-2.1-.1-2.1 0-3.5 1.3-3.5 3.6v1.8H8.3v2.6h2.2V20h2.9Z" />
      ) : kind === "linkedin" ? (
        <path d="M6.5 8.8H3.8V20h2.7V8.8ZM5.1 7.3a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2ZM20.2 13.8c0-3-1.6-4.4-3.7-4.4-1.7 0-2.5.9-2.9 1.5V9.6h-2.8V20h2.8v-5.3c0-1.4.3-2.8 2-2.8s1.7 1.6 1.7 2.9V20h2.9v-6.2Z" />
      ) : kind === "whatsapp" ? (
        <path d="M12 4a7.7 7.7 0 0 0-6.6 11.7L4.3 20l4.4-1.1A7.7 7.7 0 1 0 12 4Zm0 1.8a5.9 5.9 0 0 1 5.1 9 5.9 5.9 0 0 1-8.8 1.7l-.5-.3-2.3.6.6-2.2-.3-.5A5.9 5.9 0 0 1 12 5.8Zm-2.1 3c-.2 0-.4.1-.6.3-.2.2-.7.7-.7 1.6s.7 1.8.8 1.9c.1.1 1.3 2.1 3.3 2.9 1.7.6 2 .5 2.4.5.4 0 1.2-.5 1.3-1 .2-.5.2-.9.1-1-.1-.1-.2-.2-.4-.3l-1.4-.7c-.2-.1-.4-.1-.5.1l-.6.8c-.1.2-.3.2-.5.1-.2-.1-1-.4-1.9-1.2-.7-.6-1.2-1.4-1.3-1.6-.1-.2 0-.4.1-.5l.4-.5c.1-.1.1-.3.2-.4 0-.2 0-.3-.1-.4l-.6-1.4c-.2-.4-.4-.4-.5-.4h-.4Z" />
      ) : (
        <path d="M10.6 13.4a4.4 4.4 0 0 0 6.2 0l2.1-2.1a4.4 4.4 0 0 0-6.2-6.2l-1.2 1.2 1.3 1.3 1.2-1.2a2.6 2.6 0 0 1 3.7 3.7l-2.2 2.1a2.6 2.6 0 0 1-3.6 0l-1.3 1.2Zm2.8-2.8a4.4 4.4 0 0 0-6.2 0l-2.1 2.1a4.4 4.4 0 0 0 6.2 6.2l1.2-1.2-1.3-1.3-1.2 1.2a2.6 2.6 0 0 1-3.7-3.7l2.2-2.1a2.6 2.6 0 0 1 3.6 0l1.3-1.2Z" />
      )}
    </svg>
  );
}

export function Footer({ settings }: { settings: SiteContent | null }) {
  // Year resolves after mount so prerendering never freezes a build-time date.
  const now = useNow(3_600_000);
  const year = now === null ? null : new Date(now).getFullYear();
  const { branding } = useBranding();
  const tagline = settings?.footerTagline?.trim() ?? "";
  const foundingLabel = formatFoundingDate(settings?.foundingDate);

  const socials: Array<{ label: string; url: string }> = [];
  const seenUrls = new Set<string>();
  const addSocial = (label: string, url: string) => {
    const cleanLabel = label.trim();
    const cleanUrl = url.trim();
    if (
      cleanLabel === "" ||
      !/^https?:\/\//i.test(cleanUrl) ||
      seenUrls.has(cleanUrl)
    ) {
      return;
    }
    seenUrls.add(cleanUrl);
    socials.push({ label: cleanLabel, url: cleanUrl });
  };
  for (const item of settings?.socialLinks ?? []) addSocial(item.label, item.url);
  if (settings?.socials) {
    for (const key of [
      "facebook",
      "linkedin",
      "instagram",
      "whatsapp",
    ] as const) {
      addSocial(SOCIAL_LABEL[key], settings.socials[key] ?? "");
    }
  }

  const linkClassName =
    "inline-flex text-slate-300 transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

  return (
    <footer
      id="contact"
      className="relative scroll-mt-20 overflow-x-clip border-t border-white/10 bg-[#0F213D] text-white"
    >
      <div className={cn(PAGE_CONTAINER, "py-10 sm:py-12 lg:py-14")}>
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-12 lg:gap-10">
          <div className="min-w-0 sm:col-span-2 lg:col-span-5">
            <div className="flex items-center gap-3">
              <span
                className={cn(
                  "inline-flex shrink-0 items-center justify-center",
                  branding.footerLogoShowWhiteTile
                    ? "max-h-12 max-w-[196px] rounded-md bg-white p-1"
                    : "max-h-10 max-w-[180px]",
                )}
              >
                <Logo
                  slot="footer"
                  size={36}
                  className="h-9 max-h-10 w-auto max-w-[180px] object-contain"
                />
              </span>
              <div className="min-w-0">
                <p className="text-[15px] font-semibold leading-tight text-white">
                  Career Club STEC (CCS)
                </p>
                <p className="mt-0.5 text-[12.5px] leading-[1.4] text-slate-300">
                  Sylhet Textile Engineering College
                </p>
              </div>
            </div>

            <p className="mt-4 max-w-[38ch] text-[13px] leading-[1.6] text-slate-300">
              {tagline || "Learn. Explore. Connect. Grow."}
            </p>

            <p className="mt-3 text-[12px] text-slate-400 tabular-nums">
              Club Founded: {foundingLabel}
            </p>
            <p className="mt-1.5 max-w-[48ch] text-[12px] leading-[1.5] text-slate-400">
              {COLLEGE_IDENTITY_LINE}
            </p>

            {socials.length > 0 ? (
              <ul
                className="mt-5 flex flex-wrap items-center gap-2"
                aria-label="Social links"
              >
                {socials.map((social) => (
                  <li key={social.url}>
                    <a
                      href={social.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={social.label}
                      title={social.label}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-white/10 bg-white/5 text-slate-300 transition-colors hover:border-white/25 hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                    >
                      <SocialIcon
                        kind={socialKind(social.label, social.url)}
                      />
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          <div className="grid min-w-0 grid-cols-2 gap-6 sm:col-span-2 sm:gap-8 lg:col-span-7 lg:grid-cols-7 lg:gap-10">
            <nav aria-label="Explore" className="min-w-0 lg:col-span-3">
              <h2 className="mb-3 text-[12.5px] font-semibold text-white">
                Explore
              </h2>
              <ul className="space-y-2 text-[13px] text-slate-300">
                {EXPLORE_LINKS.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className={linkClassName}>
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <nav aria-label="Community" className="min-w-0 lg:col-span-4">
              <h2 className="mb-3 text-[12.5px] font-semibold text-white">
                Community
              </h2>
              <ul className="space-y-2 text-[13px] text-slate-300">
                {COMMUNITY_LINKS.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className={linkClassName}>
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-3 border-t border-white/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[12.5px] text-slate-300 tabular-nums">
            © {year !== null ? year : 2026} {APP_NAME}. All rights reserved.
          </p>
          <Link
            href="/admin"
            className="w-fit text-[12.5px] text-slate-300 underline underline-offset-4 transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            Admin CMS <span aria-hidden>→</span>
          </Link>
        </div>
      </div>
    </footer>
  );
}
