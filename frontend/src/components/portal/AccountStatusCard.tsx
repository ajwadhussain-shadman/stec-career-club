"use client";

import Link from "next/link";
import { useState } from "react";
import { SITE_URL } from "@/config/site";
import { errorMessage } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import type { AccountUser } from "@/types/api";
import { CohortUpdateForm } from "./CohortUpdateForm";
import { PORTAL_PRIMARY_BUTTON, PORTAL_SECONDARY_BUTTON } from "./PortalUi";

export type AccountStatusKind = "signedOut" | "incomplete" | "pending" | "rejected";

export function isStudentSetupComplete(me: AccountUser | null): boolean {
 return Boolean(
  me?.cohortId?.trim() &&
   me?.department?.trim() &&
   me?.batchLabel?.trim() &&
   me?.studentId?.trim(),
 );
}

export function resolveUnauthorizedKind(me: AccountUser): Exclude<AccountStatusKind, "signedOut"> {
 if (me.status === "REJECTED") return "rejected";
 if (!isStudentSetupComplete(me)) return "incomplete";
 return "pending";
}

const TITLES: Record<AccountStatusKind, string> = {
 signedOut: "Unauthorized — Sign In Required",
 incomplete: "Unauthorized — Finish Your Student Sign-Up",
 pending: "Unauthorized — Waiting for Approval",
 rejected: "Unauthorized — Access Denied",
};

export function AccountStatusCard({
 kind,
 me = null,
 callbackPath,
 onSignedOut,
 onCheckStatus,
 checking = false,
}: {
 kind: AccountStatusKind;
 me?: AccountUser | null;
 callbackPath: string;
 onSignedOut?: () => void;
 onCheckStatus?: () => void;
 checking?: boolean;
}) {
 const [busy, setBusy] = useState<"signin" | "signout" | null>(null);
 const [actionError, setActionError] = useState<string | null>(null);

 async function handleSignIn() {
  if (busy) return;
  setBusy("signin");
  setActionError(null);
  try {
   const result = await authClient.signIn.social({
    provider: "google",
    callbackURL: `${SITE_URL}${callbackPath}`,
    errorCallbackURL: `${SITE_URL}${callbackPath}`,
   });
   if (result.error) {
    setActionError(
     result.error.message ?? "We couldn't start Google sign-in. Please try again.",
    );
   }
  } catch {
   setActionError("We couldn't start Google sign-in. Please try again.");
  } finally {
   setBusy(null);
  }
 }

 async function handleSignOut() {
  if (busy) return;
  setBusy("signout");
  setActionError(null);
  try {
   await authClient.signOut();
   onSignedOut?.();
  } catch (cause) {
   setActionError(errorMessage(cause));
  } finally {
   setBusy(null);
  }
 }

 return (
  <div className="rounded-3xl border border-hairline bg-canvas p-8 sm:p-10 lg:p-12">
   <p className="text-sm font-medium text-ink-muted">Career Club STEC</p>
   <h1 className="mt-4 max-w-[20ch] text-balance font-display text-[clamp(2.1rem,4.2vw,3.4rem)] font-semibold leading-[1.08] tracking-[-0.035em] text-ink">
    {TITLES[kind]}
   </h1>

   {kind === "signedOut" ? (
    <>
     <p className="mt-5 max-w-[54ch] text-[15px] leading-7 text-ink-muted">
      Academics are only for approved STEC students. Sign in with your student
      Google account to continue.
     </p>
     <div className="mt-8 flex flex-wrap items-center gap-3">
      <button
       type="button"
       onClick={() => void handleSignIn()}
       disabled={busy !== null}
       className={PORTAL_PRIMARY_BUTTON}
      >
       {busy === "signin" ? "Taking you to Google..." : "Sign In with Google"}
      </button>
      <Link href="/join" className={PORTAL_SECONDARY_BUTTON}>
       New Student? Sign Up
      </Link>
     </div>
    </>
   ) : null}

   {kind === "incomplete" && me ? (
    <>
     <p className="mt-5 max-w-[56ch] text-[15px] leading-7 text-ink-muted">
      Choose your Department and Batch and add your Student ID so your CR or an
      Admin can approve access to Academics.
     </p>
     <CohortUpdateForm
      user={me}
      showSummary={false}
      className="mt-7"
     />
    </>
   ) : null}

   {kind === "pending" && me ? (
    <>
     <p className="mt-5 max-w-[56ch] text-[15px] leading-7 text-ink-muted">
      Your account is waiting for approval from your batch&apos;s CR or an
      Admin. You can check again, or change your Department, Batch, or Student
      ID if you picked the wrong details.
     </p>
     <CohortUpdateForm
      user={me}
      showSummary={false}
      className="mt-6"
     />
     <div className="mt-6 flex flex-wrap items-center gap-3">
      <button
       type="button"
       onClick={onCheckStatus}
       disabled={checking || busy !== null}
       className={PORTAL_PRIMARY_BUTTON}
      >
       {checking ? "Checking..." : "Check Status"}
      </button>
      <button
       type="button"
       onClick={() => void handleSignOut()}
       disabled={busy !== null}
       className={PORTAL_SECONDARY_BUTTON}
      >
       {busy === "signout" ? "Signing out..." : "Sign Out"}
      </button>
     </div>
    </>
   ) : null}

   {kind === "rejected" && me ? (
    <>
     <p className="mt-5 max-w-[56ch] text-[15px] leading-7 text-ink-muted">
      Your account was not approved for Academics. If you picked the wrong
      Department or Batch, you can update it and send your account for another
      check.
     </p>
     {me.rejectedReason?.trim() ? (
      <p className="mt-5 max-w-[58ch] rounded-lg bg-claret/10 px-4 py-3 text-sm leading-6 text-claret">
       <span className="font-medium">Reason:</span> {me.rejectedReason}
      </p>
     ) : null}
     <CohortUpdateForm
      user={me}
      showSummary={false}
      className="mt-6"
     />
     <div className="mt-6 flex flex-wrap items-center gap-3">
      <Link href="/contact" className={PORTAL_SECONDARY_BUTTON}>
       Contact the Club
      </Link>
      <button
       type="button"
       onClick={() => void handleSignOut()}
       disabled={busy !== null}
       className={PORTAL_SECONDARY_BUTTON}
      >
       {busy === "signout" ? "Signing out..." : "Sign Out"}
      </button>
     </div>
    </>
   ) : null}

   {actionError ? (
    <p role="alert" className="mt-4 text-sm leading-6 text-claret">
     {actionError}
    </p>
   ) : null}
  </div>
 );
}
