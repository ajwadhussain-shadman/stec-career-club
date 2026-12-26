import type { Metadata } from "next";
import Link from "next/link";
import { Footer } from "@/components/site/Footer";
import { Logo } from "@/components/site/Logo";
import { Navbar } from "@/components/site/Navbar";
import { PAGE_CONTAINER } from "@/config/site";
import { cn } from "@/lib/cn";

export const metadata: Metadata = {
 title: { absolute: "Page Not Found | Career Club STEC" },
 robots: { index: false, follow: false },
};

const QUICK_LINKS = [
 { label: "Academics", href: "/academics" },
 { label: "Leadership", href: "/leadership" },
 { label: "Top Results", href: "/results" },
 { label: "Campus Gallery", href: "/gallery" },
 { label: "Contact Club", href: "/contact" },
] as const;

function BrokenThreadArtwork() {
 return (
  <svg
   viewBox="0 0 520 210"
   role="img"
   aria-label="Woven 404 with a dashed thread breaking across the zero"
   className="h-auto w-full"
  >
   <defs>
    <pattern
     id="ccs-404-weave-fine"
     width="26"
     height="22"
     patternUnits="userSpaceOnUse"
    >
     <path
      d="M 26 0 H 0 V 22"
      fill="none"
      stroke="#E5E3DC"
      strokeWidth="1"
     />
    </pattern>
    <pattern
     id="ccs-404-weave-wide"
     width="104"
     height="88"
     patternUnits="userSpaceOnUse"
    >
     <path
      d="M 104 0 H 0 V 88"
      fill="none"
      stroke="#14294B"
      strokeOpacity="0.06"
      strokeWidth="1"
     />
    </pattern>
   </defs>

   <rect width="520" height="210" fill="url(#ccs-404-weave-fine)" />
   <rect width="520" height="210" fill="url(#ccs-404-weave-wide)" />

   <g stroke="#14294B" strokeOpacity="0.09" strokeWidth="1">
    <line x1="0" y1="36" x2="520" y2="36" />
    <line x1="0" y1="178" x2="520" y2="178" />
    <line x1="58" y1="0" x2="58" y2="210" />
    <line x1="462" y1="0" x2="462" y2="210" />
   </g>

   <text
    x="260"
    y="176"
    textAnchor="middle"
    fill="#14294B"
    fontSize="150"
    fontWeight="600"
    letterSpacing="-7"
    className="font-display tabular-nums"
   >
    404
   </text>

   <g fill="none" strokeLinecap="round">
    <path
     className="ccs-404-thread"
     d="M 28 128 H 166 C 190 128 198 110 220 110"
     stroke="#64748B"
     strokeWidth="1.6"
     strokeDasharray="5 6"
    />
    <path
     className="ccs-404-thread"
     d="M 300 110 C 322 110 330 128 354 128 H 474"
     stroke="#64748B"
     strokeWidth="1.6"
     strokeDasharray="5 6"
    />
   </g>

   <circle cx="220" cy="110" r="4" fill="#14294B" />
   <circle cx="300" cy="110" r="4" fill="#64748B" />

   <g transform="translate(480 128)" fill="none" strokeLinecap="round">
    <line x1="0" y1="-9" x2="0" y2="9" stroke="#14294B" strokeWidth="1.6" />
    <line x1="-5" y1="-9" x2="5" y2="-9" stroke="#14294B" strokeWidth="1.6" />
    <line x1="-5" y1="9" x2="5" y2="9" stroke="#14294B" strokeWidth="1.6" />
    <line x1="-3" y1="-4" x2="3" y2="-4" stroke="#64748B" strokeWidth="1.2" />
    <line x1="-3" y1="0" x2="3" y2="0" stroke="#64748B" strokeWidth="1.2" />
    <line x1="-3" y1="4" x2="3" y2="4" stroke="#64748B" strokeWidth="1.2" />
   </g>
  </svg>
 );
}

export default function NotFound() {
 return (
  <div className="flex min-h-screen flex-col overflow-x-clip bg-[#FAF9F6]">
   <Navbar />

   <main className="ccs-404-weave flex-1 bg-[#FAF9F6]">
    <div
     className={cn(
      PAGE_CONTAINER,
      "relative flex min-h-[calc(100vh-4rem)] flex-col justify-center py-3 sm:py-8 lg:py-12",
     )}
    >
     <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
      <section className="min-w-0 lg:col-span-6">
       <p className="text-[13px] tabular-nums text-[#5B6472]">
        Error 404 · Page not found
       </p>

       <h1 className="mt-3 max-w-[16ch] text-balance font-display text-[clamp(2rem,3.6vw,3.1rem)] font-semibold leading-[1.06] tracking-[-0.025em] text-[#14294B]">
        This thread went off the loom.
       </h1>

       <p className="mt-4 max-w-[44ch] text-[14.5px] leading-[1.6] text-[#4B5563] sm:text-[15px]">
        The page you&apos;re looking for may have moved, been removed, or has a
        small typo in the link.
       </p>

       <div className="mt-6 flex flex-wrap items-center gap-3">
        <Link
         href="/"
         className="group inline-flex h-10 items-center justify-center gap-2 rounded-md bg-[#14294B] px-4 text-[13.5px] font-medium text-white transition-colors hover:bg-[#0F213D] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14294B]"
        >
         Back to Home
         <span
          aria-hidden
          className="transition-transform duration-200 group-hover:translate-x-0.5"
         >
          →
         </span>
        </Link>
        <Link
         href="/events"
         className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-[#D5D1C8] bg-white px-4 text-[13.5px] font-medium text-[#14294B] transition-colors hover:bg-[#F1F0EC] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14294B]"
        >
         Explore Events
        </Link>
       </div>
      </section>

      <section className="min-w-0 lg:col-span-6">
       <div className="rounded-lg border border-[#E5E3DC] bg-white p-6 sm:p-8">
        <BrokenThreadArtwork />

        <div className="mt-6 flex items-center justify-between gap-2 border-t border-[#E5E3DC] pt-3.5 text-[12px] text-[#5B6472]">
         <span className="inline-flex shrink-0 items-center gap-1.5 font-medium whitespace-nowrap text-[#14294B]">
          <Logo
           size={16}
           className="h-4 w-4 object-contain"
          />
          Career Club STEC
         </span>
         <span className="whitespace-nowrap">
          STEC · BUTEX Affiliated
         </span>
        </div>
       </div>
      </section>
     </div>

     <div className="mt-10 border-t border-[#E5E3DC] pt-6">
      <p className="mb-3 text-[12.5px] text-[#5B6472]">
       Where were you trying to go?
      </p>
      <nav aria-label="Helpful links">
       <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {QUICK_LINKS.map((link, index) => (
         <li
          key={link.href}
          className={cn(
           index === QUICK_LINKS.length - 1 && "col-span-2 sm:col-span-1",
          )}
         >
          <Link
           href={link.href}
           className="flex h-full items-center justify-between gap-2 rounded-md border border-[#E5E3DC] bg-white px-3.5 py-2.5 text-[13px] font-medium text-[#14294B] transition-colors hover:border-[#14294B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14294B]"
          >
           <span>{link.label}</span>
           <span aria-hidden>→</span>
          </Link>
         </li>
        ))}
       </ul>
      </nav>
     </div>
    </div>
   </main>

   <Footer settings={null} />
  </div>
 );
}
