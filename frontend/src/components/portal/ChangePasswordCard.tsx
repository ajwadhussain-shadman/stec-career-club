"use client";

import { useState, type FormEvent } from "react";
import { useToast } from "@/components/admin/Toast";
import {
 getResetPasswordRedirectUrl,
 changePassword,
 requestPasswordReset,
} from "@/lib/auth-client";
import {
 changePasswordErrorMessage,
 passwordResetRequestErrorMessage,
} from "@/lib/auth-errors";
import { cn } from "@/lib/cn";
import { PasswordField } from "@/components/auth/AuthUi";

const CARD = "rounded-md border border-hairline bg-canvas p-5 sm:p-6";

const PRIMARY_BUTTON =
 "inline-flex items-center justify-center gap-2 rounded-md bg-[#14294B] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0E1D36] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14294B] disabled:cursor-not-allowed disabled:opacity-60";

const ERROR_BOX =
 "rounded-md border border-claret/25 bg-claret/5 px-3.5 py-3 text-[13px] leading-5 text-claret";

const SUCCESS_BOX =
 "rounded-md border border-emerald-700/20 bg-emerald-50 px-3.5 py-3 text-[13px] leading-6 text-emerald-900";

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

export function ChangePasswordCard({
 email,
 hasPassword,
}: {
 email: string;
 hasPassword: boolean;
}) {
 const { toast } = useToast();

 const [currentPassword, setCurrentPassword] = useState("");
 const [newPassword, setNewPassword] = useState("");
 const [confirmPassword, setConfirmPassword] = useState("");
 const [busy, setBusy] = useState(false);
 const [error, setError] = useState<string | null>(null);
 const [success, setSuccess] = useState<string | null>(null);

 const [linkBusy, setLinkBusy] = useState(false);
 const [linkError, setLinkError] = useState<string | null>(null);
 const [linkSent, setLinkSent] = useState(false);

 async function handleChangePassword(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  if (busy) return;
  setError(null);
  setSuccess(null);
  if (!currentPassword) {
   setError("Enter your current password.");
   return;
  }
  if (newPassword.length < MIN_PASSWORD_LENGTH) {
   setError("Use at least 8 characters for your new password.");
   return;
  }
  if (newPassword.length > MAX_PASSWORD_LENGTH) {
   setError("Use 128 characters or fewer for your new password.");
   return;
  }
  if (newPassword !== confirmPassword) {
   setError("The new passwords don't match. Please try again.");
   return;
  }
  if (newPassword === currentPassword) {
   setError("Choose a new password that is different from your current one.");
   return;
  }

  setBusy(true);
  try {
   const result = await changePassword({
    currentPassword,
    newPassword,
    revokeOtherSessions: true,
   });
   if (result.error) {
    setError(changePasswordErrorMessage(result.error));
    return;
   }
   setCurrentPassword("");
   setNewPassword("");
   setConfirmPassword("");
   const message = "Password changed. Other signed-in devices were signed out.";
   setSuccess(message);
   toast(message, "success");
  } catch (cause) {
   setError(changePasswordErrorMessage(cause));
  } finally {
   setBusy(false);
  }
 }

 async function handleSendSetPasswordLink() {
  if (linkBusy) return;
  setLinkError(null);
  setLinkSent(false);
  setLinkBusy(true);
  try {
   const result = await requestPasswordReset({
    email,
    redirectTo: getResetPasswordRedirectUrl(),
   });
   if (result.error) {
    setLinkError(passwordResetRequestErrorMessage(result.error));
    return;
   }
   setLinkSent(true);
   toast("Set-password link sent if the account exists.", "success");
  } catch (cause) {
   setLinkError(passwordResetRequestErrorMessage(cause));
  } finally {
   setLinkBusy(false);
  }
 }

 if (!hasPassword) {
  return (
   <section className={CARD}>
    <h2 className="font-display text-xl font-semibold tracking-[-0.015em] text-ink">
     Change Password
    </h2>
    <p className="mt-1.5 max-w-[64ch] text-[13px] leading-6 text-ink-secondary">
     Your account currently uses Google Sign-In. You can also add a password
     by requesting a reset link to your email.
    </p>
    <div className="mt-4">
     <button
      type="button"
      onClick={() => void handleSendSetPasswordLink()}
      disabled={linkBusy}
      className={PRIMARY_BUTTON}
     >
      {linkBusy ? "Sending Link..." : "Send Set-Password Link"}
     </button>
    </div>
    {linkError ? (
     <p role="alert" className={cn(ERROR_BOX, "mt-3")}>
      {linkError}
     </p>
    ) : null}
    {linkSent ? (
     <p role="status" className={cn(SUCCESS_BOX, "mt-3")}>
      If an account exists for that email, we&apos;ve sent a password reset
      link. Check your inbox and spam folder.
     </p>
    ) : null}
    <p className="mt-3 text-[12px] leading-5 text-ink-muted">
     After opening the email link and choosing a password, you can sign in with
     either Google or email and password.
    </p>
   </section>
  );
 }

 return (
  <section className={CARD}>
   <h2 className="font-display text-xl font-semibold tracking-[-0.015em] text-ink">
    Change Password
   </h2>
   <p className="mt-1.5 max-w-[64ch] text-[13px] leading-6 text-ink-secondary">
    Choose a new password for your account. Other signed-in devices will be
    signed out for safety.
   </p>

   <form onSubmit={handleChangePassword} className="mt-4 max-w-md space-y-4">
    {error ? (
     <p role="alert" className={ERROR_BOX}>
      {error}
     </p>
    ) : null}
    {success ? (
     <p role="status" className={SUCCESS_BOX}>
      {success}
     </p>
    ) : null}

    <PasswordField
     id="profile-current-password"
     name="currentPassword"
     label="Current Password"
     autoComplete="current-password"
     required
     value={currentPassword}
     onChange={(event) => setCurrentPassword(event.target.value)}
     placeholder="Enter your current password"
     disabled={busy}
    />
    <PasswordField
     id="profile-new-password"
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
     id="profile-confirm-password"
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

    <button type="submit" disabled={busy} className={PRIMARY_BUTTON}>
     {busy ? "Updating Password..." : "Change Password"}
    </button>
   </form>
  </section>
 );
}
