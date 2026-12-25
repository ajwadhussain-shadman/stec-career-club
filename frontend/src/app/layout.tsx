import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Inter, Instrument_Sans } from "next/font/google";
import { SITE_LOGO_ALT, SITE_LOGO_SRC, SITE_URL } from "@/config/site";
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

const appName = process.env.NEXT_PUBLIC_APP_NAME ?? "Career Club STEC (CCS)";
const siteDescription =
 "Career Club STEC (CCS) at Sylhet Textile Engineering College. Explore events, programmes, career tips, student notices and ways to join the club.";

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
   </body>
  </html>
 );
}
