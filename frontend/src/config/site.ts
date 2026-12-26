import siteLogo from "../../public/images/logo.jpeg";

/**
 * Central place for the few static bits of the public site.
 *
 * CMS rule: every piece of public copy, imagery, event data, stat and contact
 * detail comes from MongoDB/Cloudinary through the backend API. The static
 * logo below and structural UI labels/navigation are the only exceptions.
 */
export const SITE_LOGO_IMAGE = siteLogo;
/** Content-hashed Next.js URL generated from public/images/logo.jpeg. */
export const SITE_LOGO_SRC = siteLogo.src;
export const SITE_LOGO_ALT = "Career Club STEC (CCS) logo";

export const APP_NAME =
 process.env.NEXT_PUBLIC_APP_NAME ?? "Career Club STEC (CCS)";

export const SITE_URL = (
 process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"
).replace(/\/+$/, "");

export const DHAKA_TIME_ZONE =
 process.env.NEXT_PUBLIC_TIMEZONE ?? "Asia/Dhaka";

export const NAV_LINKS = [
 { label: "About", href: "/about" },
 { label: "Events", href: "/events" },
 { label: "Academics", href: "/academics" },
 { label: "Campus", href: "/#campus" },
] as const;

/** All public links grouped inside the left-side drawer. */
export const DRAWER_NAV_GROUPS = [
 {
  heading: "Explore",
  items: [
   { label: "Home", href: "/" },
   { label: "About", href: "/about" },
   { label: "Focus", href: "/#focus" },
   { label: "Events", href: "/events" },
   { label: "Campus", href: "/campus" },
   { label: "Gallery", href: "/gallery" },
   { label: "Leadership", href: "/leadership" },
   { label: "Top Results", href: "/results" },
   { label: "Blog / News", href: "/blog" },
  ],
 },
 {
  heading: "Club & Support",
  items: [
   { label: "Academics", href: "/academics" },
   { label: "Donate", href: "/donate" },
   { label: "Contact", href: "/contact" },
  ],
 },
] as const;

/** Kept as a flat list for any legacy consumers; the drawer uses DRAWER_NAV_GROUPS. */
export const MOBILE_NAV_LINKS: ReadonlyArray<{ label: string; href: string }> =
 DRAWER_NAV_GROUPS.flatMap((group) => [...group.items]);

export const PAGE_CONTAINER =
 "max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 w-full";

export const SECTION_HEADING =
 "font-display text-[1.45rem] sm:text-[1.7rem] lg:text-[1.85rem] leading-[1.15] tracking-[-0.02em] font-semibold text-ink";

export const SECTION_SUBTITLE =
 "text-[13.5px] sm:text-[14.5px] leading-[1.55] max-w-[54ch] text-ink-muted";

export const SECTION_PADDING = "py-10 sm:py-12 lg:py-14";

export const COMPACT_PRIMARY_BUTTON =
 "inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-navy px-3.5 py-2 text-[13px] font-semibold text-canvas transition-colors hover:bg-navy-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy";

export const COMPACT_SECONDARY_BUTTON =
 "inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-line-strong bg-canvas px-3.5 py-2 text-[13px] font-semibold text-ink transition-colors hover:border-navy hover:text-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy";

export const COMPACT_FILTER_BUTTON =
 "inline-flex h-9 items-center justify-center whitespace-nowrap rounded-lg border px-3 py-2 text-[13px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy";

export const COMPACT_FILTER_ACTIVE = "border-navy bg-navy text-canvas";
export const COMPACT_FILTER_INACTIVE =
 "border-hairline bg-canvas text-ink-secondary hover:border-navy hover:text-navy";

export const FOOTER_LINKS = [
 { label: "About", href: "/about" },
 { label: "Leadership", href: "/leadership" },
 { label: "Events", href: "/events" },
 { label: "Top Results", href: "/results" },
 { label: "Campus", href: "/campus" },
 { label: "Gallery", href: "/gallery" },
 { label: "Academics", href: "/academics" },
 { label: "Blog", href: "/blog" },
 { label: "Donate", href: "/donate" },
 { label: "Contact", href: "/contact" },
 { label: "Join the Club", href: "/join" },
] as const;


