"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { APP_NAME, DHAKA_TIME_ZONE } from "@/config/site";
import { errorMessage } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/cn";
import { ROLE_LABEL } from "@/lib/portal";
import { useNow } from "@/lib/useNow";
import type { AccountUser } from "@/types/api";
import { NotificationBell } from "@/components/NotificationBell";
import { useToast } from "@/components/admin/Toast";
import { Logo } from "@/components/site/Logo";

const NAV_GROUPS = [
 {
  heading: null,
  items: [
   { href: "/portal", label: "Today" },
   { href: "/notifications", label: "Notifications" },
  ],
 },
 {
  heading: "Academics",
  items: [
   { href: "/portal/routine", label: "Class Routine" },
   { href: "/portal/resources", label: "Notes & Past Questions" },
  ],
 },
 {
  heading: null,
  items: [
   { href: "/portal/notices", label: "Notices & Events" },
   { href: "/portal/profile", label: "My Profile" },
  ],
 },
] as const;

function DhakaClock() {
 const now = useNow(1000);
 if (now === null) {
  return (
   <span className="font-mono text-[11px] tabular-nums text-ink-muted">
    Asia/Dhaka --:--:--
   </span>
  );
 }
 const formatted = new Intl.DateTimeFormat("en-GB", {
  timeZone: DHAKA_TIME_ZONE,
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
 }).format(new Date(now));
 return (
  <span className="whitespace-nowrap font-mono text-[11px] tabular-nums text-ink-secondary">
   {formatted} — Asia/Dhaka
  </span>
 );
}

function PortalShellFrame({ user, children }: { user: AccountUser; children: ReactNode }) {
 const { toast } = useToast();
 const pathname = usePathname();
 const [drawerOpen, setDrawerOpen] = useState(false);
 const [signingOut, setSigningOut] = useState(false);
 const [previewQuery, setPreviewQuery] = useState("");

 useEffect(() => {
  let active = true;
  void (async () => {
   await Promise.resolve();
   if (!active) return;
   const cohortId = new URLSearchParams(window.location.search).get("cohortId") ?? "";
   if (/^[a-f\d]{24}$/i.test(cohortId)) {
    setPreviewQuery(`cohortId=${encodeURIComponent(cohortId)}`);
   }
  })();
  return () => {
   active = false;
  };
 }, []);

 useEffect(() => {
  if (!drawerOpen) return;
  const previousOverflow = document.body.style.overflow;
  document.body.style.overflow = "hidden";
  const handleKeyDown = (event: KeyboardEvent) => {
   if (event.key === "Escape") setDrawerOpen(false);
  };
  document.addEventListener("keydown", handleKeyDown);
  return () => {
   document.body.style.overflow = previousOverflow;
   document.removeEventListener("keydown", handleKeyDown);
  };
 }, [drawerOpen]);

 async function handleSignOut() {
  if (signingOut) return;
  setSigningOut(true);
  try {
   await authClient.signOut();
  } catch (cause) {
   toast(errorMessage(cause), "error");
  } finally {
   setSigningOut(false);
  }
 }

 const previewSuffix = previewQuery ? `?${previewQuery}` : "";
 const isActive = (href: string) =>
  href === "/portal" ? pathname === "/portal" : pathname.startsWith(href);

 const sidebarBody = (onNavigate?: () => void) => (
  <>
   <div className="flex h-16 items-center gap-3 border-b border-hairline px-4 pr-12">
    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white p-1 ring-1 ring-hairline">
     <Logo size={36} className="h-full w-full object-contain" />
    </span>
    <div className="min-w-0">
     <p className="truncate font-display text-sm font-semibold leading-tight text-ink">
      {APP_NAME}
     </p>
     <p className="text-xs text-ink-muted">Student Portal</p>
    </div>
   </div>

   <nav aria-label="Student portal sections" className="flex flex-1 flex-col overflow-y-auto py-4">
    {NAV_GROUPS.map((group, groupIndex) => (
     <div key={`portal-nav-${groupIndex}`} className={cn(groupIndex > 0 && "mt-3 border-t border-hairline pt-3")}>
      {group.heading ? (
       <p className="px-4 pb-1.5 text-[11px] font-medium text-ink-muted">
        {group.heading}
       </p>
      ) : null}
      {group.items.map((item) => {
       const active = isActive(item.href);
       return (
        <Link
         key={item.href}
         href={`${item.href}${previewSuffix}`}
         onClick={onNavigate}
         aria-current={active ? "page" : undefined}
         className={cn(
          "flex items-center border-l-2 px-4 py-2.5 text-[13px] font-medium transition-colors",
          active
           ? "border-navy bg-surface text-ink"
           : "border-transparent text-ink-secondary hover:bg-canvas-alt hover:text-ink",
         )}
        >
         {item.label}
        </Link>
       );
      })}
     </div>
    ))}
   </nav>

   <div className="space-y-3 border-t border-hairline p-4">
    <div className="min-w-0">
     <p className="truncate text-[13px] font-medium text-ink">
      {user.name || "Student Account"}
     </p>
     <p className="mt-0.5 truncate text-xs text-ink-muted">{user.email}</p>
     <p className="mt-1 text-xs text-ink-muted">
      {ROLE_LABEL[user.role ?? "STUDENT"] ?? "Student"}
     </p>
    </div>

    {user.role === "CR" || user.role === "ADMIN" ? (
     <Link
      href={user.role === "ADMIN" ? `/cr${previewSuffix}` : "/cr"}
      onClick={onNavigate}
      className="inline-flex text-xs font-medium text-ink-secondary underline decoration-line-strong underline-offset-4 transition-colors hover:text-navy hover:decoration-navy"
     >
      CR Panel
     </Link>
    ) : null}

    {user.role === "ADMIN" ? (
     <Link
      href="/admin"
      onClick={onNavigate}
      className="inline-flex text-xs font-medium text-ink-secondary underline decoration-line-strong underline-offset-4 transition-colors hover:text-navy hover:decoration-navy"
     >
      Admin Panel
     </Link>
    ) : null}

    <div className="flex flex-col gap-2 pt-1">
     <Link
      href="/"
      onClick={onNavigate}
      className="inline-flex items-center justify-center rounded-lg border border-line-strong bg-canvas px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:border-navy hover:text-navy"
     >
      Back to Main Site
     </Link>
     <button
      type="button"
      onClick={() => void handleSignOut()}
      disabled={signingOut}
      className="inline-flex items-center justify-center rounded-lg border border-hairline bg-canvas px-3.5 py-2 text-xs font-semibold text-ink-secondary transition-colors hover:border-navy hover:text-navy disabled:cursor-not-allowed disabled:opacity-60"
     >
      {signingOut ? "Signing out..." : "Sign Out"}
     </button>
    </div>
   </div>
  </>
 );

 return (
  <div className="min-h-screen bg-canvas-alt">
   <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-hairline bg-canvas lg:flex">
    {sidebarBody()}
   </aside>

   {drawerOpen ? (
    <div className="fixed inset-0 z-50 lg:hidden" role="presentation">
     <button
      type="button"
      aria-label="Close student portal menu"
      className="ccs-fade-in absolute inset-0 bg-ink/70 backdrop-blur-[14px]"
      onClick={() => setDrawerOpen(false)}
     />
     <div
      className="absolute inset-y-0 left-0 flex w-72 max-w-[86vw] flex-col border-r border-hairline bg-canvas"
      role="dialog"
      aria-modal="true"
      aria-label="Student portal menu"
     >
      <button
       type="button"
       onClick={() => setDrawerOpen(false)}
       className="absolute right-3 top-3.5 z-10 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-hairline bg-canvas text-ink"
       aria-label="Close menu"
      >
       ✕
      </button>
      {sidebarBody(() => setDrawerOpen(false))}
     </div>
    </div>
   ) : null}

   <div className="lg:pl-64">
    <header className="sticky top-0 z-20 border-b border-hairline bg-canvas/95 backdrop-blur-md">
     <div className="flex min-h-16 items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-2.5">
       <button
        type="button"
        onClick={() => setDrawerOpen(true)}
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-hairline bg-canvas text-ink transition-colors hover:border-navy lg:hidden"
        aria-label="Open student portal menu"
       >
        <svg aria-hidden viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.5">
         <path d="M3 6h14M3 10h14M3 14h14" />
        </svg>
       </button>
       <span className="truncate font-display text-sm font-semibold text-ink lg:hidden">
        Student Portal
       </span>
      </div>
      <div className="flex items-center shrink-0 gap-2 sm:gap-3">
       <span className="hidden sm:inline-flex">
        <DhakaClock />
       </span>
       <NotificationBell />
      </div>
     </div>
    </header>

    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
     {children}
    </main>
   </div>
  </div>
 );
}

export function PortalShell({ user, children }: { user: AccountUser; children: ReactNode }) {
 return <PortalShellFrame user={user}>{children}</PortalShellFrame>;
}
