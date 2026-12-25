"use client";

import type {
 ButtonHTMLAttributes,
 InputHTMLAttributes,
 ReactNode,
 SelectHTMLAttributes,
 TextareaHTMLAttributes,
} from "react";
import { useId } from "react";
import { cn } from "@/lib/cn";

export const MICRO_LABEL =
 "text-[13px] font-medium text-ink-secondary";

export const INPUT_CLASS =
 "w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink placeholder:text-ink-muted/70 transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15 disabled:cursor-not-allowed disabled:opacity-60";

export function TextField({
 label,
 hint,
 error,
 className,
 id,
 ...props
}: {
 label: string;
 hint?: string;
 error?: string;
} & InputHTMLAttributes<HTMLInputElement>) {
 const autoId = useId();
 const inputId = id ?? autoId;

 return (
  <div className={cn("space-y-1.5", className)}>
   <label htmlFor={inputId} className={MICRO_LABEL}>
    {label}
   </label>
   <input id={inputId} {...props} className={INPUT_CLASS} />
   {hint && !error ? (
    <p className="text-xs leading-5 text-ink-muted">{hint}</p>
   ) : null}
   {error ? (
    <p role="alert" className="text-xs leading-5 text-claret">
     {error}
    </p>
   ) : null}
  </div>
 );
}

export function TextAreaField({
 label,
 hint,
 error,
 className,
 id,
 rows = 4,
 ...props
}: {
 label: string;
 hint?: string;
 error?: string;
} & TextareaHTMLAttributes<HTMLTextAreaElement>) {
 const autoId = useId();
 const inputId = id ?? autoId;

 return (
  <div className={cn("space-y-1.5", className)}>
   <label htmlFor={inputId} className={MICRO_LABEL}>
    {label}
   </label>
   <textarea
    id={inputId}
    rows={rows}
    {...props}
    className={cn(INPUT_CLASS, "resize-y leading-6")}
   />
   {hint && !error ? (
    <p className="text-xs leading-5 text-ink-muted">{hint}</p>
   ) : null}
   {error ? (
    <p role="alert" className="text-xs leading-5 text-claret">
     {error}
    </p>
   ) : null}
  </div>
 );
}

export function SelectField({
 label,
 hint,
 error,
 className,
 id,
 children,
 ...props
}: {
 label: string;
 hint?: string;
 error?: string;
 children: ReactNode;
} & SelectHTMLAttributes<HTMLSelectElement>) {
 const autoId = useId();
 const inputId = id ?? autoId;

 return (
  <div className={cn("space-y-1.5", className)}>
   <label htmlFor={inputId} className={MICRO_LABEL}>
    {label}
   </label>
   <select id={inputId} {...props} className={cn(INPUT_CLASS, "appearance-auto")}>
    {children}
   </select>
   {hint && !error ? (
    <p className="text-xs leading-5 text-ink-muted">{hint}</p>
   ) : null}
   {error ? (
    <p role="alert" className="text-xs leading-5 text-claret">
     {error}
    </p>
   ) : null}
  </div>
 );
}

export function CheckboxField({
 label,
 hint,
 className,
 ...props
}: {
 label: string;
 hint?: string;
} & InputHTMLAttributes<HTMLInputElement>) {
 return (
  <label className={cn("flex cursor-pointer items-start gap-2.5 text-sm text-ink", className)}>
   <input
    type="checkbox"
    {...props}
    className="mt-0.5 h-4 w-4 shrink-0 rounded border-line-strong accent-ink"
   />
   <span>
    <span className="block">{label}</span>
    {hint ? (
     <span className="mt-0.5 block text-xs leading-5 text-ink-muted">{hint}</span>
    ) : null}
   </span>
  </label>
 );
}

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

export function Button({
 variant = "secondary",
 size = "md",
 className,
 type = "button",
 ...props
}: {
 variant?: ButtonVariant;
 size?: "sm" | "md";
} & ButtonHTMLAttributes<HTMLButtonElement>) {
 const variants: Record<ButtonVariant, string> = {
  primary:
   "border border-navy bg-navy text-canvas hover:border-navy-hover hover:bg-navy-hover",
  secondary:
   "border border-line-strong bg-canvas text-ink hover:border-navy hover:text-navy",
  ghost:
   "border border-transparent bg-transparent text-ink-secondary hover:text-ink",
  danger:
   "border border-claret/35 bg-canvas text-claret hover:border-claret",
 };

 return (
  <button
   type={type}
   {...props}
   className={cn(
    "inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50",
    size === "sm" ? "px-3 py-1.5 text-xs" : "px-4 py-2 text-[13px]",
    variants[variant],
    className,
   )}
  />
 );
}

export function Notice({
 tone = "info",
 children,
}: {
 tone?: "success" | "error" | "info";
 children: ReactNode;
}) {
 const tones = {
  success: "bg-emerald-50 text-emerald-900",
  error: "bg-red-50 text-red-800",
  info: "bg-surface text-ink-secondary",
 } as const;

 return (
  <p
   role={tone === "error" ? "alert" : "status"}
   className={cn("rounded-lg px-3.5 py-2.5 text-[13px] leading-6", tones[tone])}
  >
   {children}
  </p>
 );
}

export function SectionCard({
 title,
 description,
 actions,
 children,
}: {
 title: string;
 description?: string;
 actions?: ReactNode;
 children: ReactNode;
}) {
 return (
  <section className="border border-hairline bg-canvas">
   <header className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline px-5 py-4 sm:px-6">
    <div>
     <h2 className="font-display text-lg font-semibold tracking-[-0.01em] text-ink">
      {title}
     </h2>
     {description ? (
      <p className="mt-1 max-w-[70ch] text-xs leading-5 text-ink-muted">
       {description}
      </p>
     ) : null}
    </div>
    {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
   </header>
   <div className="space-y-5 p-5 sm:p-6">{children}</div>
  </section>
 );
}
