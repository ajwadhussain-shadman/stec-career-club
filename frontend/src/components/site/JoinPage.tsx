"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { SITE_URL } from "@/config/site";
import { api, errorMessage } from "@/lib/api";
import { authClient, getAuthOrigin } from "@/lib/auth-client";
import { signUpErrorMessage } from "@/lib/auth-errors";
import { cn } from "@/lib/cn";
import {
 AUTH_ERROR_BOX,
 AUTH_INPUT,
 AUTH_LABEL,
 AUTH_PRIMARY_BUTTON,
 AUTH_SECONDARY_BUTTON,
 AUTH_SUCCESS_BOX,
 AUTH_TEXT_LINK,
 GoogleIcon,
 PasswordField,
} from "@/components/auth/AuthUi";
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
 "Sign up with Google or email and password",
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

interface SignupFormState extends OnboardingFormState {
 name: string;
 email: string;
 password: string;
 confirmPassword: string;
}

const INITIAL_SIGNUP_FORM: SignupFormState = {
 ...INITIAL_FORM,
 name: "",
 email: "",
 password: "",
 confirmPassword: "",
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
 const router = useRouter();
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

 const [signupForm, setSignupForm] =
  useState<SignupFormState>(INITIAL_SIGNUP_FORM);
 const [signupBusy, setSignupBusy] = useState(false);
 const [signupError, setSignupError] = useState<string | null>(null);
 const [credentialEmailCreated, setCredentialEmailCreated] = useState<
  string | null
 >(null);
 const pendingOnboardingRef = useRef<OnboardingFormState | null>(null);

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
   const pendingOnboarding = pendingOnboardingRef.current;
   setForm(
    pendingOnboarding ?? formFromUser(response.user, activeCohorts),
   );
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

 const loadSignupCohorts = useCallback(async () => {
  setCohortsError(null);
  try {
   const activeCohorts = await fetchActiveCohorts();
   setCohorts(activeCohorts);
   setSignupForm((previous) => {
    if (previous.department && previous.cohortId) return previous;
    const initial = formFromUser(null, activeCohorts);
    return {
     ...previous,
     department: previous.department || initial.department,
     cohortId: previous.cohortId || initial.cohortId,
    };
   });
  } catch (cause) {
   setCohortsError(errorMessage(cause));
  }
 }, []);

 // Signed-out visitors need the real active Department & Batch options for
 // the one-step email + password sign-up form.
 useEffect(() => {
  if (authPending || sessionUserId) return;
  let active = true;
  void (async () => {
   try {
    const activeCohorts = await fetchActiveCohorts();
    if (!active) return;
    setCohorts(activeCohorts);
    setCohortsError(null);
    setSignupForm((previous) => {
     if (previous.department || previous.cohortId) return previous;
     const initial = formFromUser(null, activeCohorts);
     return {
      ...previous,
      department: initial.department,
      cohortId: initial.cohortId,
     };
    });
   } catch (cause) {
    if (active) setCohortsError(errorMessage(cause));
   }
  })();
  return () => {
   active = false;
  };
 }, [authPending, sessionUserId]);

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

 function updateSignup<K extends keyof SignupFormState>(
  key: K,
  value: SignupFormState[K],
 ) {
  setSignupForm((previous) => ({ ...previous, [key]: value }));
  setSignupError(null);
 }

 function updateSignupDepartment(nextDepartment: string) {
  const first = cohorts.find((cohort) => cohort.department === nextDepartment);
  setSignupForm((previous) => ({
   ...previous,
   department: nextDepartment,
   cohortId: first?.id ?? "",
  }));
  setSignupError(null);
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

 async function handleEmailSignUp(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  if (signupBusy) return;
  setSignupError(null);

  const name = signupForm.name.trim();
  const email = signupForm.email.trim();
  const password = signupForm.password;
  const studentId = signupForm.studentId.trim();

  if (!name) {
   setSignupError("Enter your full name.");
   return;
  }
  if (!email) {
   setSignupError("Enter your email address.");
   return;
  }
  if (password.length < 8) {
   setSignupError("Use at least 8 characters for your password.");
   return;
  }
  if (password.length > 128) {
   setSignupError("Use 128 characters or fewer for your password.");
   return;
  }
  if (password !== signupForm.confirmPassword) {
   setSignupError("The passwords don't match. Please try again.");
   return;
  }
  if (!signupForm.cohortId) {
   setSignupError("Choose your Department and Batch.");
   return;
  }
  if (!studentId) {
   setSignupError("Add your Student ID.");
   return;
  }
  const selectedCohort = cohorts.find(
   (cohort) => cohort.id === signupForm.cohortId,
  );
  if (!selectedCohort) {
   setSignupError("Choose your Department and Batch from the list.");
   return;
  }

  setSignupBusy(true);
  try {
   const alreadyCreated =
    credentialEmailCreated !== null &&
    credentialEmailCreated.toLowerCase() === email.toLowerCase();

   // Step 1: create the email/password account and sign in. Skipped if a
   // previous attempt created the account but failed at onboarding below.
   if (!alreadyCreated) {
    const result = await authClient.signUp.email({
     name,
     email,
     password,
     callbackURL: `${getAuthOrigin()}/join`,
    });
    if (result.error) {
     setSignupError(signUpErrorMessage(result.error));
     return;
    }
    setCredentialEmailCreated(email);
   }

   // Step 2: submit the profile fields to the existing join endpoint using
   // the newly created session cookie. Role/status stay PENDING server-side.
   try {
    await api.post<{ success: boolean; status: string }>("/public/join", {
     cohortId: selectedCohort.id,
     department: selectedCohort.department,
     batchLabel: selectedCohort.batchLabel,
     studentId,
     phone: signupForm.phone.trim(),
    });
   } catch (cause) {
    // Keep the user signed in and preserve their onboarding fields so pressing
    // Submit again retries only step 2 (never "email already exists").
    const pending: OnboardingFormState = {
     department: signupForm.department,
     cohortId: signupForm.cohortId,
     studentId: signupForm.studentId,
     phone: signupForm.phone,
    };
    pendingOnboardingRef.current = pending;
    const message = errorMessage(cause);
    setSignupError(message);
    setFormError(message);
    await loadMe();
    return;
   }

   pendingOnboardingRef.current = null;
   setCredentialEmailCreated(null);
   setSignupForm(INITIAL_SIGNUP_FORM);
   router.replace("/portal");
  } catch (cause) {
   setSignupError(signUpErrorMessage(cause));
  } finally {
   setSignupBusy(false);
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
   setSignupForm(INITIAL_SIGNUP_FORM);
   setSignupError(null);
   setCredentialEmailCreated(null);
   pendingOnboardingRef.current = null;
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
   pendingOnboardingRef.current = null;
   if (credentialEmailCreated) {
    setCredentialEmailCreated(null);
    setSignupForm(INITIAL_SIGNUP_FORM);
    router.replace("/portal");
    return;
   }
   await loadMe();
  } catch (cause) {
   if (pendingOnboardingRef.current) {
    pendingOnboardingRef.current = {
     department: form.department,
     cohortId: form.cohortId,
     studentId: form.studentId,
     phone: form.phone,
    };
   }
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
       <div className="lg:col-span-5">
        <p className="text-sm font-medium text-ink-muted">
         Sylhet Textile Engineering College
        </p>
        <h1 className="mt-4 max-w-[15ch] text-balance font-display text-[clamp(2.4rem,4.8vw,4rem)] font-semibold leading-[1.08] tracking-[-0.035em] text-ink">
         Join Career Club STEC
        </h1>
        <p className="mt-5 max-w-[54ch] text-[17px] leading-[1.7] text-ink-muted">
         Every STEC student is a club member by default. Create your student
         account with Google or email and password to get your class routine,
         study notes, and event updates.
        </p>

        <aside className="mt-8 rounded-md bg-[#14294B] p-6 text-white sm:p-8">
         <p className="text-sm font-medium text-white/70">How sign-up works</p>
         <ol className="mt-5 divide-y divide-white/15 border-y border-white/15">
          {STEPS.map((step, index) => (
           <li key={step} className="grid grid-cols-[auto_1fr] gap-4 py-4">
            <span className="text-xs font-medium tabular-nums text-white/55">
             {String(index + 1).padStart(2, "0")}
            </span>
            <span className="text-sm leading-6 text-white/90">{step}</span>
           </li>
          ))}
         </ol>
         <p className="mt-5 text-xs leading-5 text-white/65">
          There is no membership fee. Donations to the club stay completely
          optional.
         </p>
        </aside>

        <div className="mt-6 space-y-2.5 text-sm">
         <p className="text-ink-secondary">
          Already have an account?{" "}
          <Link
           href="/login"
           className="font-semibold text-navy underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-navy"
          >
           Sign In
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

       <div className="lg:col-span-7">
        <div className="rounded-md border border-[#E5E3DC] bg-white p-6 sm:p-8">
         <h2 className="font-display text-2xl font-semibold leading-[1.15] tracking-[-0.02em] text-[#14294B]">
          Create your account
         </h2>
         <p className="mt-1.5 text-[13px] leading-6 text-[#525A66]">
          Create your student account with Google, or use email and password
          below.
         </p>

         <div className="mt-5">
          <button
           type="button"
           onClick={() => void handleGoogleSignUp()}
           disabled={signInBusy || signupBusy}
           className={AUTH_SECONDARY_BUTTON}
          >
           <GoogleIcon />
           {signInBusy ? "Taking you to Google..." : "Continue with Google"}
          </button>
          {signInError ? (
           <p role="alert" className={cn(AUTH_ERROR_BOX, "mt-3")}>
            {signInError}
           </p>
          ) : null}
         </div>

         <div className="my-5 flex items-center gap-3">
          <span aria-hidden className="h-px flex-1 bg-[#E5E3DC]" />
          <span className="text-[12px] text-[#525A66]">or</span>
          <span aria-hidden className="h-px flex-1 bg-[#E5E3DC]" />
         </div>

         <h3 className="text-[15px] font-semibold text-[#14294B]">
          Create account with Email &amp; Password
         </h3>

         <form onSubmit={handleEmailSignUp} className="mt-4 space-y-4">
          {signupError ? (
           <p role="alert" className={AUTH_ERROR_BOX}>
            {signupError}
           </p>
          ) : null}
          {credentialEmailCreated &&
          credentialEmailCreated.toLowerCase() ===
           signupForm.email.trim().toLowerCase() ? (
           <p role="status" className={AUTH_SUCCESS_BOX}>
            Your account is ready. Finish your student details and submit
            again.
           </p>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
           <label className="block">
            <span className={AUTH_LABEL}>Full Name *</span>
            <input
             type="text"
             name="name"
             autoComplete="name"
             required
             maxLength={120}
             value={signupForm.name}
             onChange={(e) => updateSignup("name", e.target.value)}
             placeholder="Your full name"
             disabled={signupBusy}
             className={AUTH_INPUT}
            />
           </label>
           <label className="block">
            <span className={AUTH_LABEL}>Email *</span>
            <input
             type="email"
             name="email"
             autoComplete="email"
             required
             value={signupForm.email}
             onChange={(e) => updateSignup("email", e.target.value)}
             placeholder="you@example.com"
             disabled={signupBusy}
             className={AUTH_INPUT}
            />
           </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
           <PasswordField
            id="join-password"
            name="password"
            label="Password *"
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={128}
            value={signupForm.password}
            onChange={(e) => updateSignup("password", e.target.value)}
            placeholder="At least 8 characters"
            hint="Use 8 to 128 characters."
            disabled={signupBusy}
           />
           <PasswordField
            id="join-confirm-password"
            name="confirmPassword"
            label="Confirm Password *"
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={128}
            value={signupForm.confirmPassword}
            onChange={(e) => updateSignup("confirmPassword", e.target.value)}
            placeholder="Type your password again"
            disabled={signupBusy}
           />
          </div>

          <div className="border-t border-[#E5E3DC] pt-4">
           <p className="text-[13px] font-medium text-[#3F4854]">
            Student details
           </p>
           <p className="mt-1 text-[12px] leading-5 text-[#525A66]">
            Choose your Department and Batch, then add your Student ID so your
            CR or an Admin can approve your account.
           </p>
          </div>

          {cohortsError ? (
           <p role="alert" className={AUTH_ERROR_BOX}>
            We couldn&apos;t load the active Department and Batch choices.{" "}
            <button
             type="button"
             onClick={() => void loadSignupCohorts()}
             className="font-semibold underline underline-offset-4"
            >
             Try again
            </button>
           </p>
          ) : null}

          {!cohortsError && cohorts.length === 0 ? (
           <p className="rounded-md border border-[#E5E3DC] bg-[#FAF9F6] px-3.5 py-3 text-[13px] leading-6 text-[#525A66]">
            No active Department and Batch choices are available yet. Ask the
            club team to add active batches, then try again.
           </p>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
           <label className="block">
            <span className={AUTH_LABEL}>Department *</span>
            <select
             required
             value={signupForm.department}
             onChange={(e) => updateSignupDepartment(e.target.value)}
             className={cn(AUTH_INPUT, "appearance-auto")}
             disabled={signupBusy || cohorts.length === 0}
            >
             {departmentsFromCohorts(cohorts).map((item) => (
              <option key={item} value={item}>
               {DEPARTMENT_LABEL[item] ?? item}
              </option>
             ))}
            </select>
           </label>
           <label className="block">
            <span className={AUTH_LABEL}>Batch *</span>
            <select
             required
             value={signupForm.cohortId}
             onChange={(e) => updateSignup("cohortId", e.target.value)}
             className={cn(AUTH_INPUT, "appearance-auto")}
             disabled={signupBusy || cohorts.length === 0}
            >
             {cohortsForDepartment(cohorts, signupForm.department).map(
              (cohort) => (
               <option key={cohort.id} value={cohort.id}>
                {cohortOptionLabel(cohort)}
               </option>
              ),
             )}
            </select>
           </label>
           <label className="block">
            <span className={AUTH_LABEL}>Student ID *</span>
            <input
             type="text"
             required
             maxLength={40}
             value={signupForm.studentId}
             onChange={(e) => updateSignup("studentId", e.target.value)}
             placeholder="Type your Student ID here"
             disabled={signupBusy}
             className={AUTH_INPUT}
            />
           </label>
           <label className="block">
            <span className={AUTH_LABEL}>Phone Number (optional)</span>
            <input
             type="tel"
             maxLength={40}
             value={signupForm.phone}
             onChange={(e) => updateSignup("phone", e.target.value)}
             placeholder="Type your phone number here"
             disabled={signupBusy}
             className={AUTH_INPUT}
            />
           </label>
          </div>

          <button
           type="submit"
           disabled={signupBusy || cohorts.length === 0}
           className={AUTH_PRIMARY_BUTTON}
          >
           {signupBusy ? "Creating Account..." : "Create Account & Continue"}
          </button>
          <p className="text-[12px] leading-5 text-[#525A66]">
           Your account starts as pending. After you submit, your CR or an
           Admin will review your details before Academics access opens.
          </p>
         </form>

         <p className="mt-5 border-t border-[#E5E3DC] pt-4 text-center text-[13px] text-[#525A66]">
          Already have an account?{" "}
          <Link href="/login" className={AUTH_TEXT_LINK}>
           Sign In
          </Link>
         </p>
        </div>
       </div>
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
         <p className="mt-0.5 font-medium text-ink">
          {me?.name || "Career Club STEC account"}
         </p>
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
