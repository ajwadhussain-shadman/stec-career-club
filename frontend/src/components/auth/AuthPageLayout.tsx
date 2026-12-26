import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/site/Logo";

/** Shared warm-paper frame for sign-in, forgot-password and reset pages. */
export function AuthPageLayout({ children }: { children: ReactNode }) {
 return (
  <div className="flex min-h-screen flex-col bg-[#FAF9F6] text-[#11151C]">
   <header className="border-b border-[#E5E3DC] bg-[#FAF9F6]">
    <div className="mx-auto flex w-full max-w-[1120px] items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
     <Link
      href="/"
      className="flex min-w-0 items-center gap-2.5 rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#14294B]"
      aria-label="Career Club STEC (CCS) home"
     >
      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#E5E3DC] bg-white p-1">
       <Logo size={32} className="h-full w-full object-contain" />
      </span>
      <span className="truncate font-display text-[15px] font-semibold tracking-[-0.02em] text-[#14294B]">
       Career Club STEC (CCS)
      </span>
     </Link>
     <Link
      href="/"
      className="shrink-0 text-[13px] font-medium text-[#525A66] transition-colors hover:text-[#14294B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#14294B]"
     >
      Back to Home
     </Link>
    </div>
   </header>

   <main className="flex flex-1 items-start justify-center px-4 py-10 sm:items-center sm:px-6 sm:py-14">
    {children}
   </main>

   <footer className="border-t border-[#E5E3DC] px-4 py-5 text-center text-[12px] text-[#525A66]">
    <p>
     Career Club STEC (CCS) · Sylhet Textile Engineering College (Est. 2025) · South Surma, Sylhet ·{" "}
     <Link
      href="/contact"
      className="font-medium text-[#14294B] underline decoration-[#CFCBC1] underline-offset-4 hover:decoration-[#14294B]"
     >
      Need help? Contact the club
     </Link>
    </p>
   </footer>
  </div>
 );
}

/** Calm Suspense fallback for auth cards. */
export function AuthCardLoading({ label = "Loading" }: { label?: string }) {
 return (
  <div
   aria-busy="true"
   aria-label={label}
   className="w-full max-w-[440px] rounded-md border border-[#E5E3DC] bg-white p-6 sm:p-8"
  >
   <div className="h-4 w-24 animate-pulse rounded bg-[#F1F0EC]" />
   <div className="mt-4 h-8 w-40 animate-pulse rounded bg-[#F1F0EC]" />
   <div className="mt-3 h-4 w-3/4 animate-pulse rounded bg-[#F1F0EC]" />
   <div className="mt-6 h-11 w-full animate-pulse rounded bg-[#F1F0EC]" />
   <div className="mt-4 h-11 w-full animate-pulse rounded bg-[#F1F0EC]" />
  </div>
 );
}
