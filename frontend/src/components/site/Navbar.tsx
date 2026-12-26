"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { APP_NAME, DRAWER_NAV_GROUPS, NAV_LINKS, PAGE_CONTAINER } from "@/config/site";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/cn";
import { NotificationBell } from "@/components/NotificationBell";
import { useBranding } from "@/components/BrandingProvider";
import { AuthButton } from "./AuthButton";
import { Logo } from "./Logo";

const DRAWER_LINK_BASE =
 "flex w-full items-center rounded-md border-l-2 px-2.5 py-2.5 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy";
const DRAWER_LINK_INACTIVE =
 "border-transparent text-ink-secondary hover:bg-canvas-alt hover:text-navy";
const DRAWER_LINK_ACTIVE = "border-navy bg-surface font-semibold text-navy";

const TRACKED_HASH_SECTIONS = [
 "focus",
 "campus",
 "gallery",
 "leadership",
 "results",
] as const;
type TrackedHashSection = (typeof TRACKED_HASH_SECTIONS)[number];
type ActiveHomeSection = "home" | TrackedHashSection | null;
type AriaCurrent = "page" | "location" | undefined;

function academicsRouteActive(pathname: string): boolean {
 return (
  pathname === "/academics" ||
  pathname.startsWith("/academics/") ||
  pathname === "/portal/routine" ||
  pathname === "/portal/resources" ||
  pathname === "/portal/notices"
 );
}

export function Navbar() {
 const pathname = usePathname();
 const [open, setOpen] = useState(false);
 const [signingOut, setSigningOut] = useState(false);
 const [drawerError, setDrawerError] = useState<string | null>(null);
 const [activeHomeSection, setActiveHomeSection] =
  useState<ActiveHomeSection>("home");
 const { branding } = useBranding();
 const { data: session, isPending } = authClient.useSession();

 const user = session?.user as
  | (NonNullable<typeof session>["user"] & {
    role?: string;
    status?: string;
   })
  | undefined;

 const approved = user?.status === "APPROVED";
 const isAdmin = approved && user?.role === "ADMIN";
 const canCrPanel = approved && (user?.role === "CR" || user?.role === "ADMIN");

 const primary =
  !session
   ? { href: "/join", label: "Join the Club" }
   : isAdmin
    ? { href: "/admin", label: "Admin Panel" }
    : approved
     ? { href: "/portal", label: "Student Portal" }
     : { href: "/join", label: "Check Sign-Up" };

 const primaryClass =
  "inline-flex h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-lg bg-navy px-3.5 py-2 text-[13px] font-semibold text-canvas transition-colors hover:bg-navy-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy";

 useEffect(() => {
  if (pathname !== "/") return;
  let active = true;
  const observed = new Set<Element>();

  const compute = () => {
   if (!active) return;
   const resultsSection = document.getElementById("results");
   const atBottom =
    window.scrollY > 0 &&
    resultsSection !== null &&
    window.scrollY + window.innerHeight >=
     document.documentElement.scrollHeight - 2;
   if (atBottom) {
    setActiveHomeSection("results");
    return;
   }
   const line = window.innerHeight * 0.35;
   let current: TrackedHashSection | null = null;
   for (const id of TRACKED_HASH_SECTIONS) {
    const element = document.getElementById(id);
    if (!element) continue;
    const rect = element.getBoundingClientRect();
    if (rect.top <= line && rect.bottom > line) {
     current = id;
     break;
    }
   }
   if (current) {
    setActiveHomeSection(current);
    return;
   }
   const first = document.getElementById("focus");
   const nearTop = first
    ? window.scrollY + window.innerHeight * 0.35 <
      first.getBoundingClientRect().top + window.scrollY
    : window.scrollY < window.innerHeight * 0.35;
   setActiveHomeSection(nearTop ? "home" : null);
  };

  let frame = 0;
  const schedule = () => {
   if (frame) return;
   frame = window.requestAnimationFrame(() => {
    frame = 0;
    compute();
   });
  };

  const observer = new IntersectionObserver(schedule, {
   rootMargin: "-35% 0px -55% 0px",
   threshold: 0,
  });

  const observeAll = () => {
   for (const id of TRACKED_HASH_SECTIONS) {
    const element = document.getElementById(id);
    if (element && !observed.has(element)) {
     observer.observe(element);
     observed.add(element);
    }
   }
  };

  observeAll();
  schedule();
  window.addEventListener("scroll", schedule, { passive: true });
  const mutation = new MutationObserver(() => {
   observeAll();
   schedule();
  });
  mutation.observe(document.body, { childList: true, subtree: true });

  return () => {
   active = false;
   if (frame) window.cancelAnimationFrame(frame);
   window.removeEventListener("scroll", schedule);
   observer.disconnect();
   mutation.disconnect();
  };
 }, [pathname]);

 useEffect(() => {
  if (!open) return;
  const previousOverflow = document.body.style.overflow;
  document.body.style.overflow = "hidden";
  const handleKeyDown = (event: KeyboardEvent) => {
   if (event.key === "Escape") setOpen(false);
  };
  document.addEventListener("keydown", handleKeyDown);
  return () => {
   document.body.style.overflow = previousOverflow;
   document.removeEventListener("keydown", handleKeyDown);
  };
 }, [open]);

 function desktopLinkState(href: string): { active: boolean; ariaCurrent: AriaCurrent } {
  if (href === "/about") {
   const active = pathname === "/about";
   return { active, ariaCurrent: active ? "page" : undefined };
  }
  if (href === "/events") {
   const active = pathname === "/events" || pathname.startsWith("/events/");
   return { active, ariaCurrent: active ? "page" : undefined };
  }
  if (href === "/academics") {
   const active = academicsRouteActive(pathname);
   return { active, ariaCurrent: active ? "page" : undefined };
  }
  if (href === "/#campus") {
   const active = pathname === "/" && activeHomeSection === "campus";
   return { active, ariaCurrent: active ? "location" : undefined };
  }
  return { active: false, ariaCurrent: undefined };
 }

 function drawerLinkState(href: string): { active: boolean; ariaCurrent: AriaCurrent } {
  if (href.startsWith("/#")) {
   const hash = href.slice(2);
   const active = pathname === "/" && activeHomeSection === hash;
   return { active, ariaCurrent: active ? "location" : undefined };
  }
  if (href === "/") {
   const active = pathname === "/" && activeHomeSection === "home";
   return { active, ariaCurrent: active ? "page" : undefined };
  }
  if (href === "/about") {
   const active = pathname === "/about";
   return { active, ariaCurrent: active ? "page" : undefined };
  }
  if (href === "/events") {
   const active = pathname === "/events" || pathname.startsWith("/events/");
   return { active, ariaCurrent: active ? "page" : undefined };
  }
  if (href === "/blog") {
   const active = pathname === "/blog" || pathname.startsWith("/blog/");
   return { active, ariaCurrent: active ? "page" : undefined };
  }
  if (href === "/academics") {
   const active = academicsRouteActive(pathname);
   return { active, ariaCurrent: active ? "page" : undefined };
  }
  if (href === "/donate") {
   const active = pathname === "/donate" || pathname.startsWith("/donate/");
   return { active, ariaCurrent: active ? "page" : undefined };
  }
  if (href === "/contact") {
   const active = pathname === "/contact" || pathname.startsWith("/contact/");
   return { active, ariaCurrent: active ? "page" : undefined };
  }
  if (href === "/portal") {
   const active = pathname === "/portal" || pathname.startsWith("/portal/");
   return { active, ariaCurrent: active ? "page" : undefined };
  }
  if (href === "/cr") {
   const active = pathname === "/cr" || pathname.startsWith("/cr/");
   return { active, ariaCurrent: active ? "page" : undefined };
  }
  if (href === "/admin") {
   const active = pathname === "/admin" || pathname.startsWith("/admin/");
   return { active, ariaCurrent: active ? "page" : undefined };
  }
  if (href === "/notifications") {
   const active =
    pathname === "/notifications" || pathname.startsWith("/notifications/");
   return { active, ariaCurrent: active ? "page" : undefined };
  }
  const active = pathname === href || pathname.startsWith(`${href}/`);
  return { active, ariaCurrent: active ? "page" : undefined };
 }

 function drawerLinkClass(href: string): string {
  return cn(
   DRAWER_LINK_BASE,
   drawerLinkState(href).active ? DRAWER_LINK_ACTIVE : DRAWER_LINK_INACTIVE,
  );
 }

 async function handleDrawerSignOut() {
  if (signingOut) return;
  setSigningOut(true);
  setDrawerError(null);
  try {
   await authClient.signOut();
   setOpen(false);
  } catch {
   setDrawerError("We couldn't sign you out. Please try again.");
  } finally {
   setSigningOut(false);
  }
 }

 return (
  <>
   <header className="sticky top-0 z-40 border-b border-hairline bg-canvas-alt/90 backdrop-blur-xl">
    <div className={cn(PAGE_CONTAINER, "relative flex h-16 items-center justify-between gap-3 overflow-visible")}>
     <div className="flex min-w-0 flex-1 items-center gap-2 overflow-visible sm:gap-3 lg:flex-initial">
      <button
       type="button"
       onClick={() => {
        setDrawerError(null);
        setOpen(true);
       }}
       aria-label="Open menu"
       aria-expanded={open}
       aria-controls="site-drawer"
       className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-hairline bg-canvas text-ink transition-colors hover:border-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
      >
       <svg
        aria-hidden
        viewBox="0 0 20 20"
        className="h-4 w-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
       >
        <path d="M3 6h14M3 10h14M3 14h14" />
       </svg>
      </button>

      <Link
       href="/"
       className="flex min-w-0 flex-1 items-center gap-2 overflow-visible rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-navy"
       aria-label={`${APP_NAME} home`}
      >
       <span
        className={cn(
         "inline-flex h-9 max-w-[110px] shrink-0 items-center justify-center overflow-visible sm:max-w-[160px]",
         branding.navbarLogoShowWhiteTile &&
          "rounded-lg bg-white p-1 ring-1 ring-hairline",
        )}
       >
        <Logo
         size={36}
         className="h-full max-h-8 w-auto max-w-[110px] shrink-0 object-contain sm:max-h-9 sm:max-w-[160px]"
        />
       </span>
       <span className="min-w-0 truncate font-display text-[15px] font-semibold tracking-[-0.025em] text-ink sm:text-[16px]">
        Career Club STEC
       </span>
      </Link>
     </div>

     <nav
      aria-label="Primary"
      className="hidden h-full shrink-0 items-center gap-5 whitespace-nowrap lg:flex xl:gap-6"
     >
      {NAV_LINKS.map((link) => {
       const state = desktopLinkState(link.href);
       return (
        <Link
         key={link.href}
         href={link.href}
         aria-current={state.ariaCurrent}
         className={cn(
          "relative flex h-full items-center text-[13.5px] transition-colors duration-150 after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:content-[''] after:transition-colors after:duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy",
          state.active
           ? "font-semibold text-[#14294B] after:bg-[#14294B]"
           : "font-medium text-[#4B5563] after:bg-transparent hover:text-[#14294B]",
         )}
        >
         {link.label}
        </Link>
       );
      })}
     </nav>

     <div className="flex shrink-0 items-center gap-1.5 overflow-visible">
      <div className="hidden items-center gap-1.5 md:flex">
       {isPending ? (
        <span
         aria-hidden
         className="inline-block h-9 w-24 animate-pulse rounded-lg bg-surface"
        />
       ) : (
        <Link href={primary.href} className={primaryClass}>
         {primary.label}
        </Link>
       )}
       <AuthButton />
      </div>
      {!isPending && !session ? (
       <Link
        href="/login"
        className="inline-flex h-9 shrink-0 items-center justify-center rounded-md border border-[#E5E3DC] bg-white px-2.5 text-[13px] font-medium text-ink-secondary transition-colors hover:border-navy hover:text-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy md:hidden"
       >
        Sign In
       </Link>
      ) : null}
      {!isPending && session ? <NotificationBell /> : null}
     </div>
    </div>
   </header>

   {open ? (
    <div className="fixed inset-0 z-[80]">
     <button
      type="button"
      aria-label="Close menu"
      onClick={() => setOpen(false)}
      className="ccs-fade-in absolute inset-0 bg-ink/70 backdrop-blur-[14px]"
     />
     <aside
      id="site-drawer"
      role="dialog"
      aria-modal="true"
      aria-label="Site menu"
      className="ccs-drawer-in absolute inset-y-0 left-0 flex w-80 max-w-[88vw] flex-col border-r border-hairline bg-canvas"
     >
      <div className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-hairline bg-canvas-alt/70 px-4 sm:px-5">
       <Link
        href="/"
        onClick={() => setOpen(false)}
        className="flex min-w-0 items-center gap-2.5 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
       >
        <span
         className={cn(
          "inline-flex h-9 max-w-[110px] shrink-0 items-center justify-center overflow-visible sm:max-w-[160px]",
          branding.navbarLogoShowWhiteTile &&
           "rounded-lg bg-white p-1 ring-1 ring-hairline",
         )}
        >
         <Logo
          size={36}
          className="h-full max-h-8 w-auto max-w-[110px] shrink-0 object-contain sm:max-h-9 sm:max-w-[160px]"
         />
        </span>
        <span className="min-w-0 truncate font-display text-[15px] font-semibold tracking-[-0.02em] text-ink">
         Career Club STEC
        </span>
       </Link>
       <button
        type="button"
        onClick={() => setOpen(false)}
        aria-label="Close menu"
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-hairline bg-canvas text-ink transition-colors hover:border-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
       >
        <svg
         aria-hidden
         viewBox="0 0 20 20"
         className="h-4 w-4"
         fill="none"
         stroke="currentColor"
         strokeWidth="1.5"
        >
         <path d="M4 4l12 12M16 4L4 16" />
        </svg>
       </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-5">
       {DRAWER_NAV_GROUPS.map((group) => (
        <div key={group.heading} className="mb-6 last:mb-0">
         <p className="px-2.5 text-xs font-medium text-ink-muted">{group.heading}</p>
         <nav aria-label={group.heading} className="mt-1.5 flex flex-col gap-0.5">
          {group.items.map((link) => {
           const state = drawerLinkState(link.href);
           return (
            <Link
             key={link.href}
             href={link.href}
             onClick={() => setOpen(false)}
             aria-current={state.ariaCurrent}
             className={drawerLinkClass(link.href)}
            >
             {link.label}
            </Link>
           );
          })}
         </nav>
        </div>
       ))}

       <div className="border-t border-hairline pt-5">
        <p className="px-2.5 text-xs font-medium text-ink-muted">Account</p>
        <div className="mt-1.5 flex flex-col gap-0.5">
         {isPending ? (
          <span className="px-2.5 py-2.5 text-sm text-ink-muted">Checking account...</span>
         ) : !session ? (
          <>
           <Link
            href="/join"
            onClick={() => setOpen(false)}
            aria-current={drawerLinkState("/join").ariaCurrent}
            className={drawerLinkClass("/join")}
           >
            Join the Club
           </Link>
           <Link
            href="/login"
            onClick={() => setOpen(false)}
            aria-current={drawerLinkState("/login").ariaCurrent}
            className={drawerLinkClass("/login")}
           >
            Sign In
           </Link>
          </>
         ) : (
          <>
           <Link
            href="/portal"
            onClick={() => setOpen(false)}
            aria-current={drawerLinkState("/portal").ariaCurrent}
            className={drawerLinkClass("/portal")}
           >
            Student Portal
           </Link>
           {canCrPanel ? (
            <Link
             href="/cr"
             onClick={() => setOpen(false)}
             aria-current={drawerLinkState("/cr").ariaCurrent}
             className={drawerLinkClass("/cr")}
            >
             CR Panel
            </Link>
           ) : null}
           {isAdmin ? (
            <Link
             href="/admin"
             onClick={() => setOpen(false)}
             aria-current={drawerLinkState("/admin").ariaCurrent}
             className={drawerLinkClass("/admin")}
            >
             Admin Panel
            </Link>
           ) : null}
           <Link
            href="/notifications"
            onClick={() => setOpen(false)}
            aria-current={drawerLinkState("/notifications").ariaCurrent}
            className={drawerLinkClass("/notifications")}
           >
            Notifications
           </Link>
           <button
            type="button"
            onClick={() => void handleDrawerSignOut()}
            disabled={signingOut}
            className={cn(
             DRAWER_LINK_BASE,
             DRAWER_LINK_INACTIVE,
             "text-left disabled:cursor-not-allowed disabled:opacity-60",
            )}
           >
            {signingOut ? "Signing out..." : "Sign Out"}
           </button>
          </>
         )}
        </div>
        {drawerError ? (
         <p role="alert" className="mt-3 px-2.5 text-sm leading-6 text-claret">
          {drawerError}
         </p>
        ) : null}
       </div>
      </div>
     </aside>
    </div>
   ) : null}
  </>
 );
}
