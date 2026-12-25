import Link from "next/link";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

export function isExternalHref(href: string): boolean {
 return /^https?:\/\//i.test(href);
}

/**
 * Renders external http(s) links as <a target="_blank" rel="noopener noreferrer">
 * and internal routes/anchors with next/link. Relative and hash hrefs never
 * leave the site; CMS URLs are validated server-side as http(s), /path or #anchor.
 */
export function SmartLink({
 href,
 children,
 className,
 ...rest
}: {
 href: string;
 children: ReactNode;
 className?: string;
} & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "className">) {
 if (isExternalHref(href)) {
  return (
   <a
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    className={cn(className)}
    {...rest}
   >
    {children}
   </a>
  );
 }

 return (
  <Link href={href} className={cn(className)} {...rest}>
   {children}
  </Link>
 );
}
