import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Inter, Instrument_Sans } from "next/font/google";
import { SITE_LOGO_ALT, SITE_LOGO_SRC, SITE_URL } from "@/config/site";
import {
  CLUB_FOUNDING_DATE,
  CLUB_FULL_NAME,
  COLLEGE_ESTABLISHED_YEAR,
  COLLEGE_NAME,
  CAMPUS_LOCATION,
} from "@/lib/founding";
import "./globals.css";
import { Providers } from "./providers";

const inter = Inter({
 subsets: ["latin"],
 variable: "--font-inter",
 display: "swap",
});

const instrumentSans = Instrument_Sans({
 subsets: ["latin"],
 variable: "--font-instrument",
 display: "swap",
});

const appName = process.env.NEXT_PUBLIC_APP_NAME ?? CLUB_FULL_NAME;
const siteDescription =
 "Career Club STEC (CCS) is a student-led career club founded on 5 March 2026 at Sylhet Textile Engineering College (Est. 2025, BUTEX-affiliated), South Surma, Sylhet. Explore events, workshops, career tips, notices and ways to join the club.";

const structuredData = {
 "@context": "https://schema.org",
 "@graph": [
  {
   "@type": "Organization",
   "@id": `${SITE_URL}/#career-club-stec`,
   name: CLUB_FULL_NAME,
   alternateName: "CCS",
   foundingDate: CLUB_FOUNDING_DATE,
   url: SITE_URL,
   logo: new URL(SITE_LOGO_SRC, SITE_URL).toString(),
   description:
    "Student-led career club at Sylhet Textile Engineering College, South Surma, Sylhet.",
   address: {
    "@type": "PostalAddress",
    streetAddress: CAMPUS_LOCATION,
    addressLocality: "South Surma",
    addressRegion: "Sylhet",
    addressCountry: "BD",
   },
   location: {
    "@type": "Place",
    name: COLLEGE_NAME,
   },
  },
  {
   "@type": "CollegeOrUniversity",
   "@id": `${SITE_URL}/#sylhet-textile-engineering-college`,
   name: COLLEGE_NAME,
   alternateName: "STEC",
   foundingDate: COLLEGE_ESTABLISHED_YEAR,
   address: {
    "@type": "PostalAddress",
    streetAddress: CAMPUS_LOCATION,
    addressLocality: "South Surma",
    addressRegion: "Sylhet",
    addressCountry: "BD",
   },
  },
 ],
};

export const metadata: Metadata = {
 metadataBase: new URL(SITE_URL),
 applicationName: appName,
 title: {
  default: appName,
  template: `%s | ${appName}`,
 },
 description: siteDescription,
 icons: {
  icon: [{ url: SITE_LOGO_SRC, type: "image/jpeg" }],
  shortcut: SITE_LOGO_SRC,
  apple: SITE_LOGO_SRC,
 },
 openGraph: {
  title: appName,
  description: siteDescription,
  images: [{ url: SITE_LOGO_SRC, width: 1329, height: 1314, alt: SITE_LOGO_ALT }],
 },
};

export default function RootLayout({
 children,
}: Readonly<{ children: ReactNode }>) {
 return (
  <html
   lang="en"
   className={`${inter.variable} ${instrumentSans.variable} h-full`}
  >
   <body className="flex min-h-full flex-col bg-canvas-alt font-sans text-ink antialiased">
    <Providers>{children}</Providers>
    <script
     type="application/ld+json"
     dangerouslySetInnerHTML={{
      __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
     }}
    />
   </body>
  </html>
 );
}
