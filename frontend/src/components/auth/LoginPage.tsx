"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { api } from "@/lib/api";
import {
 authClient,
 getAuthOrigin,
 signIn,
} from "@/lib/auth-client";
import { signInErrorMessage } from "@/lib/auth-errors";
import { postAuthDestination, sanitizeNextPath } from "@/lib/auth-routing";
import type { MeResponse } from "@/types/api";
import { AuthPageLayout } from "./AuthPageLayout";
import {
 AUTH_CARD,
 AUTH_ERROR_BOX,
 AUTH_INPUT,
 AUTH_LABEL,
 AUTH_PRIMARY_BUTTON,
 AUTH_SECONDARY_BUTTON,
 AUTH_TEXT_LINK,
 GoogleIcon,
 PasswordField,
} from "./AuthUi";

export function LoginPage() {
 const router = useRouter();
 const searchParams = useSearchParams();
 const { data: session, isPending: authPending } = authClient.useSession();
 const nextPath = sanitizeNextPath(searchParams.get("next"));
 const oauthError = searchParams.get("error");

 const [email, setEmail] = useState("");
 const [password, setPassword] = useState("");
 const [busy, setBusy] = useState<"email" | "google" | null>(null);
 const [redirecting, setRedirecting] = useState(false);
 const [error, setError] = useState<string | null>(null);
 const [oauthErrorDismissed, setOauthErrorDismissed] = useState(false);
 const redirectedRef = useRef(false);
 const sessionUserId = session?.user?.id ?? null;

 const resolveAndRedirect = useCallback(async () => {
  if (redirectedRef.current) return;
  redirectedRef.current = true;
  setRedirecting(true);
  try {
   const me = await api.get<MeResponse>("/me");
   router.replace(postAuthDestination(me.user, nextPath));
  } catch {
   redirectedRef.current = false;
   setRedirecting(false);
   setError(
    "We signed you in, but couldn't load your account details. Please try again.",
   );
  }
 }, [nextPath, router]);

 // Handles returning from Google OAuth as well as visitors who already have a
 // session. Role/status decides the landing page unless a safe ?next= is set.
 useEffect(() => {
  if (authPending || !sessionUserId) return;
  const timer = window.setTimeout(() => {
   void resolveAndRedirect();
  }, 0);
  return () => window.clearTimeout(timer);
 }, [authPending, sessionUserId, resolveAndRedirect]);

 const displayError =
  error ??
  (!oauthErrorDismissed && oauthError
   ? "Google sign-in didn't finish. Please try again."
   : null);

 async function handleGoogleSignIn() {
  if (busy || redirecting) return;
  setError(null);
  setOauthErrorDismissed(true);
  setBusy("google");
  try {
   const origin = getAuthOrigin();
   const callbackUrl = `${origin}/login${
    nextPath ? `?next=${encodeURIComponent(nextPath)}` : ""
   }`;
   const result = await signIn.social({
    provider: "google",
    callbackURL: callbackUrl,
    errorCallbackURL: callbackUrl,
   });
   if (result.error) {
    setError(
     result.error.status === 429
      ? "Too many attempts. Please wait a minute and try again."
      : "We couldn't start Google sign-in. Please try again.",
    );
    setBusy(null);
   }
  } catch {
   setError("We couldn't start Google sign-in. Please try again.");
   setBusy(null);
  }
 }

 async function handleEmailSignIn(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  if (busy || redirecting) return;
  setError(null);
  setOauthErrorDismissed(true);
  const cleanEmail = email.trim();
  if (!cleanEmail || !password) {
   setError("Enter your email and password.");
   return;
  }
  setBusy("email");
  try {
   const result = await signIn.email({
    email: cleanEmail,
    password,
   });
   if (result.error) {
    setError(signInErrorMessage(result.error));
    return;
   }
   await resolveAndRedirect();
  } catch (cause) {
   setError(signInErrorMessage(cause));
  } finally {
   setBusy(null);
  }
 }

 const disabled = busy !== null || redirecting || authPending;

 return (
  <AuthPageLayout>
   <div className={AUTH_CARD}>
    <h1 className="font-display text-[28px] font-semibold leading-[1.1] tracking-[-0.025em] text-[#14294B] sm:text-[32px]">
     Sign In
    </h1>
    <p className="mt-2 text-sm leading-6 text-[#525A66]">
     Sign in to your Career Club STEC account to open your portal, routine,
     and study links.
    </p>

    <div className="mt-6">
     <button
      type="button"
      onClick={() => void handleGoogleSignIn()}
      disabled={disabled}
      className={AUTH_SECONDARY_BUTTON}
     >
      <GoogleIcon />
      {busy === "google" ? "Taking you to Google..." : "Continue with Google"}
     </button>
    </div>

    <div className="my-5 flex items-center gap-3">
     <span aria-hidden className="h-px flex-1 bg-[#E5E3DC]" />
     <span className="text-[12px] text-[#525A66]">or continue with email</span>
     <span aria-hidden className="h-px flex-1 bg-[#E5E3DC]" />
    </div>

    <form onSubmit={handleEmailSignIn} className="space-y-4">
     {displayError ? (
      <p role="alert" className={AUTH_ERROR_BOX}>
       {displayError}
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
       disabled={disabled}
       className={AUTH_INPUT}
      />
     </label>

     <PasswordField
      id="login-password"
      name="password"
      label="Password"
      autoComplete="current-password"
      required
      value={password}
      onChange={(event) => setPassword(event.target.value)}
      placeholder="Enter your password"
      disabled={disabled}
      labelAction={
       <Link
        href="/forgot-password"
        className="text-[12.5px] font-medium text-[#525A66] transition-colors hover:text-[#14294B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14294B]"
       >
        Forgot password?
       </Link>
      }
     />

     <button type="submit" disabled={disabled} className={AUTH_PRIMARY_BUTTON}>
      {redirecting
       ? "Taking you in..."
       : busy === "email"
        ? "Signing in..."
        : "Sign In"}
     </button>
    </form>

    <p className="mt-5 border-t border-[#E5E3DC] pt-4 text-center text-[13px] text-[#525A66]">
     New here?{" "}
     <Link href="/join" className={AUTH_TEXT_LINK}>
      Create an account
     </Link>
    </p>
    <p className="mt-2 text-center text-[12px] leading-5 text-[#525A66]">
     Signed up with Google? Use Continue with Google, or click Forgot password?
     to add a password to your account.
    </p>
   </div>
  </AuthPageLayout>
 );
}
