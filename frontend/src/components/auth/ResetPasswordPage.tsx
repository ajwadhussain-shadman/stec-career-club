"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { resetPassword } from "@/lib/auth-client";
import {
 isInvalidResetTokenError,
 resetPasswordErrorMessage,
} from "@/lib/auth-errors";
import { AuthPageLayout } from "./AuthPageLayout";
import {
 AUTH_CARD,
 AUTH_ERROR_BOX,
 AUTH_PRIMARY_BUTTON,
 AUTH_QUIET_LINK,
 AUTH_SUCCESS_BOX,
 PasswordField,
} from "./AuthUi";

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

export function ResetPasswordPage() {
 const searchParams = useSearchParams();
 const token = searchParams.get("token")?.trim() ?? "";
 const queryError = searchParams.get("error");

 const [newPassword, setNewPassword] = useState("");
 const [confirmPassword, setConfirmPassword] = useState("");
 const [busy, setBusy] = useState(false);
 const [error, setError] = useState<string | null>(null);
 const [expiredLink, setExpiredLink] = useState(false);
 const [done, setDone] = useState(false);

 const linkInvalid = expiredLink || !token || Boolean(queryError);

 async function handleSubmit(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  if (busy) return;
  setError(null);
  if (newPassword.length < MIN_PASSWORD_LENGTH) {
   setError("Use at least 8 characters for your new password.");
   return;
  }
  if (newPassword.length > MAX_PASSWORD_LENGTH) {
   setError("Use 128 characters or fewer for your new password.");
   return;
  }
  if (newPassword !== confirmPassword) {
   setError("The passwords don't match. Please try again.");
   return;
  }

  setBusy(true);
  try {
   const result = await resetPassword({ newPassword, token });
   if (result.error) {
    if (isInvalidResetTokenError(result.error)) {
     setExpiredLink(true);
    } else {
     setError(resetPasswordErrorMessage(result.error));
    }
    return;
   }
   setDone(true);
  } catch (cause) {
   setError(resetPasswordErrorMessage(cause));
  } finally {
   setBusy(false);
  }
 }

 return (
  <AuthPageLayout>
   <div className={AUTH_CARD}>
    {done ? (
     <>
      <h1 className="font-display text-[28px] font-semibold leading-[1.1] tracking-[-0.025em] text-[#14294B] sm:text-[32px]">
       Password Updated
      </h1>
      <div className={`${AUTH_SUCCESS_BOX} mt-4`} role="status">
       Your password has been changed. For safety, any existing sessions were
       signed out.
      </div>
      <p className="mt-4 text-sm leading-6 text-[#525A66]">
       You can now sign in to your Career Club STEC account with your new
       password.
      </p>
      <Link href="/login" className={`${AUTH_PRIMARY_BUTTON} mt-6`}>
       Sign In with New Password →
      </Link>
     </>
    ) : linkInvalid ? (
     <>
      <h1 className="font-display text-[28px] font-semibold leading-[1.1] tracking-[-0.025em] text-[#14294B] sm:text-[32px]">
       Reset Link Expired
      </h1>
      <p className="mt-3 text-sm leading-6 text-[#525A66]">
       This password reset link is invalid or has expired. Reset links can only
       be used once and expire after 1 hour.
      </p>
      <Link
       href="/forgot-password"
       className={`${AUTH_PRIMARY_BUTTON} mt-6`}
      >
       Request a New Reset Link
      </Link>
      <div className="mt-5 border-t border-[#E5E3DC] pt-4">
       <Link href="/login" className={AUTH_QUIET_LINK}>
        ← Back to Sign In
       </Link>
      </div>
     </>
    ) : (
     <>
      <h1 className="font-display text-[28px] font-semibold leading-[1.1] tracking-[-0.025em] text-[#14294B] sm:text-[32px]">
       Reset Password
      </h1>
      <p className="mt-2 text-sm leading-6 text-[#525A66]">
       Choose a new password for your Career Club STEC account.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
       {error ? (
        <p role="alert" className={AUTH_ERROR_BOX}>
         {error}
        </p>
       ) : null}

       <PasswordField
        id="reset-new-password"
        name="newPassword"
        label="New Password"
        autoComplete="new-password"
        required
        minLength={MIN_PASSWORD_LENGTH}
        maxLength={MAX_PASSWORD_LENGTH}
        value={newPassword}
        onChange={(event) => setNewPassword(event.target.value)}
        placeholder="Choose a new password"
        hint="Use 8 to 128 characters."
        disabled={busy}
       />

       <PasswordField
        id="reset-confirm-password"
        name="confirmPassword"
        label="Confirm New Password"
        autoComplete="new-password"
        required
        minLength={MIN_PASSWORD_LENGTH}
        maxLength={MAX_PASSWORD_LENGTH}
        value={confirmPassword}
        onChange={(event) => setConfirmPassword(event.target.value)}
        placeholder="Type your new password again"
        disabled={busy}
       />

       <button
        type="submit"
        disabled={busy}
        className={AUTH_PRIMARY_BUTTON}
       >
        {busy ? "Saving..." : "Save New Password"}
       </button>
      </form>

      <div className="mt-5 border-t border-[#E5E3DC] pt-4">
       <Link href="/login" className={AUTH_QUIET_LINK}>
        ← Back to Sign In
       </Link>
      </div>
     </>
    )}
   </div>
  </AuthPageLayout>
 );
}
