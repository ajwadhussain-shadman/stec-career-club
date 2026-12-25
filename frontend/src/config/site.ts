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
   { label: "Campus", href: "/#campus" },
   { label: "Gallery", href: "/#gallery" },
   { label: "Leadership", href: "/#leadership" },
   { label: "Top Results", href: "/#results" },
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

export const FOOTER_LINKS = [
 { label: "About", href: "/about" },
 { label: "Focus", href: "/#focus" },
 { label: "Events", href: "/events" },
 { label: "Campus", href: "/#campus" },
 { label: "Gallery", href: "/#gallery" },
 { label: "Academics", href: "/academics" },
 { label: "Blog", href: "/blog" },
 { label: "Donate", href: "/donate" },
 { label: "Contact", href: "/contact" },
 { label: "Join the Club", href: "/join" },
] as const;

/** Structural / empty-state chrome only — never club copy. */
export const CHROME = {
 bannerFrame: "Banner photo, 16:9",
 posterFrame: "Event photo, 16:9",
 campusFrame: "Campus photo, 4:3",
 galleryFrame: "Gallery photo",
 spotlightFrame: "Spotlight event",
 emptyEvents: "Event photo",
} as const;
