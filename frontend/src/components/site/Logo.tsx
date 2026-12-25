import Image from "next/image";
import { SITE_LOGO_ALT, SITE_LOGO_IMAGE } from "@/config/site";

/** Static club crest. The only hardcoded public image; source lives in config/site.ts. */
export function Logo({
 size = 44,
 className = "",
}: {
 size?: number;
 className?: string;
}) {
 return (
  <Image
   src={SITE_LOGO_IMAGE}
   alt={SITE_LOGO_ALT}
   width={size}
   height={size}
   priority
   className={className}
  />
 );
}
