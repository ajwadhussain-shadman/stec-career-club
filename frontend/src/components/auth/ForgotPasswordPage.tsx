"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import {
 getResetPasswordRedirectUrl,
 requestPasswordReset,
} from "@/lib/auth-client";
import { passwordResetRequestErrorMessage } from "@/lib/auth-errors";
import { AuthPageLayout } from "./AuthPageLayout";
import {
 AUTH_CARD,
 AUTH_ERROR_BOX,
 AUTH_INPUT,
 AUTH_LABEL,
 AUTH_PRIMARY_BUTTON,
 AUTH_QUIET_LINK,
 AUTH_SUCCESS_BOX,
 AUTH_TEXT_LINK,
} from "./AuthUi";

export function ForgotPasswordPage() {
 const [email, setEmail] = useState("");
 const [busy, setBusy] = useState(false);
 const [sent, setSent] = useState(false);
 const [error, setError] = useState<string | null>(null);

 async function handleSubmit(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  if (busy) return;
  setError(null);
  const cleanEmail = email.trim();
  if (!cleanEmail) {
   setError("Enter the email address linked to your account.");
   return;
  }
  setBusy(true);
  try {
   const result = await requestPasswordReset({
    email: cleanEmail,
    redirectTo: getResetPasswordRedirectUrl(),
   });
   if (result.error) {
    setError(passwordResetRequestErrorMessage(result.error));
    return;
   }
   setSent(true);
  } catch (cause) {
   setError(passwordResetRequestErrorMessage(cause));
  } finally {
   setBusy(false);
  }
 }

 return (
  <AuthPageLayout>
   <div className={AUTH_CARD}>
    {sent ? (
     <>
      <h1 className="font-display text-[28px] font-semibold leading-[1.1] tracking-[-0.025em] text-[#14294B] sm:text-[32px]">
       Check Your Email
      </h1>
      <div className={`${AUTH_SUCCESS_BOX} mt-4`} role="status">
       If an account exists for that email, we&apos;ve sent a password reset
       link. Check your inbox and spam folder.
      </div>
      <p className="mt-4 text-sm leading-6 text-[#525A66]">
       The link expires in 1 hour. If it doesn&apos;t arrive, check your spam or
       promotions folder, or request a new link below.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
       <Link href="/login" className={AUTH_QUIET_LINK}>
        ← Back to Sign In
       </Link>
       <button
        type="button"
        onClick={() => {
         setSent(false);
         setError(null);
        }}
        className="text-[13px] font-medium text-[#14294B] underline decoration-[#CFCBC1] underline-offset-4 transition-colors hover:decoration-[#14294B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#14294B]"
       >
        Use a different email
       </button>
      </div>
     </>
    ) : (
     <>
      <h1 className="font-display text-[28px] font-semibold leading-[1.1] tracking-[-0.025em] text-[#14294B] sm:text-[32px]">
       Forgot Password
      </h1>
      <p className="mt-2 text-sm leading-6 text-[#525A66]">
       Enter your email address and we&apos;ll send you a link to choose a new
       password.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
       {error ? (
        <p role="alert" className={AUTH_ERROR_BOX}>
         {error}
        </p>
       ) : null}

       <label className="block">
        <span className={AUTH_LABEL}>Email</span>
        <input
         type="email"
         name="email"
         autoComplete="email"
         required
         value={email}
         onChange={(event) => setEmail(event.target.value)}
         placeholder="you@example.com"
         disabled={busy}
         className={AUTH_INPUT}
        />
       </label>

       <button
        type="submit"
        disabled={busy}
        className={AUTH_PRIMARY_BUTTON}
       >
        {busy ? "Sending..." : "Send Reset Link"}
       </button>
      </form>

      <p className="mt-5 text-[12.5px] leading-5 text-[#525A66]">
       Signed up with Google? Requesting a reset link here lets you add a
       password to your account.
      </p>

      <div className="mt-5 border-t border-[#E5E3DC] pt-4">
       <Link href="/login" className={AUTH_QUIET_LINK}>
        ← Back to Sign In
       </Link>
       <span className="mx-2 text-[#CFCBC1]">·</span>
       <Link href="/join" className={AUTH_TEXT_LINK}>
        New here? Create an account
       </Link>
      </div>
     </>
    )}
   </div>
  </AuthPageLayout>
 );
}
