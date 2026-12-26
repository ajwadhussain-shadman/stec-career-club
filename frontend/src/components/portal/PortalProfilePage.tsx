"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useToast } from "@/components/admin/Toast";
import { api, errorMessage } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/cn";
import { ROLE_LABEL, portalApiPath } from "@/lib/portal";
import type { MeResponse } from "@/types/api";
import type { PortalCohort, PortalProfile, PortalProfileResponse } from "@/types/portal";
import { ChangePasswordCard } from "./ChangePasswordCard";
import { CohortUpdateForm } from "./CohortUpdateForm";
import {
 PORTAL_CARD,
 PORTAL_INPUT,
 PORTAL_LABEL,
 PORTAL_PRIMARY_BUTTON,
 PORTAL_SECONDARY_BUTTON,
 PortalBadge,
 PortalError,
 PortalLoading,
 PortalPageHeading,
} from "./PortalUi";

export function PortalProfilePage() {
 const { toast } = useToast();
 const [profile, setProfile] = useState<PortalProfile | null>(null);
 const [cohort, setCohort] = useState<PortalCohort | null>(null);
 const [hasPassword, setHasPassword] = useState(false);
 const [phone, setPhone] = useState("");
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);
 const [saving, setSaving] = useState(false);
 const [formError, setFormError] = useState<string | null>(null);
 const [signOutBusy, setSignOutBusy] = useState(false);

 const fetchProfile = useCallback(async () => {
  try {
   const [response, meResponse] = await Promise.all([
    api.get<PortalProfileResponse>(portalApiPath("/portal/profile")),
    api.get<MeResponse>("/me"),
   ]);
   return {
    response,
    hasPassword: meResponse.hasPassword === true,
    error: null as string | null,
   };
  } catch (cause) {
   return {
    response: null as PortalProfileResponse | null,
    hasPassword: false,
    error: errorMessage(cause),
   };
  }
 }, []);

 const applyResult = useCallback(
  (result: PortalProfileResponse, nextHasPassword: boolean) => {
   setProfile(result.profile);
   setCohort(result.cohort);
   setHasPassword(nextHasPassword);
   setPhone(result.profile.phone ?? "");
   setError(null);
  },
  [],
 );

 useEffect(() => {
  let active = true;
  void (async () => {
   await Promise.resolve();
   if (!active) return;
   setLoading(true);
   const result = await fetchProfile();
   if (!active) return;
   if (result.response) applyResult(result.response, result.hasPassword);
   else setError(result.error);
   setLoading(false);
  })();
  return () => {
   active = false;
  };
 }, [fetchProfile, applyResult]);

 async function retry() {
  setLoading(true);
  setError(null);
  const result = await fetchProfile();
  if (result.response) applyResult(result.response, result.hasPassword);
  else setError(result.error);
  setLoading(false);
 }

 async function savePhone(event: FormEvent) {
  event.preventDefault();
  if (!profile || saving) return;
  setSaving(true);
  setFormError(null);
  try {
   const response = await api.patch<PortalProfileResponse>(
    portalApiPath("/portal/profile"),
    { phone: phone.trim() },
   );
   setProfile(response.profile);
   setCohort(response.cohort);
   setPhone(response.profile.phone ?? "");
   toast("Phone number saved.", "success");
  } catch (cause) {
   setFormError(errorMessage(cause));
  } finally {
   setSaving(false);
  }
 }

 async function handleSignOut() {
  if (signOutBusy) return;
  setSignOutBusy(true);
  try {
   await authClient.signOut();
  } catch (cause) {
   toast(errorMessage(cause), "error");
  } finally {
   setSignOutBusy(false);
  }
 }

 if (loading) return <PortalLoading label="Loading your profile" />;
 if (error || !profile) {
  return <PortalError message={error ?? "We couldn't load your profile."} onRetry={() => void retry()} />;
 }

 const unchanged = phone.trim() === (profile.phone ?? "").trim();

 return (
  <div className="space-y-5">
   <PortalPageHeading
    title="My Profile"
    description="Your approved student account details, batch contact, and phone number."
   />

   <section className={cn(PORTAL_CARD, "p-5 sm:p-6")}>
    <div className="flex flex-wrap items-start justify-between gap-3">
     <div>
      <h2 className="font-display text-xl font-semibold tracking-[-0.015em] text-ink">
       Account Details
      </h2>
      <p className="mt-1 max-w-[64ch] text-[13px] leading-6 text-ink-secondary">
       These details come from your approved student account. Students can
       update Department, Batch, and Student ID in the card below; CR and Admin
       batch assignments are managed by an Admin.
      </p>
     </div>
     <PortalBadge label="Approved" tone="bg-emerald-50 text-emerald-800" />
    </div>

    <dl className="mt-5 grid gap-x-8 gap-y-5 border-t border-hairline pt-5 text-sm sm:grid-cols-2">
     <div>
      <dt className="text-ink-muted">Name</dt>
      <dd className="mt-1 font-medium text-ink">{profile.name || "Not set"}</dd>
     </div>
     <div>
      <dt className="text-ink-muted">Email</dt>
      <dd className="mt-1 break-all font-medium text-ink">{profile.email || "Not set"}</dd>
     </div>
     <div>
      <dt className="text-ink-muted">Membership</dt>
      <dd className="mt-1 font-medium text-navy">Active Club Member</dd>
     </div>
     {cohort ? (
      <div className="sm:col-span-2">
       <dt className="text-ink-muted">Level &amp; Term</dt>
       <dd className="mt-1 font-medium text-ink">
        {cohort.activeLevelTerm.trim() || "Not set yet"}
       </dd>
      </div>
     ) : null}
     <div className="sm:col-span-2 border-t border-hairline pt-5">
      <dt className="text-ink-muted">Assigned Batch CR</dt>
      <dd className="mt-1 text-ink">
       {cohort?.cr ? (
        <span className="block">
         <span className="block font-medium">{cohort.cr.name || "Class Representative"}</span>
         {cohort.cr.email ? (
          <a
           href={`mailto:${cohort.cr.email}`}
           className="mt-0.5 inline-flex break-all text-[13px] font-medium text-navy underline decoration-line-strong underline-offset-4 hover:decoration-navy"
          >
           {cohort.cr.email}
          </a>
         ) : null}
        </span>
       ) : (
        <span className="text-ink-muted">No class representative assigned yet.</span>
       )}
      </dd>
     </div>
    </dl>
   </section>

   <section className={cn(PORTAL_CARD, "p-5 sm:p-6")}>
    <h2 className="font-display text-xl font-semibold tracking-[-0.015em] text-ink">
     Department &amp; Batch
    </h2>
    <p className="mt-1 max-w-[64ch] text-[13px] leading-6 text-ink-secondary">
     Students can set or update their Department, Batch, and Student ID here.
     Saving sends the account back for approval and temporarily pauses
     Academics access until the new batch&apos;s CR or an Admin approves it.
    </p>
    <CohortUpdateForm user={profile} className="mt-5" />
   </section>

   <ChangePasswordCard email={profile.email} hasPassword={hasPassword} />

   <section className={cn(PORTAL_CARD, "p-5 sm:p-6")}>
    <h2 className="font-display text-xl font-semibold tracking-[-0.015em] text-ink">
     Phone Number
    </h2>
    <p className="mt-1 max-w-[64ch] text-[13px] leading-6 text-ink-secondary">
     We use this number only for urgent club or batch updates. You can
     change it here at any time.
    </p>
    <form onSubmit={savePhone} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
     <label className="w-full max-w-md">
      <span className={PORTAL_LABEL}>Phone Number</span>
      <input
       type="tel"
       maxLength={40}
       value={phone}
       onChange={(e) => setPhone(e.target.value)}
       placeholder="Type your phone number here"
       className={PORTAL_INPUT}
      />
     </label>
     <button
      type="submit"
      disabled={saving || unchanged}
      className={cn(PORTAL_PRIMARY_BUTTON, "sm:mb-[1px]")}
     >
      {saving ? "Saving..." : "Save Changes"}
     </button>
    </form>
    {formError ? (
     <p role="alert" className="mt-3 text-sm leading-6 text-claret">
      {formError}
     </p>
    ) : null}
   </section>

   <div className="flex flex-wrap items-center justify-between gap-4 border-t border-hairline pt-5">
    <p className="text-[13px] text-ink-secondary">
     Signed in as <span className="font-medium text-ink">{profile.email}</span>
     {profile.role ? ` — ${ROLE_LABEL[profile.role] ?? profile.role}` : ""}
    </p>
    <button
     type="button"
     onClick={() => void handleSignOut()}
     disabled={signOutBusy}
     className={PORTAL_SECONDARY_BUTTON}
    >
     {signOutBusy ? "Signing out..." : "Sign Out"}
    </button>
   </div>
  </div>
 );
}
