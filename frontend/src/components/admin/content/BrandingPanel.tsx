"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import { SITE_LOGO_SRC } from "@/config/site";
import { api, errorMessage, uploadWithProgress } from "@/lib/api";
import { cn } from "@/lib/cn";
import {
  DEFAULT_LOGO_ALT,
  normalizeBranding,
  publishBrandingUpdate,
  resolveBrandLogo,
} from "@/lib/branding";
import type { SiteBranding } from "@/types/cms";
import { ConfirmDialog } from "../ConfirmDialog";
import { Notice } from "../ui";
import { useToast } from "../Toast";

type LogoSlot = "navbar" | "footer";

interface BrandingDraft {
  navbarLogoAlt: string;
  navbarLogoShowWhiteTile: boolean;
  footerLogoAlt: string;
  footerLogoShowWhiteTile: boolean;
}

function draftFromBranding(branding: SiteBranding): BrandingDraft {
  return {
    navbarLogoAlt: branding.navbarLogoAlt,
    navbarLogoShowWhiteTile: branding.navbarLogoShowWhiteTile,
    footerLogoAlt: branding.footerLogoAlt,
    footerLogoShowWhiteTile: branding.footerLogoShowWhiteTile,
  };
}

const ALLOWED_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp"]);
const ALLOWED_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_LOGO_BYTES = 5 * 1024 * 1024;

function validateLogoFile(file: File): string | null {
  const dot = file.name.lastIndexOf(".");
  const ext = dot >= 0 ? file.name.slice(dot).toLowerCase() : "";
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return "Use a PNG, JPG, JPEG, or WebP logo image.";
  }
  if (!ALLOWED_MIME_TYPES.has((file.type || "").toLowerCase())) {
    return "Use a PNG, JPG, JPEG, or WebP logo image.";
  }
  if (file.size === 0) {
    return "That logo file is empty. Choose another image.";
  }
  if (file.size > MAX_LOGO_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    return `That logo is ${mb} MB. Logos must be 5 MB or smaller.`;
  }
  return null;
}

function Spinner() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 20 20"
      fill="none"
      className="h-4 w-4 animate-spin"
    >
      <circle
        cx="10"
        cy="10"
        r="7"
        stroke="currentColor"
        strokeOpacity="0.25"
        strokeWidth="2"
      />
      <path
        d="M17 10a7 7 0 0 0-7-7"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function PreviewLogo({
  slot,
  branding,
  showWhiteTile,
  alt,
}: {
  slot: LogoSlot;
  branding: SiteBranding;
  showWhiteTile: boolean;
  alt: string;
}) {
  const rawUrl =
    slot === "navbar" ? branding.navbarLogoUrl : branding.footerLogoUrl;
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  const src = resolveBrandLogo(
    rawUrl && failedUrl === rawUrl ? null : rawUrl,
    SITE_LOGO_SRC,
  );
  const altText = alt.trim() || DEFAULT_LOGO_ALT;

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center",
        showWhiteTile &&
          "rounded-md bg-white p-1 ring-1 ring-[#E5E3DC]",
      )}
    >
      <Image
        src={src}
        alt={altText}
        width={36}
        height={36}
        unoptimized
        onError={() => {
          if (rawUrl && src !== SITE_LOGO_SRC) setFailedUrl(rawUrl);
        }}
        className={
          slot === "navbar"
            ? "h-9 w-auto max-w-[140px] object-contain"
            : "max-h-10 w-auto max-w-[150px] object-contain"
        }
      />
    </span>
  );
}

function StatusLabel({ active }: { active: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2 py-0.5 text-[11.5px] font-medium",
        active
          ? "border-[#14294B]/25 bg-[#FAF9F6] text-[#14294B]"
          : "border-[#E5E3DC] bg-[#FAF9F6] text-[#5B6472]",
      )}
    >
      {active ? "Custom logo active" : "Using default logo"}
    </span>
  );
}

const PRIMARY_BUTTON =
  "inline-flex h-9 items-center justify-center gap-2 rounded-md bg-[#14294B] px-3.5 text-[13px] font-semibold text-white transition-colors hover:bg-[#0F213D] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14294B] disabled:cursor-not-allowed disabled:opacity-50";
const OUTLINE_BUTTON =
  "inline-flex h-9 items-center justify-center gap-2 rounded-md border border-[#E5E3DC] bg-white px-3.5 text-[13px] font-semibold text-[#14294B] transition-colors hover:border-[#14294B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14294B] disabled:cursor-not-allowed disabled:border-[#E5E3DC] disabled:text-[#9AA3AE]";
const INPUT_CLASS_BRANDING =
  "h-9 w-full rounded-md border border-[#E5E3DC] bg-white px-3 text-[13px] text-[#14294B] placeholder:text-[#8A9099] transition-colors focus:border-[#14294B] focus:outline-none focus:ring-2 focus:ring-[#14294B]/15 disabled:cursor-not-allowed disabled:opacity-60";

export function BrandingPanel() {
  const router = useRouter();
  const { toast } = useToast();
  const [branding, setBranding] = useState<SiteBranding | null>(null);
  const [draft, setDraft] = useState<BrandingDraft | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState<{
    slot: LogoSlot;
    action: "upload" | "save" | "reset";
  } | null>(null);
  const [confirmReset, setConfirmReset] = useState<LogoSlot | null>(null);
  const [altErrors, setAltErrors] = useState<
    Partial<Record<LogoSlot, string>>
  >({});
  const navbarInputRef = useRef<HTMLInputElement | null>(null);
  const footerInputRef = useRef<HTMLInputElement | null>(null);

  const loadBranding = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const response = await api.get<{ branding: SiteBranding }>(
        "/admin/branding",
      );
      const next = normalizeBranding(response.branding);
      setBranding(next);
      setDraft(draftFromBranding(next));
    } catch (cause) {
      setLoadError(errorMessage(cause));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const response = await api.get<{ branding: SiteBranding }>(
          "/admin/branding",
        );
        if (!active) return;
        const next = normalizeBranding(response.branding);
        setBranding(next);
        setDraft(draftFromBranding(next));
        setLoadError(null);
      } catch (cause) {
        if (active) setLoadError(errorMessage(cause));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  function updateDraft<K extends keyof BrandingDraft>(
    key: K,
    value: BrandingDraft[K],
  ) {
    setDraft((previous) => (previous ? { ...previous, [key]: value } : previous));
  }

  async function uploadLogo(slot: LogoSlot, file: File) {
    const validation = validateLogoFile(file);
    if (validation) {
      toast(validation, "error");
      return;
    }
    setBusy({ slot, action: "upload" });
    try {
      const formData = new FormData();
      formData.append("image", file);
      const response = await uploadWithProgress<{ branding: SiteBranding }>(
        `/admin/branding/logo/${slot}`,
        formData,
      );
      const next = normalizeBranding(response.branding);
      setBranding(next);
      publishBrandingUpdate(next);
      router.refresh();
      toast(
        slot === "navbar" ? "Navbar logo updated." : "Footer logo updated.",
        "success",
      );
    } catch (cause) {
      toast(errorMessage(cause), "error");
    } finally {
      setBusy(null);
    }
  }

  function handleFileChange(
    slot: LogoSlot,
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) void uploadLogo(slot, file);
  }

  async function saveSettings(slot: LogoSlot) {
    if (!draft) return;
    const altKey =
      slot === "navbar" ? "navbarLogoAlt" : "footerLogoAlt";
    const alt = draft[altKey].trim();
    if (!alt) {
      setAltErrors((previous) => ({
        ...previous,
        [slot]: "Add short alt text for this logo.",
      }));
      toast("Add short alt text for this logo.", "error");
      return;
    }
    setAltErrors((previous) => ({ ...previous, [slot]: undefined }));
    setBusy({ slot, action: "save" });
    try {
      const payload =
        slot === "navbar"
          ? {
              navbarLogoAlt: alt,
              navbarLogoShowWhiteTile: draft.navbarLogoShowWhiteTile,
            }
          : {
              footerLogoAlt: alt,
              footerLogoShowWhiteTile: draft.footerLogoShowWhiteTile,
            };
      const response = await api.patch<{ branding: SiteBranding }>(
        "/admin/branding",
        payload,
      );
      const next = normalizeBranding(response.branding);
      setBranding(next);
      setDraft((previous) =>
        previous
          ? {
              ...previous,
              ...(slot === "navbar"
                ? {
                    navbarLogoAlt: next.navbarLogoAlt,
                    navbarLogoShowWhiteTile: next.navbarLogoShowWhiteTile,
                  }
                : {
                    footerLogoAlt: next.footerLogoAlt,
                    footerLogoShowWhiteTile: next.footerLogoShowWhiteTile,
                  }),
            }
          : draftFromBranding(next),
      );
      publishBrandingUpdate(next);
      router.refresh();
      toast(
        slot === "navbar"
          ? "Navbar logo settings saved."
          : "Footer logo settings saved.",
        "success",
      );
    } catch (cause) {
      toast(errorMessage(cause), "error");
    } finally {
      setBusy(null);
    }
  }

  async function resetLogo(slot: LogoSlot) {
    setBusy({ slot, action: "reset" });
    try {
      const response = await api.del<{ branding: SiteBranding }>(
        `/admin/branding/logo/${slot}`,
      );
      const next = normalizeBranding(response.branding);
      setBranding(next);
      publishBrandingUpdate(next);
      router.refresh();
      toast(
        slot === "navbar"
          ? "Navbar logo reset to default."
          : "Footer logo reset to default.",
        "success",
      );
    } catch (cause) {
      toast(errorMessage(cause), "error");
    } finally {
      setBusy(null);
      setConfirmReset(null);
    }
  }

  if (loading) {
    return (
      <div
        className="grid grid-cols-1 gap-6 lg:grid-cols-2"
        aria-busy="true"
        aria-label="Loading logo and branding settings"
      >
        {[0, 1].map((item) => (
          <div
            key={item}
            className="rounded-md border border-[#E5E3DC] bg-white p-5"
          >
            <div className="h-5 w-36 animate-pulse rounded bg-[#F1F0EC]" />
            <div className="mt-4 h-24 animate-pulse rounded-md bg-[#FAF9F6]" />
            <div className="mt-4 h-9 w-40 animate-pulse rounded-md bg-[#F1F0EC]" />
            <div className="mt-4 h-16 animate-pulse rounded-md bg-[#FAF9F6]" />
          </div>
        ))}
      </div>
    );
  }

  if (loadError || !branding || !draft) {
    return (
      <div className="rounded-md border border-[#E5E3DC] bg-white p-5">
        <Notice tone="error">
          {loadError ?? "We couldn't load the logo and branding settings."}
        </Notice>
        <button
          type="button"
          onClick={() => void loadBranding()}
          className={cn(OUTLINE_BUTTON, "mt-4")}
        >
          Try Again
        </button>
      </div>
    );
  }

  const isBusy = busy !== null;
  const noCustomLogos = !branding.navbarLogoUrl && !branding.footerLogoUrl;

  return (
    <>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Navbar Logo card */}
        <section className="min-w-0 rounded-md border border-[#E5E3DC] bg-white p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-[16px] font-semibold tracking-[-0.015em] text-[#14294B]">
              Navbar Logo
            </h3>
            <StatusLabel active={Boolean(branding.navbarLogoUrl)} />
          </div>

          <div className="mt-4 rounded-md border border-[#E5E3DC] bg-white p-3">
            <p className="mb-2 text-[11px] font-medium text-[#5B6472]">
              Live Navbar preview
            </p>
            <div className="flex h-14 min-w-0 items-center gap-2.5 rounded-md border border-[#E5E3DC] bg-[#FFFFFF] px-3">
              <span
                aria-hidden
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#E5E3DC] bg-[#FAF9F6] text-[#14294B]"
              >
                <svg
                  viewBox="0 0 20 20"
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  <path d="M3 6h14M3 10h14M3 14h14" />
                </svg>
              </span>
              <span className="flex min-w-0 items-center gap-2">
                <PreviewLogo
                  slot="navbar"
                  branding={branding}
                  showWhiteTile={draft.navbarLogoShowWhiteTile}
                  alt={draft.navbarLogoAlt}
                />
                <span className="truncate font-display text-[14px] font-semibold tracking-[-0.02em] text-[#11151C]">
                  Career Club STEC
                </span>
              </span>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <input
              ref={navbarInputRef}
              type="file"
              accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
              className="sr-only"
              onChange={(event) => handleFileChange("navbar", event)}
            />
            <button
              type="button"
              disabled={isBusy}
              onClick={() => navbarInputRef.current?.click()}
              className={PRIMARY_BUTTON}
            >
              {busy?.slot === "navbar" && busy.action === "upload" ? (
                <>
                  <Spinner /> Uploading...
                </>
              ) : (
                "Upload Navbar Logo"
              )}
            </button>
            <button
              type="button"
              disabled={isBusy || !branding.navbarLogoUrl}
              onClick={() => setConfirmReset("navbar")}
              className={OUTLINE_BUTTON}
            >
              Reset to Default
            </button>
          </div>

          <div className="mt-4">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-medium text-[#14294B]">
                Alt text
              </span>
              <input
                type="text"
                value={draft.navbarLogoAlt}
                maxLength={300}
                onChange={(event) =>
                  updateDraft("navbarLogoAlt", event.target.value)
                }
                className={INPUT_CLASS_BRANDING}
                aria-invalid={Boolean(altErrors.navbar)}
              />
              {altErrors.navbar ? (
                <p role="alert" className="mt-1.5 text-[12px] text-[#7E3B48]">
                  {altErrors.navbar}
                </p>
              ) : null}
            </label>
          </div>

          <label className="mt-4 flex cursor-pointer items-start gap-2.5 text-[13px] leading-5 text-[#14294B]">
            <input
              type="checkbox"
              checked={draft.navbarLogoShowWhiteTile}
              onChange={(event) =>
                updateDraft("navbarLogoShowWhiteTile", event.target.checked)
              }
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#CFCBC1] accent-[#14294B]"
            />
            <span className="font-medium">Add white background tile</span>
          </label>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void saveSettings("navbar")}
              className={OUTLINE_BUTTON}
            >
              {busy?.slot === "navbar" && busy.action === "save" ? (
                <>
                  <Spinner /> Saving...
                </>
              ) : (
                "Save Settings"
              )}
            </button>
          </div>

          <p className="mt-4 text-[12px] leading-[1.55] text-[#5B6472]">
            Transparent PNG or WebP works best on the white header bar (max 5
            MB).
          </p>
        </section>

        {/* Footer Logo card */}
        <section className="min-w-0 rounded-md border border-[#E5E3DC] bg-white p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-[16px] font-semibold tracking-[-0.015em] text-[#14294B]">
              Footer Logo
            </h3>
            <StatusLabel active={Boolean(branding.footerLogoUrl)} />
          </div>

          <div className="mt-4 rounded-md border border-[#E5E3DC] bg-[#0F213D] p-3">
            <p className="mb-2 text-[11px] font-medium text-slate-300">
              Live Footer preview
            </p>
            <div className="flex min-h-14 min-w-0 items-center gap-3 rounded-md border border-white/10 bg-[#0F213D] px-3 py-2">
              <PreviewLogo
                slot="footer"
                branding={branding}
                showWhiteTile={draft.footerLogoShowWhiteTile}
                alt={draft.footerLogoAlt}
              />
              <div className="min-w-0">
                <p className="truncate font-display text-[14px] font-semibold leading-tight text-white">
                  Career Club STEC
                </p>
                <p className="mt-0.5 truncate text-[11.5px] leading-[1.4] text-slate-300">
                  Sylhet Textile Engineering College
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <input
              ref={footerInputRef}
              type="file"
              accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
              className="sr-only"
              onChange={(event) => handleFileChange("footer", event)}
            />
            <button
              type="button"
              disabled={isBusy}
              onClick={() => footerInputRef.current?.click()}
              className={PRIMARY_BUTTON}
            >
              {busy?.slot === "footer" && busy.action === "upload" ? (
                <>
                  <Spinner /> Uploading...
                </>
              ) : (
                "Upload Footer Logo"
              )}
            </button>
            <button
              type="button"
              disabled={isBusy || !branding.footerLogoUrl}
              onClick={() => setConfirmReset("footer")}
              className={OUTLINE_BUTTON}
            >
              Reset to Default
            </button>
          </div>

          <div className="mt-4">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-medium text-[#14294B]">
                Alt text
              </span>
              <input
                type="text"
                value={draft.footerLogoAlt}
                maxLength={300}
                onChange={(event) =>
                  updateDraft("footerLogoAlt", event.target.value)
                }
                className={INPUT_CLASS_BRANDING}
                aria-invalid={Boolean(altErrors.footer)}
              />
              {altErrors.footer ? (
                <p role="alert" className="mt-1.5 text-[12px] text-[#7E3B48]">
                  {altErrors.footer}
                </p>
              ) : null}
            </label>
          </div>

          <label className="mt-4 flex cursor-pointer items-start gap-2.5 text-[13px] leading-5 text-[#14294B]">
            <input
              type="checkbox"
              checked={draft.footerLogoShowWhiteTile}
              onChange={(event) =>
                updateDraft("footerLogoShowWhiteTile", event.target.checked)
              }
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#CFCBC1] accent-[#14294B]"
            />
            <span className="font-medium">Show logo inside white tile</span>
          </label>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void saveSettings("footer")}
              className={OUTLINE_BUTTON}
            >
              {busy?.slot === "footer" && busy.action === "save" ? (
                <>
                  <Spinner /> Saving...
                </>
              ) : (
                "Save Settings"
              )}
            </button>
          </div>

          <p className="mt-4 text-[12px] leading-[1.55] text-[#5B6472]">
            Use a light/transparent PNG with the white tile turned off, or keep
            the white tile on for JPEG crests.
          </p>
        </section>
      </div>

      {noCustomLogos ? (
        <p className="mt-4 text-[12px] leading-[1.55] text-[#5B6472]">
          Both slots are currently showing the default club crest. Upload a
          new image above to replace either one independently.
        </p>
      ) : null}

      <ConfirmDialog
        open={confirmReset !== null}
        title={
          confirmReset === "navbar"
            ? "Reset Navbar logo to default?"
            : "Reset Footer logo to default?"
        }
        message="The custom logo will be removed from the website and deleted from Cloudinary. The default club crest will be shown instead."
        confirmLabel="Reset to Default"
        confirmVariant="danger"
        busy={busy?.action === "reset"}
        onCancel={() => {
          if (busy?.action !== "reset") setConfirmReset(null);
        }}
        onConfirm={() => {
          if (confirmReset) void resetLogo(confirmReset);
        }}
      />
    </>
  );
}
