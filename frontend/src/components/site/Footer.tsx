"use client";

import Link from "next/link";
import { APP_NAME, FOOTER_LINKS } from "@/config/site";
import { useNow } from "@/lib/useNow";
import type { SiteContent } from "@/types/cms";
import { AdminInlineLink } from "./AdminInlineLink";
import { Logo } from "./Logo";

const MICRO_LABEL =
 "text-sm font-medium text-canvas/60";

const SOCIAL_LABEL: Record<"facebook" | "linkedin" | "instagram" | "whatsapp", string> = {
 facebook: "Facebook",
 linkedin: "LinkedIn",
 instagram: "Instagram",
 whatsapp: "WhatsApp",
};

export function Footer({ settings }: { settings: SiteContent | null }) {
 // Year resolves after mount so prerendering never freezes a build-time date.
 const now = useNow(3_600_000);
 const year = now === null ? null : new Date(now).getFullYear();
 const email = settings?.contactEmail?.trim() ?? "";
 const phone = settings?.contactPhone?.trim() ?? "";
 const address = settings?.contactAddress?.trim() ?? "";
 const tagline = settings?.footerTagline?.trim() ?? "";
 const affiliation = settings?.disambiguationLine?.trim() ?? "";
 const hasContact = email !== "" || phone !== "" || address !== "";
 const telHref = phone.replace(/[^\d+]/g, "");

 const socials: Array<{ label: string; url: string }> = [];
 const seenUrls = new Set<string>();
 const addSocial = (label: string, url: string) => {
  const cleanLabel = label.trim();
  const cleanUrl = url.trim();
  if (cleanLabel === "" || !/^https?:\/\//i.test(cleanUrl) || seenUrls.has(cleanUrl)) {
   return;
  }
  seenUrls.add(cleanUrl);
  socials.push({ label: cleanLabel, url: cleanUrl });
 };
 for (const item of settings?.socialLinks ?? []) addSocial(item.label, item.url);
 if (settings?.socials) {
  for (const key of ["facebook", "linkedin", "instagram", "whatsapp"] as const) {
   addSocial(SOCIAL_LABEL[key], settings.socials[key] ?? "");
  }
 }

 return (
  <footer
   id="contact"
   className="scroll-mt-24 border-t border-canvas/10 bg-navy text-canvas"
  >
   <div className="mx-auto w-full max-w-6xl px-5 py-14 sm:px-8 lg:py-16">
    <div className="grid gap-12 lg:grid-cols-12">
     <div className="lg:col-span-5">
      <div className="flex items-center gap-3.5">
       <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white p-1.5">
        <Logo size={40} className="h-10 w-10 object-contain" />
       </span>
       <div>
        <p className="font-display text-lg font-semibold tracking-[-0.02em] text-white">
         {APP_NAME}
        </p>
        <p className="mt-0.5 text-xs text-canvas/55">
         Founding Chapter, Sylhet
        </p>
       </div>
      </div>
      {tagline ? (
       <p className="mt-6 max-w-[42ch] text-[15px] leading-7 text-canvas/75">
        {tagline}
       </p>
      ) : null}
      {affiliation ? (
       <p className="mt-5 max-w-[46ch] text-xs leading-5 text-canvas/65">
        {affiliation}
       </p>
      ) : null}
     </div>

     <div className="lg:col-span-4">
      <h2 className={MICRO_LABEL}>Contact</h2>
      {hasContact ? (
       <ul className="mt-5 space-y-3 text-sm leading-6">
        {email ? (
         <li>
          <a
           href={`mailto:${email}`}
           className="text-canvas/80 underline decoration-canvas/25 underline-offset-4 transition-colors hover:text-white hover:decoration-canvas/60"
          >
           {email}
          </a>
         </li>
        ) : null}
        {phone ? (
         <li>
          <a
           href={`tel:${telHref}`}
           className="tabular-nums text-canvas/80 underline decoration-canvas/25 underline-offset-4 transition-colors hover:text-white hover:decoration-canvas/60"
          >
           {phone}
          </a>
         </li>
        ) : null}
        {address ? (
         <li className="max-w-[34ch] whitespace-pre-line text-canvas/70">
          {address}
         </li>
        ) : null}
       </ul>
      ) : (
       <p className="mt-5 max-w-[32ch] text-sm leading-6 text-canvas/55">
        Contact details will appear here once added in the admin panel.
       </p>
      )}
     </div>

     <div className="lg:col-span-3">
      <h2 className={MICRO_LABEL}>Explore</h2>
      <ul className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
       {FOOTER_LINKS.map((link) => (
        <li key={link.href}>
         <Link
          href={link.href}
          className="text-canvas/75 transition-colors hover:text-white"
         >
          {link.label}
         </Link>
        </li>
       ))}
      </ul>

      {socials.length > 0 ? (
       <div className="mt-7">
        <h3 className={MICRO_LABEL}>Follow</h3>
        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
         {socials.map((social) => (
          <li key={social.url}>
           <a
            href={social.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-canvas/80 underline decoration-canvas/25 underline-offset-4 transition-colors hover:text-white hover:decoration-canvas/60"
           >
            {social.label}
           </a>
          </li>
         ))}
        </ul>
       </div>
      ) : null}
     </div>
    </div>

    <div className="mt-14 flex flex-col gap-3 border-t border-canvas/10 pt-6 text-xs text-canvas/55 sm:flex-row sm:items-center sm:justify-between">
     <p className="tabular-nums">
      ©{year !== null ? ` ${year}` : ""} {APP_NAME}
     </p>
     <AdminInlineLink tone="dark" />
    </div>
   </div>
  </footer>
 );
}
