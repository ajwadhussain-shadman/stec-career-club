"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { SITE_URL } from "@/config/site";
import { api, errorMessage } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/cn";
import {
 cohortOptionLabel,
 cohortsForDepartment,
 departmentsFromCohorts,
 fetchActiveCohorts,
} from "@/lib/cohorts";
import type { AccountUser, CohortOption, MeResponse } from "@/types/api";
import type { SiteContent } from "@/types/cms";
import { Footer } from "./Footer";
import { Navbar } from "./Navbar";

const DEPARTMENT_LABEL: Record<string, string> = {
 YARN: "Yarn Engineering",
 FABRIC: "Fabric Engineering",
 WET_PROCESS: "Wet Process Engineering",
 APPAREL: "Apparel Engineering",
};

const INPUT_CLASS =
 "w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/60 transition-colors focus:border-navy focus:outline-none focus:ring-2 focus:ring-navy/15 disabled:cursor-not-allowed disabled:opacity-60";

const FIELD_LABEL =
 "mb-1.5 block text-[13px] font-medium text-ink-secondary";

const PRIMARY_BUTTON =
 "group inline-flex items-center justify-center gap-2.5 rounded-lg bg-navy px-6 py-3 text-sm font-semibold text-canvas transition-colors hover:bg-navy-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:cursor-not-allowed disabled:opacity-60";

const SECONDARY_BUTTON =
 "inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong bg-canvas px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-navy hover:text-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:cursor-not-allowed disabled:opacity-60";

const STEPS = [
 "Sign in with your Google account",
 "Add your Department, Batch, and Student ID",
 "Once your CR or Admin approves your account, you're in as a full member",
] as const;

interface OnboardingFormState {
 department: string;
 cohortId: string;
 studentId: string;
 phone: string;
}

const INITIAL_FORM: OnboardingFormState = {
 department: "",
 cohortId: "",
 studentId: "",
 phone: "",
};

function formFromUser(
 user: AccountUser | null,
 cohorts: CohortOption[],
): OnboardingFormState {
 const current = user?.cohortId
  ? cohorts.find((cohort) => cohort.id === user.cohortId) ?? null
  : null;
 const matched =
  current ??
  cohorts.find(
   (cohort) =>
    cohort.department === user?.department &&
    cohort.batchLabel === user?.batchLabel,
  ) ??
  null;
 const departments = departmentsFromCohorts(cohorts);
 const department = current
  ? current.department
  : matched
   ? matched.department
   : departments.find((item) => item === user?.department) ?? departments[0] ?? "";
 const list = cohortsForDepartment(cohorts, department);
 return {
  department,
  cohortId: current?.id ?? matched?.id ?? list[0]?.id ?? "",
  studentId: user?.studentId ?? "",
  phone: user?.phone ?? "",
 };
}

export function JoinPage() {
 const { data: session, isPending: authPending } = authClient.useSession();
 const [settings, setSettings] = useState<SiteContent | null>(null);
 const [me, setMe] = useState<AccountUser | null>(null);
 const [cohorts, setCohorts] = useState<CohortOption[]>([]);
 const [meLoading, setMeLoading] = useState(false);
 const [cohortsError, setCohortsError] = useState<string | null>(null);
 const [meError, setMeError] = useState<string | null>(null);
 const [signInBusy, setSignInBusy] = useState(false);
 const [signInError, setSignInError] = useState<string | null>(null);
 const [signOutBusy, setSignOutBusy] = useState(false);

 const [form, setForm] = useState<OnboardingFormState>(INITIAL_FORM);
 const [submitting, setSubmitting] = useState(false);
 const [formError, setFormError] = useState<string | null>(null);

 useEffect(() => {
  let active = true;
  void (async () => {
   try {
    const content = await api.get<SiteContent>("/public/site-content");
    if (active) setSettings(content);
   } catch {
    // Footer contact details are optional on this page.
   }
  })();
  return () => {
   active = false;
  };
 }, []);

 const loadMe = useCallback(async (): Promise<AccountUser | null> => {
  // Let the effect/handler yield before showing the loading state.
  await Promise.resolve();
  setMeLoading(true);
  setMeError(null);
  setCohortsError(null);
  try {
   const response = await api.get<MeResponse>("/me");
   let activeCohorts: CohortOption[] = [];
   try {
    activeCohorts = await fetchActiveCohorts();
   } catch (cause) {
    setCohortsError(errorMessage(cause));
   }
   setMe(response.user);
   setCohorts(activeCohorts);
   setForm(formFromUser(response.user, activeCohorts));
   return response.user;
  } catch (cause) {
   setMeError(errorMessage(cause));
   return null;
  } finally {
   setMeLoading(false);
  }
 }, []);

 const sessionUserId = session?.user?.id ?? null;
 useEffect(() => {
  if (authPending || !sessionUserId) return;
  let active = true;
  void (async () => {
   await Promise.resolve();
   if (!active) return;
   await loadMe();
  })();
  return () => {
   active = false;
  };
 }, [authPending, sessionUserId, loadMe]);

 function update<K extends keyof OnboardingFormState>(
  key: K,
  value: OnboardingFormState[K],
 ) {
  setForm((previous) => ({ ...previous, [key]: value }));
 }

 function updateDepartment(nextDepartment: string) {
  const first = cohorts.find((cohort) => cohort.department === nextDepartment);
  setForm((previous) => ({
   ...previous,
   department: nextDepartment,
   cohortId: first?.id ?? "",
  }));
  setFormError(null);
 }

 async function handleGoogleSignUp() {
  if (signInBusy) return;
  setSignInError(null);
  setSignInBusy(true);
  try {
   const result = await authClient.signIn.social({
    provider: "google",
    callbackURL: `${SITE_URL}/join`,
    errorCallbackURL: `${SITE_URL}/join`,
   });
   if (result.error) {
    setSignInError(result.error.message ?? "We couldn't start Google sign-up. Please try again.");
   }
  } catch {
   setSignInError("We couldn't start Google sign-up. Please try again.");
  } finally {
   setSignInBusy(false);
  }
 }

 async function handleSignOut() {
  if (signOutBusy) return;
  setSignOutBusy(true);
  try {
   await authClient.signOut();
   setMe(null);
   setCohorts([]);
   setForm(INITIAL_FORM);
   setFormError(null);
  } catch (cause) {
   setFormError(errorMessage(cause));
  } finally {
   setSignOutBusy(false);
  }
 }

 async function handleOnboardingSubmit(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  if (submitting) return;
  setFormError(null);
  if (!form.cohortId || !form.studentId.trim()) {
   setFormError("Choose your Department and Batch, and add your Student ID.");
   return;
  }
  setSubmitting(true);
  try {
   // Only these profile fields are sent; role, status and club membership
   // are decided on the server. The server matches the active batch to set
   // the student's cohort for the CR queue.
   const selectedCohort = cohorts.find((cohort) => cohort.id === form.cohortId);
   if (!selectedCohort) {
    setFormError("Choose your Department and Batch from the list.");
    setSubmitting(false);
    return;
   }
   await api.post<{ success: boolean; status: string }>("/public/join", {
    cohortId: selectedCohort.id,
    department: selectedCohort.department,
    batchLabel: selectedCohort.batchLabel,
    studentId: form.studentId.trim(),
    phone: form.phone.trim(),
   });
   await loadMe();
  } catch (cause) {
   setFormError(errorMessage(cause));
  } finally {
   setSubmitting(false);
  }
 }

 const signedIn = Boolean(session);
 const approved = signedIn && me?.status === "APPROVED";
 const isAdmin = approved && me?.role === "ADMIN";
 const onboardingComplete = Boolean(
  me?.studentId?.trim() && me?.department?.trim() && me?.batchLabel?.trim(),
 );
 const waitingForApproval =
  signedIn && me?.status === "PENDING" && onboardingComplete;
 const showOnboardingForm =
  signedIn && me !== null && !approved && !waitingForApproval;
 const rejected = me?.status === "REJECTED";

 return (
  <div className="flex min-h-screen flex-col bg-canvas-alt">
   <Navbar />

   <main className="flex-1">
    {authPending || (signedIn && !me && !meError) ? (
     <section
      className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 lg:py-24"
      aria-busy="true"
      aria-label="Checking your sign-in"
     >
      <div className="h-4 w-56 animate-pulse rounded bg-surface" />
      <div className="mt-5 h-12 w-full max-w-xl animate-pulse rounded-lg bg-surface" />
      <div className="mt-4 h-5 w-full max-w-lg animate-pulse rounded bg-surface" />
      <div className="mt-8 h-12 w-48 animate-pulse rounded-lg bg-surface" />
     </section>
    ) : !signedIn ? (
     <section className="mx-auto w-full max-w-6xl px-5 py-12 sm:px-8 lg:py-20">
      <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
       <div className="lg:col-span-7">
        <p className="text-sm font-medium text-ink-muted">
         Sylhet Textile Engineering College
        </p>
        <h1 className="mt-4 max-w-[15ch] text-balance font-display text-[clamp(2.4rem,4.8vw,4rem)] font-semibold leading-[1.08] tracking-[-0.035em] text-ink">
         Join Career Club STEC
        </h1>
        <p className="mt-5 max-w-[54ch] text-[17px] leading-[1.7] text-ink-muted">
         Every STEC student is a club member by default. Create your
         student account here to get your class routine, study notes,
         and event updates.
        </p>

        <div className="mt-8">
         <button
          type="button"
          onClick={() => void handleGoogleSignUp()}
          disabled={signInBusy}
          className={PRIMARY_BUTTON}
         >
          {signInBusy ? "Taking you to Google..." : "Sign Up with Google"}
          <span
           aria-hidden
           className="transition-transform duration-200 group-hover:translate-x-1"
          >
           →
          </span>
         </button>
         {signInError ? (
          <p role="alert" className="mt-3 max-w-[46ch] text-sm leading-6 text-claret">
           {signInError}
          </p>
         ) : null}
        </div>

        <div className="mt-8 space-y-2.5 border-t border-hairline pt-6 text-sm">
         <p className="text-ink-secondary">
          Already have an account?{" "}
          <Link
           href="/portal"
           className="font-semibold text-navy underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-navy"
          >
           Go to Student Portal
          </Link>
         </p>
         <p className="text-ink-secondary">
          Want to support the club?{" "}
          <Link
           href="/donate"
           className="font-semibold text-navy underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-navy"
          >
           Visit the Donate page
          </Link>
         </p>
        </div>
       </div>

       <aside className="rounded-3xl bg-navy p-8 text-canvas sm:p-10 lg:col-span-5 lg:p-12">
        <p className="text-sm font-medium text-canvas/70">
         How sign-up works
        </p>
        <ol className="mt-6 divide-y divide-canvas/15 border-y border-canvas/15">
         {STEPS.map((step, index) => (
          <li
           key={step}
           className="grid grid-cols-[auto_1fr] gap-4 py-5"
          >
           <span className="text-xs font-medium tabular-nums text-canvas/55">
            {String(index + 1).padStart(2, "0")}
           </span>
           <span className="text-sm leading-6 text-canvas/90">{step}</span>
          </li>
         ))}
        </ol>
        <p className="mt-6 text-xs leading-5 text-canvas/60">
         There is no membership fee. Donations to the club stay
         completely optional.
        </p>
       </aside>
      </div>
     </section>
    ) : approved && me ? (
     <section className="mx-auto w-full max-w-2xl px-5 py-14 sm:px-8 lg:py-20">
      <div className="rounded-3xl border border-hairline bg-canvas p-8 sm:p-10">
       <p className="text-sm font-medium text-ink-muted">
        Career Club STEC member
       </p>
       <h1 className="mt-4 max-w-[18ch] text-balance font-display text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-4xl">
        You&apos;re already a member of Career Club STEC.
       </h1>
       <p className="mt-4 max-w-[54ch] text-[15px] leading-7 text-ink-muted">
        Your account is approved. There is no separate membership
        application or fee to pay.
       </p>

       <dl className="mt-7 divide-y divide-hairline border-y border-hairline text-sm">
        <div className="flex items-start justify-between gap-4 py-3">
         <dt className="text-ink-muted">Signed in as</dt>
         <dd className="text-right font-medium text-ink">
          {me.name || me.email}
         </dd>
        </div>
        {me.department ? (
         <div className="flex items-start justify-between gap-4 py-3">
          <dt className="text-ink-muted">Department</dt>
          <dd className="text-right text-ink">
           {DEPARTMENT_LABEL[me.department] ?? me.department}
          </dd>
         </div>
        ) : null}
        {me.batchLabel ? (
         <div className="flex items-start justify-between gap-4 py-3">
          <dt className="text-ink-muted">Batch</dt>
          <dd className="text-right text-ink">{me.batchLabel}</dd>
         </div>
        ) : null}
        {me.studentId ? (
         <div className="flex items-start justify-between gap-4 py-3">
          <dt className="text-ink-muted">Student ID</dt>
          <dd className="text-right tabular-nums text-ink">{me.studentId}</dd>
         </div>
        ) : null}
       </dl>

       <div className="mt-8 flex flex-wrap items-center gap-3">
        <Link href="/portal" className={PRIMARY_BUTTON}>
         Open Student Portal
         <span
          aria-hidden
          className="transition-transform duration-200 group-hover:translate-x-1"
         >
          →
         </span>
        </Link>
        {isAdmin ? (
         <Link href="/admin" className={SECONDARY_BUTTON}>
          Open Admin Panel
         </Link>
        ) : null}
       </div>
       <p className="mt-6 text-sm text-ink-secondary">
        <Link
         href="/donate"
         className="font-medium text-navy underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-navy"
        >
         Support the Club (Donate)
        </Link>
       </p>
      </div>
     </section>
    ) : waitingForApproval ? (
     <section className="mx-auto w-full max-w-2xl px-5 py-14 sm:px-8 lg:py-20">
      <div className="rounded-3xl border border-hairline bg-canvas p-8 sm:p-10">
       <p className="text-sm font-medium text-ink-muted">
        Sign-up received
       </p>
       <h1 className="mt-4 max-w-[18ch] text-balance font-display text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-4xl">
        Your sign-up is waiting for approval.
       </h1>
       <p className="mt-4 max-w-[52ch] text-[15px] leading-7 text-ink-muted">
        Your CR or an Admin will check your Department, Batch, and
        Student ID. You don&apos;t need to submit the form again.
       </p>

       <dl className="mt-7 divide-y divide-hairline border-y border-hairline text-sm">
        <div className="flex items-start justify-between gap-4 py-3">
         <dt className="text-ink-muted">Department</dt>
         <dd className="text-right text-ink">
          {DEPARTMENT_LABEL[me?.department ?? ""] ?? me?.department ?? "—"}
         </dd>
        </div>
        <div className="flex items-start justify-between gap-4 py-3">
         <dt className="text-ink-muted">Batch</dt>
         <dd className="text-right text-ink">{me?.batchLabel || "—"}</dd>
        </div>
        <div className="flex items-start justify-between gap-4 py-3">
         <dt className="text-ink-muted">Student ID</dt>
         <dd className="text-right tabular-nums text-ink">
          {me?.studentId || "—"}
         </dd>
        </div>
        {me?.phone ? (
         <div className="flex items-start justify-between gap-4 py-3">
          <dt className="text-ink-muted">Phone</dt>
          <dd className="text-right tabular-nums text-ink">{me.phone}</dd>
         </div>
        ) : null}
       </dl>

       {meError ? (
        <p role="alert" className="mt-4 text-sm leading-6 text-claret">
         {meError}
        </p>
       ) : null}

       <div className="mt-8 flex flex-wrap items-center gap-3">
        <button
         type="button"
         onClick={() => void loadMe()}
         disabled={meLoading}
         className={PRIMARY_BUTTON}
        >
         {meLoading ? "Checking..." : "Check Again"}
        </button>
        <button
         type="button"
         onClick={() => void handleSignOut()}
         disabled={signOutBusy}
         className={SECONDARY_BUTTON}
        >
         {signOutBusy ? "Signing out..." : "Sign Out"}
        </button>
       </div>
       <p className="mt-6 text-sm text-ink-secondary">
        <Link
         href="/donate"
         className="font-medium text-navy underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-navy"
        >
         Support the Club (Donate)
        </Link>
       </p>
      </div>
     </section>
    ) : showOnboardingForm ? (
     <section className="mx-auto w-full max-w-2xl px-5 py-12 sm:px-8 lg:py-20">
      <div className="rounded-3xl border border-hairline bg-canvas p-6 sm:p-10">
       <p className="text-sm font-medium text-ink-muted">
        {rejected ? "Update your sign-up" : "New member sign-up"}
       </p>
       <h1 className="mt-4 max-w-[18ch] text-balance font-display text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-4xl">
        {rejected ? "Send your details again." : "Finish your student sign-up."}
       </h1>
       <p className="mt-4 max-w-[52ch] text-[15px] leading-7 text-ink-muted">
        {rejected
         ? "Fix anything that was wrong, then send your details for another check. Your account will stay pending until a CR or Admin approves it."
         : "Add your Department, Batch, Student ID, and an optional phone number. Your CR or an Admin will check them before approving your account."}
       </p>

       {rejected ? (
        <div className="mt-6 rounded-lg bg-claret/10 px-4 py-3 text-sm leading-6 text-claret">
         <p className="font-medium">Your previous sign-up wasn&apos;t approved.</p>
         {me?.rejectedReason ? <p className="mt-1">{me.rejectedReason}</p> : null}
        </div>
       ) : null}

       {meError ? (
        <p role="alert" className="mt-4 text-sm leading-6 text-claret">
         {meError}
        </p>
       ) : null}

       <form onSubmit={handleOnboardingSubmit} className="mt-7 space-y-5">
        {formError ? (
         <p
          role="alert"
          className="rounded-lg bg-claret/10 px-3.5 py-3 text-sm leading-6 text-claret"
         >
          {formError}
         </p>
        ) : null}

        <div className="rounded-lg border border-hairline bg-surface/60 px-4 py-3 text-sm">
         <p className="text-ink-muted">Signing up with</p>
         <p className="mt-0.5 font-medium text-ink">{me?.name || "Google account"}</p>
         <p className="text-xs text-ink-muted">{me?.email}</p>
        </div>

        {cohortsError ? (
         <p
          role="alert"
          className="rounded-lg bg-claret/10 px-3.5 py-3 text-sm leading-6 text-claret"
         >
          We couldn&apos;t load the active Department and Batch choices.{" "}
          <button
           type="button"
           onClick={() => void loadMe()}
           disabled={meLoading}
           className="font-semibold underline underline-offset-4"
          >
           Try again
          </button>
         </p>
        ) : null}

        {!cohortsError && cohorts.length === 0 ? (
         <p className="rounded-lg border border-hairline bg-canvas px-3.5 py-3 text-sm leading-6 text-ink-secondary">
          No active Department and Batch choices are available yet. Ask the
          club team to add active batches, then try again.
         </p>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
         <label>
          <span className={FIELD_LABEL}>Department *</span>
          <select
           required
           value={form.department}
           onChange={(e) => updateDepartment(e.target.value)}
           className={cn(INPUT_CLASS, "appearance-auto")}
           disabled={submitting || cohorts.length === 0}
          >
           {departmentsFromCohorts(cohorts).map((item) => (
            <option key={item} value={item}>
             {DEPARTMENT_LABEL[item] ?? item}
            </option>
           ))}
          </select>
         </label>
         <label>
          <span className={FIELD_LABEL}>Batch *</span>
          <select
           required
           value={form.cohortId}
           onChange={(e) => update("cohortId", e.target.value)}
           className={cn(INPUT_CLASS, "appearance-auto")}
           disabled={submitting || cohorts.length === 0}
          >
           {cohortsForDepartment(cohorts, form.department).map((cohort) => (
            <option key={cohort.id} value={cohort.id}>
             {cohortOptionLabel(cohort)}
            </option>
           ))}
          </select>
         </label>
         <label>
          <span className={FIELD_LABEL}>Student ID *</span>
          <input
           required
           maxLength={40}
           value={form.studentId}
           onChange={(e) => update("studentId", e.target.value)}
           placeholder="Type your Student ID here"
           className={INPUT_CLASS}
          />
         </label>
         <label>
          <span className={FIELD_LABEL}>Phone Number (optional)</span>
          <input
           maxLength={40}
           value={form.phone}
           onChange={(e) => update("phone", e.target.value)}
           placeholder="Type your phone number here"
           className={INPUT_CLASS}
          />
         </label>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
         <button
          type="submit"
          disabled={submitting || cohorts.length === 0}
          className={PRIMARY_BUTTON}
         >
          {submitting ? "Sending..." : "Send My Student Details"}
          <span
           aria-hidden
           className="transition-transform duration-200 group-hover:translate-x-1"
          >
           →
          </span>
         </button>
         <button
          type="button"
          onClick={() => void handleSignOut()}
          disabled={signOutBusy}
          className={SECONDARY_BUTTON}
         >
          {signOutBusy ? "Signing out..." : "Sign Out"}
         </button>
        </div>
       </form>
      </div>
     </section>
    ) : (
     <section className="mx-auto w-full max-w-2xl px-5 py-14 sm:px-8 lg:py-20">
      <div className="rounded-3xl border border-hairline bg-canvas p-8 sm:p-10">
       <h1 className="font-display text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink">
        Checking your account
       </h1>
       <p className="mt-3 text-sm leading-6 text-ink-muted">
        {meError ?? "We couldn't load your account details yet."}
       </p>
       <button
        type="button"
        onClick={() => void loadMe()}
        disabled={meLoading}
        className={cn(PRIMARY_BUTTON, "mt-6")}
       >
        {meLoading ? "Checking..." : "Try Again"}
       </button>
      </div>
     </section>
    )}
   </main>

   <Footer settings={settings} />
  </div>
 );
}
