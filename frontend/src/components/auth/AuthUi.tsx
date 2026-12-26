"use client";

import { useState, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export const AUTH_CARD =
 "w-full max-w-[440px] rounded-md border border-[#E5E3DC] bg-white p-6 sm:p-8";

export const AUTH_LABEL =
 "mb-1.5 block text-[13px] font-medium text-[#3F4854]";

export const AUTH_INPUT =
 "w-full rounded-md border border-[#E5E3DC] bg-white px-3.5 py-2.5 text-sm text-[#11151C] placeholder:text-[#8A9099] transition-colors focus:border-[#14294B] focus:outline-none focus:ring-2 focus:ring-[#14294B]/15 disabled:cursor-not-allowed disabled:bg-[#F1F0EC] disabled:opacity-70";

export const AUTH_PRIMARY_BUTTON =
 "inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#14294B] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0E1D36] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14294B] disabled:cursor-not-allowed disabled:opacity-60";

export const AUTH_SECONDARY_BUTTON =
 "inline-flex w-full items-center justify-center gap-2 rounded-md border border-[#CFCBC1] bg-white px-4 py-2.5 text-sm font-semibold text-[#14294B] transition-colors hover:border-[#14294B] hover:bg-[#FAF9F6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14294B] disabled:cursor-not-allowed disabled:opacity-60";

export const AUTH_QUIET_LINK =
 "text-[13px] font-medium text-[#525A66] transition-colors hover:text-[#14294B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#14294B]";

export const AUTH_TEXT_LINK =
 "font-medium text-[#14294B] underline decoration-[#CFCBC1] underline-offset-4 transition-colors hover:decoration-[#14294B]";

export const AUTH_ERROR_BOX =
 "rounded-md border border-[#7E3B48]/25 bg-[#7E3B48]/5 px-3.5 py-3 text-[13px] leading-5 text-[#7E3B48]";

export const AUTH_SUCCESS_BOX =
 "rounded-md border border-emerald-700/20 bg-emerald-50 px-3.5 py-3 text-[13px] leading-6 text-emerald-900";

export function GoogleIcon() {
 return (
  <svg aria-hidden viewBox="0 0 18 18" className="h-4 w-4 shrink-0">
   <path
    fill="#4285F4"
    d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.91c1.7-1.57 2.69-3.88 2.69-6.62Z"
   />
   <path
    fill="#34A853"
    d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.91-2.26c-.81.54-1.84.86-3.05.86-2.35 0-4.33-1.58-5.04-3.71H.96v2.33A9 9 0 0 0 9 18Z"
   />
   <path
    fill="#FBBC05"
    d="M3.96 10.71A5.4 5.4 0 0 1 3.68 9c0-.59.1-1.17.28-1.71V4.96H.96A9 9 0 0 0 0 9c0 1.45.35 2.82.96 4.04l3-2.33Z"
   />
   <path
    fill="#EA4335"
    d="M9 3.58c1.32 0 2.51.45 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.96l3 2.33C4.67 5.16 6.65 3.58 9 3.58Z"
   />
  </svg>
 );
}

export function EyeIcon({ hidden }: { hidden: boolean }) {
 return (
  <svg
   aria-hidden
   viewBox="0 0 20 20"
   className="h-4 w-4"
   fill="none"
   stroke="currentColor"
   strokeWidth="1.5"
   strokeLinecap="round"
   strokeLinejoin="round"
  >
   {hidden ? (
    <>
     <path d="M3 3l14 14" />
     <path d="M8.5 5.2A8.7 8.7 0 0 1 10 5c4.2 0 7.1 3.2 8 5-.4.8-1.2 1.9-2.3 2.9M11.4 14.8A8.8 8.8 0 0 1 10 15c-4.2 0-7.1-3.2-8-5 .4-.8 1.2-1.9 2.3-2.9" />
     <path d="M8.6 8.6a2 2 0 0 0 2.8 2.8" />
    </>
   ) : (
    <>
     <path d="M2 10c.9-1.8 3.8-5 8-5s7.1 3.2 8 5c-.9 1.8-3.8 5-8 5s-7.1-3.2-8-5Z" />
     <circle cx="10" cy="10" r="2" />
    </>
   )}
  </svg>
 );
}

interface PasswordFieldProps
 extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
 label: string;
 labelAction?: ReactNode;
 hint?: string;
}

/** Password input with an accessible show/hide eye toggle. */
export function PasswordField({
 id,
 label,
 labelAction,
 hint,
 className,
 disabled,
 ...props
}: PasswordFieldProps) {
 const [visible, setVisible] = useState(false);
 const describedBy = hint && id ? `${id}-hint` : undefined;

 return (
  <div>
   <div className="mb-1.5 flex items-center justify-between gap-3">
    <label htmlFor={id} className="block text-[13px] font-medium text-[#3F4854]">
     {label}
    </label>
    {labelAction}
   </div>
   <div className="relative">
    <input
     {...props}
     id={id}
     type={visible ? "text" : "password"}
     disabled={disabled}
     aria-describedby={describedBy}
     className={cn(AUTH_INPUT, "pr-11", className)}
    />
    <button
     type="button"
     onClick={() => setVisible((current) => !current)}
     disabled={disabled}
     aria-label={visible ? "Hide password" : "Show password"}
     aria-pressed={visible}
     className="absolute right-1.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-[#525A66] transition-colors hover:bg-[#F1F0EC] hover:text-[#14294B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#14294B] disabled:cursor-not-allowed disabled:opacity-50"
    >
     <EyeIcon hidden={visible} />
    </button>
   </div>
   {hint ? (
    <p id={describedBy} className="mt-1.5 text-[12px] leading-5 text-[#525A66]">
     {hint}
    </p>
   ) : null}
  </div>
 );
}
