"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { APP_NAME, DHAKA_TIME_ZONE, SITE_URL } from "@/config/site";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/cn";
import { useNow } from "@/lib/useNow";
import { NotificationBell } from "@/components/NotificationBell";
import { Logo } from "@/components/site/Logo";
import { Button, MICRO_LABEL } from "./ui";
import { ToastProvider } from "./Toast";

const NAV_GROUPS = [
 {
  heading: null,
  items: [
   { href: "/admin", label: "Overview", index: "01" },
   { href: "/admin/content", label: "Homepage & Club Info", index: "02" },
   { href: "/admin/cohorts", label: "Batches & Departments", index: "03" },
   { href: "/admin/users", label: "Students & Accounts", index: "04" },
   { href: "/admin/donations", label: "Donations", index: "05" },
  ],
 },
 {
  heading: "Academics",
  items: [
   { href: "/admin/routines", label: "Class Routines", index: "06" },
   { href: "/admin/resources", label: "Notes & Past Questions", index: "07" },
   { href: "/admin/results", label: "Top Results", index: "08" },
  ],
 },
 {
  heading: null,
  items: [
   { href: "/admin/audit-logs", label: "Activity History", index: "09" },
   { href: "/notifications", label: "Notifications", index: "10" },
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

function AdminGate({
 title,
 message,
 children,
}: {
 title: string;
 message: string;
 children: ReactNode;
}) {
 return (
  <div className="flex min-h-screen flex-col bg-canvas-alt">
   <header className="border-b border-hairline bg-canvas">
    <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
     <Link href="/" className="flex min-w-0 items-center gap-3">
      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white p-1 ring-1 ring-hairline">
       <Logo size={38} className="h-full w-full object-contain" />
      </span>
      <span className="truncate font-display text-[15px] font-semibold text-ink">{APP_NAME}</span>
     </Link>
     <Link href="/" className="shrink-0 text-[13px] font-medium text-ink-secondary transition-colors hover:text-ink">
      ← Back to Website
     </Link>
    </div>
   </header>
   <main className="flex flex-1 items-center justify-center px-5 py-16 sm:px-8">
    <div className="w-full max-w-md border border-hairline bg-canvas p-8">
     <p className={MICRO_LABEL}>Club Admin Panel</p>
     <h1 className="mt-3 font-display text-3xl font-semibold tracking-[-0.025em] text-ink">{title}</h1>
     <p className="mt-3 text-sm leading-6 text-ink-secondary">{message}</p>
     <div className="mt-6 flex flex-col gap-2.5">{children}</div>
    </div>
   </main>
  </div>
 );
}

export function AdminShell({ children }: { children: ReactNode }) {
 const { data: session, isPending } = authClient.useSession();
 const pathname = usePathname();
 const [drawerOpen, setDrawerOpen] = useState(false);
 const [busy, setBusy] = useState<"signin" | "signout" | null>(null);
 const [authError, setAuthError] = useState<string | null>(null);

 async function handleSignIn() {
  setAuthError(null);
  setBusy("signin");
  try {
   const result = await authClient.signIn.social({
    provider: "google",
    callbackURL: `${SITE_URL}/admin`,
    errorCallbackURL: `${SITE_URL}/admin`,
   });
   if (result.error) setAuthError(result.error.message ?? "We couldn't start Google sign-in. Please try again.");
  } catch {
   setAuthError("We couldn't start Google sign-in. Please try again.");
  } finally {
   setBusy(null);
  }
 }

 async function handleSignOut() {
  setAuthError(null);
  setBusy("signout");
  try {
   await authClient.signOut();
  } catch {
   setAuthError("We couldn't sign you out. Please try again.");
  } finally {
   setBusy(null);
  }
 }

 if (isPending) {
  return (
   <div className="flex min-h-screen items-center justify-center bg-canvas-alt px-5">
    <div className="h-44 w-full max-w-sm animate-pulse border border-hairline bg-canvas" aria-label="Checking whether you are signed in" />
   </div>
  );
 }

 if (!session) {
  return (
   <AdminGate
    title="Sign In to Manage the Website"
    message="Use an approved admin Google account to update the club website. Only approved admins can make changes."
   >
    <Button variant="primary" disabled={busy !== null} onClick={() => void handleSignIn()}>
     {busy === "signin" ? "Taking you to Google..." : "Sign In with Google"}
     <span aria-hidden>→</span>
    </Button>
    {authError ? <p role="alert" className="text-xs leading-5 text-claret">{authError}</p> : null}
   </AdminGate>
  );
 }

 const user = session.user as typeof session.user & { role?: string; status?: string };
 const isAdmin = user.role === "ADMIN" && user.status === "APPROVED";

 if (!isAdmin) {
  return (
   <AdminGate
    title="Admin Access Needed"
    message={`You're signed in as ${user.email}, but this account doesn't have permission to manage the website yet. Ask a club admin to approve your account.`}
   >
    <Button variant="secondary" disabled={busy !== null} onClick={() => void handleSignOut()}>
     {busy === "signout" ? "Signing out..." : "Sign Out"}
    </Button>
   </AdminGate>
  );
 }

 const isActive = (href: string) =>
  href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);

 const navLinks = (onNavigate?: () => void) => (
  <nav aria-label="Admin sections" className="flex flex-col gap-0.5">
   {NAV_GROUPS.map((group, groupIndex) => (
    <div
     key={`admin-nav-${groupIndex}`}
     className={cn(groupIndex > 0 && "mt-3 border-t border-hairline pt-3")}
    >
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
        href={item.href}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className={cn(
         "flex items-center gap-3 border-l-2 px-4 py-2.5 text-[13px] font-medium transition-colors",
         active
          ? "border-navy bg-surface text-ink"
          : "border-transparent text-ink-secondary hover:bg-canvas-alt hover:text-ink",
        )}
       >
        <span className="text-[11px] tabular-nums text-ink-muted">{item.index}</span>
        {item.label}
       </Link>
      );
     })}
    </div>
   ))}
  </nav>
 );

 return (
  <ToastProvider>
   <div className="min-h-screen bg-canvas-alt">
    {/* Desktop sidebar */}
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-hairline bg-canvas lg:flex">
     <div className="flex h-16 items-center gap-3 border-b border-hairline px-4">
      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white p-1 ring-1 ring-hairline">
       <Logo size={36} className="h-full w-full object-contain" />
      </span>
      <div className="min-w-0">
       <p className="truncate font-display text-sm font-semibold leading-tight text-ink">Career Club STEC</p>
       <p className="text-xs text-ink-muted">Club Admin Panel</p>
      </div>
     </div>
     <div className="flex-1 overflow-y-auto py-4">{navLinks()}</div>
     <div className="border-t border-hairline p-4">
      <p className="truncate text-xs font-medium text-ink">{user.name || "Administrator"}</p>
      <p className="mt-0.5 truncate text-[11px] text-ink-muted">{user.email}</p>
      <p className="mt-2 inline-flex items-center rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
       
       Approved Admin
      </p>
     </div>
    </aside>

    {/* Mobile drawer */}
    {drawerOpen ? (
     <div className="fixed inset-0 z-50 lg:hidden" role="presentation">
      <div
       className="ccs-fade-in absolute inset-0 bg-ink/70 backdrop-blur-[14px]"
       onClick={() => setDrawerOpen(false)}
       aria-hidden
      />
      <div
       className="absolute inset-y-0 left-0 flex w-72 max-w-[86vw] flex-col border-r border-hairline bg-canvas"
       role="dialog"
       aria-modal="true"
       aria-label="Club admin menu"
      >
       <div className="flex h-16 items-center justify-between gap-3 border-b border-hairline px-4">
        <div className="flex min-w-0 items-center gap-3">
         <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white p-1 ring-1 ring-hairline">
          <Logo size={32} className="h-full w-full object-contain" />
         </span>
         <span className="truncate font-display text-sm font-semibold text-ink">Club Admin Panel</span>
        </div>
        <button
         type="button"
         onClick={() => setDrawerOpen(false)}
         className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-hairline text-ink"
         aria-label="Close menu"
        >
         ✕
        </button>
       </div>
       <div className="flex-1 overflow-y-auto py-4">{navLinks(() => setDrawerOpen(false))}</div>
      </div>
     </div>
    ) : null}

    <div className="lg:pl-60">
     <header className="sticky top-0 z-20 border-b border-hairline bg-canvas/95 backdrop-blur-md">
      <div className="flex min-h-16 items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
       <div className="flex min-w-0 items-center gap-3">
        <button
         type="button"
         onClick={() => setDrawerOpen(true)}
         className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-hairline text-ink lg:hidden"
         aria-label="Open menu"
        >
         <svg aria-hidden viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M3 6h14M3 10h14M3 14h14" />
         </svg>
        </button>
        <span className="hidden sm:inline-flex">
         <DhakaClock />
        </span>
       </div>
       <div className="flex items-center shrink-0 gap-2 sm:gap-3">
        <Link href="/" className="hidden text-[13px] font-medium text-ink-secondary transition-colors hover:text-ink sm:inline-flex">
         View Website ↗
        </Link>
        <Button variant="secondary" size="sm" className="whitespace-nowrap" disabled={busy !== null} onClick={() => void handleSignOut()}>
         {busy === "signout" ? "Signing out..." : "Sign Out"}
        </Button>
        <NotificationBell />
       </div>
      </div>
      {authError ? (
       <p role="alert" className="px-4 pb-2 text-xs text-claret sm:px-6 lg:px-8">{authError}</p>
      ) : null}
     </header>

     <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
    </div>
   </div>
  </ToastProvider>
 );
}
