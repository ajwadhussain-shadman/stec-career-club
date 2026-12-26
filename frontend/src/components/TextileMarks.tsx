import Image from "next/image";
import { SITE_LOGO_ALT, SITE_LOGO_SRC } from "@/config/site";
import {
  CLUB_FOUNDING_DATE_LABEL,
  CLUB_FULL_NAME,
} from "@/lib/founding";
import { DEFAULT_LOGO_ALT } from "@/lib/branding";
import { cn } from "@/lib/cn";
import { Logo } from "./site/Logo";

export type DepartmentBadgeKey = "yarn" | "fabric" | "wet-process" | "apparel";

/**
 * Optional drop-in hook for official department logo artwork. Add PNG/SVG
 * files under `public/departments/` later and point a key at its path here;
 * layout and sizing stay unchanged everywhere DepartmentBadge is used.
 */
export const DEPARTMENT_LOGO_SRC: Partial<Record<DepartmentBadgeKey, string>> =
  {
    // yarn: "/departments/yarn.svg",
    // fabric: "/departments/fabric.svg",
    // "wet-process": "/departments/wet-process.svg",
    // apparel: "/departments/apparel.svg",
  };

export function getDepartmentBadgeKey(
  name?: string | null,
): DepartmentBadgeKey | null {
  const normalized = (name ?? "")
    .toLowerCase()
    .replace(/[^a-z]+/g, " ")
    .trim();
  if (!normalized) return null;
  if (normalized.includes("yarn") || normalized.includes("spinning")) {
    return "yarn";
  }
  if (
    normalized.includes("fabric") ||
    normalized.includes("weav") ||
    normalized.includes("knit")
  ) {
    return "fabric";
  }
  if (
    normalized.includes("wet") ||
    normalized.includes("dye") ||
    normalized.includes("finish")
  ) {
    return "wet-process";
  }
  if (
    normalized.includes("apparel") ||
    normalized.includes("garment") ||
    normalized.includes("design")
  ) {
    return "apparel";
  }
  return null;
}

function BadgeFrame() {
  return (
    <>
      <rect
        x="1.5"
        y="1.5"
        width="37"
        height="37"
        rx="5"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <rect
        x="4.65"
        y="4.65"
        width="30.7"
        height="30.7"
        rx="3"
        stroke="currentColor"
        strokeWidth="0.8"
        strokeOpacity="0.22"
        strokeDasharray="1.5 2.2"
      />
    </>
  );
}

function YarnArtwork() {
  return (
    <g strokeWidth="1.35">
      <path d="M20 6.5 V10.2 M20 29.2 V33.2" strokeWidth="1.15" />
      <path d="M16.8 33 H23.2" strokeWidth="1.15" />
      <path
        d="M14.2 28.8 L17.2 11.6 Q17.4 10.4 18.6 10.4 H21.4 Q22.6 10.4 22.8 11.6 L25.8 28.8 Z"
        fill="currentColor"
        fillOpacity="0.06"
      />
      <path d="M13.6 28.8 H26.4" />
      <path
        d="M15.6 24.6 L24 21.8 M15.1 27 L24.9 23.2 M18.7 17.8 L23.6 15.2 M19.1 14.6 L22.4 12.4"
        strokeWidth="0.95"
      />
      <path
        d="M19.7 23.8 L23.4 17.6 M18.6 26.7 L24.5 20.4 M20.3 18.5 L22.4 15.8"
        strokeWidth="0.95"
      />
      <path
        d="M25.4 19.2 C29.2 17.6 30.4 21.8 33.3 20.2"
        strokeWidth="1.15"
      />
      <path
        d="M25.8 22.2 C29 21.4 29.8 25.4 32.6 24.2"
        strokeWidth="1.15"
      />
    </g>
  );
}

function FabricArtwork() {
  return (
    <g strokeWidth="1.2">
      <rect
        x="10.2"
        y="12.2"
        width="19.6"
        height="15.6"
        rx="1.2"
        fill="currentColor"
        fillOpacity="0.04"
      />
      <path
        d="M13.2 9.4 V12.2 M16.4 9.4 V12.2 M19.6 9.4 V12.2 M22.8 9.4 V12.2 M26 9.4 V12.2 M13.2 27.8 V30.6 M16.4 27.8 V30.6 M19.6 27.8 V30.6 M22.8 27.8 V30.6 M26 27.8 V30.6"
        strokeWidth="0.95"
      />
      <path
        d="M7.4 15.2 H10.2 M7.4 18.1 H10.2 M7.4 21 H10.2 M7.4 23.9 H10.2 M7.4 26.8 H10.2 M29.8 15.2 H32.6 M29.8 18.1 H32.6 M29.8 21 H32.6 M29.8 23.9 H32.6 M29.8 26.8 H32.6"
        strokeWidth="0.95"
      />
      <path
        d="M13 25.8 L23.2 13.6 M16.5 27.8 L28.8 15.6 M10.6 21.2 L18.8 13 M20.2 27.8 L29.4 19.8 M10.6 17 L15.4 12.8 M24 27.8 L29.4 23.4"
        strokeWidth="1.05"
      />
      <path
        d="M10.2 17.8 H12.4 M27.6 22.4 H29.8 M15.8 12.2 V14 M24.2 27.8 V26"
        strokeWidth="0.9"
        strokeOpacity="0.55"
      />
    </g>
  );
}

function WetProcessArtwork() {
  return (
    <g strokeWidth="1.35">
      <path
        d="M20 5.2 C18.9 6.7 18.2 7.8 18.2 8.9 C18.2 10 19 10.8 20 10.8 C21 10.8 21.8 10 21.8 8.9 C21.8 7.8 21.1 6.7 20 5.2 Z"
        fill="currentColor"
        fillOpacity="0.08"
        strokeWidth="1.1"
      />
      <path d="M16.6 12.2 H23.4" />
      <path
        d="M18.2 12.2 V17.2 L12.4 29.8 C11.8 31.1 12.8 32.4 14.3 32.4 H25.7 C27.2 32.4 28.2 31.1 27.6 29.8 L21.8 17.2 V12.2"
        fill="currentColor"
        fillOpacity="0.03"
      />
      <path
        d="M14.2 25.2 C16.1 23.2 18.1 27.2 20 25.2 C21.9 23.2 23.9 27.2 25.8 25.2"
        strokeWidth="1.15"
      />
      <path
        d="M15.4 28.9 C17 27.4 18.6 30.1 20.2 28.7 C21.8 27.3 23.3 29.9 24.7 28.8"
        strokeWidth="1"
        strokeOpacity="0.7"
      />
      <path
        d="M24 22 H26 M25.4 25 H27.4 M26.8 28 H28.8"
        strokeWidth="0.9"
        strokeOpacity="0.72"
      />
    </g>
  );
}

function ApparelArtwork() {
  return (
    <g strokeWidth="1.3">
      <path
        d="M15.5 10.2 L10.6 12.4 L8.7 17.8 L12.2 19.4 L10.8 30.8 H29.2 L27.8 19.4 L31.3 17.8 L29.4 12.4 L24.5 10.2"
        fill="currentColor"
        fillOpacity="0.03"
      />
      <path
        d="M15.5 10.2 L17.2 13.8 L16 14.8 L20 19.2 L24 14.8 L22.8 13.8 L24.5 10.2"
        strokeWidth="1.15"
      />
      <path d="M20 19.2 V30.4" strokeWidth="1.05" />
      <path
        d="M12.8 22.6 H27.2 M11.3 27.2 H28.7"
        strokeWidth="0.95"
        strokeDasharray="1.8 2"
      />
      <path
        d="M15.6 23.8 L14.6 29.2 M24.4 23.8 L25.4 29.2"
        strokeWidth="0.85"
        strokeOpacity="0.7"
      />
      <path
        d="M14.2 31.8 H25.8 M17.9 30.9 V31.8 M20 30.9 V31.8 M22.1 30.9 V31.8"
        strokeWidth="0.75"
        strokeOpacity="0.65"
      />
    </g>
  );
}

function DepartmentArtwork({ badge }: { badge: DepartmentBadgeKey }) {
  if (badge === "yarn") return <YarnArtwork />;
  if (badge === "fabric") return <FabricArtwork />;
  if (badge === "wet-process") return <WetProcessArtwork />;
  return <ApparelArtwork />;
}

export function DepartmentBadge({
  department,
  badge,
  size = 40,
  className,
}: {
  department?: string | null;
  badge?: DepartmentBadgeKey | null;
  size?: number;
  className?: string;
}) {
  const key = badge ?? getDepartmentBadgeKey(department);
  if (!key) return null;
  const customLogoSrc = DEPARTMENT_LOGO_SRC[key];
  if (customLogoSrc) {
    return (
      <Image
        src={customLogoSrc}
        alt=""
        width={size}
        height={size}
        unoptimized
        aria-hidden="true"
        className={cn("shrink-0 object-contain", className)}
      />
    );
  }
  return (
    <svg
      viewBox="0 0 40 40"
      width={size}
      height={size}
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("shrink-0", className)}
    >
      <BadgeFrame />
      <DepartmentArtwork badge={key} />
    </svg>
  );
}

/** Minimal 20x20 interlaced warp-and-weft mark. */
export function PlainWeaveMark({
  size = 20,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 20 20"
      width={size}
      height={size}
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.15"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("shrink-0", className)}
    >
      <rect x="2.25" y="2.25" width="15.5" height="15.5" rx="2" />
      <path d="M7 2.25 V8 M7 12 V17.75 M13 2.25 V8 M13 12 V17.75" />
      <path d="M2.25 7 H5.5 M8.5 7 H17.75 M2.25 13 H5.5 M8.5 13 H17.75" />
      <path d="M2.25 10 H17.75 M10 2.25 V17.75" strokeOpacity="0.38" />
    </svg>
  );
}

/** Woven garment-hem label for the club identity. */
export function WovenClubBadge({
  clubFoundedLabel = `Club Founded ${CLUB_FOUNDING_DATE_LABEL}`,
  logoUrl = SITE_LOGO_SRC,
  logoAlt = DEFAULT_LOGO_ALT,
  className,
}: {
  clubFoundedLabel?: string;
  logoUrl?: string | null;
  logoAlt?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative inline-flex max-w-full flex-wrap items-center gap-x-2.5 gap-y-1 rounded-md border border-[#14294B]/20 bg-white px-3 py-2 text-[#14294B]",
        className,
      )}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-[3px] rounded-md border border-dashed border-[#14294B]/15"
      />
      <Logo
        src={logoUrl}
        alt={logoAlt || SITE_LOGO_ALT}
        size={20}
        className="relative h-5 w-5 shrink-0 object-contain"
      />
      <span className="relative text-[12px] font-semibold leading-none text-[#14294B]">
        {CLUB_FULL_NAME}
      </span>
      <span
        aria-hidden
        className="relative h-3.5 w-px shrink-0 bg-[#14294B]/20"
      />
      <span className="relative text-[11.5px] font-medium leading-none text-[#5B6472] tabular-nums">
        {clubFoundedLabel}
      </span>
    </div>
  );
}
