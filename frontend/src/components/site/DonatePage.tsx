"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import type { SiteContent } from "@/types/cms";
import type {
 DonationDonorType,
 DonationPaymentType,
 PublicDonationConfig,
} from "@/types/donations";
import { Footer } from "./Footer";
import { Navbar } from "./Navbar";

const PAYMENT_TYPE_LABEL: Record<DonationPaymentType, string> = {
 bkash: "bKash",
 nagad: "Nagad",
 rocket: "Rocket",
 bank: "Bank Transfer",
 other: "Other",
};

const DONOR_TYPES: Array<{ value: DonationDonorType; label: string }> = [
 { value: "STUDENT", label: "Student" },
 { value: "ALUMNI", label: "Alumni" },
 { value: "FACULTY", label: "Teacher / Staff" },
 { value: "GUEST_SPONSOR", label: "Guest / Sponsor" },
];

const INPUT_CLASS =
 "w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/60 transition-colors focus:border-navy focus:outline-none focus:ring-2 focus:ring-navy/15 disabled:cursor-not-allowed disabled:opacity-60";

const FIELD_LABEL = "mb-1.5 block text-[13px] font-medium text-ink-secondary";

interface DonationFormState {
 donorName: string;
 keepPrivate: boolean;
 donorType: DonationDonorType;
 email: string;
 phone: string;
 amount: string;
 paymentMethodId: string;
 transactionId: string;
 note: string;
}

const INITIAL_FORM: DonationFormState = {
 donorName: "",
 keepPrivate: true,
 donorType: "STUDENT",
 email: "",
 phone: "",
 amount: "",
 paymentMethodId: "",
 transactionId: "",
 note: "",
};

export function DonatePage() {
 const [config, setConfig] = useState<PublicDonationConfig | null>(null);
 const [settings, setSettings] = useState<SiteContent | null>(null);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);
 const [form, setForm] = useState<DonationFormState>(INITIAL_FORM);
 const [submitting, setSubmitting] = useState(false);
 const [submitted, setSubmitted] = useState(false);
 const [submitError, setSubmitError] = useState<string | null>(null);
 const [copiedId, setCopiedId] = useState<string | null>(null);
 const [copyError, setCopyError] = useState<string | null>(null);

 const loadPage = useCallback(async () => {
  try {
   const [donationConfig, siteContent] = await Promise.all([
    api.get<PublicDonationConfig>("/public/donations/config"),
    api.get<SiteContent>("/public/site-content").catch(() => null),
   ]);
   setConfig(donationConfig);
   if (siteContent) setSettings(siteContent);
   const firstMethod = donationConfig.paymentMethods[0];
   setForm((previous) => ({
    ...previous,
    paymentMethodId: firstMethod?.id ?? "",
   }));
   setError(null);
  } catch (cause) {
   setError(errorMessage(cause));
  } finally {
   setLoading(false);
  }
 }, []);

 useEffect(() => {
  let active = true;
  void (async () => {
   await loadPage();
   if (!active) return;
  })();
  return () => {
   active = false;
  };
 }, [loadPage]);

 function retry() {
  setLoading(true);
  setError(null);
  void loadPage();
 }

 function update<K extends keyof DonationFormState>(
  key: K,
  value: DonationFormState[K],
 ) {
  setForm((previous) => ({ ...previous, [key]: value }));
 }

 async function copyNumber(methodId: string, accountNumber: string) {
  setCopyError(null);
  try {
   await navigator.clipboard.writeText(accountNumber);
   setCopiedId(methodId);
   window.setTimeout(() => {
    setCopiedId((current) => (current === methodId ? null : current));
   }, 2000);
  } catch {
   setCopyError("Couldn't copy automatically. Select the number and copy it instead.");
  }
 }

 async function handleSubmit(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  if (submitting) return;
  setSubmitError(null);

  const numericAmount = Number(form.amount);
  if (!Number.isFinite(numericAmount) || numericAmount < 1) {
   setSubmitError("Enter a donation amount of at least 1 BDT.");
   return;
  }
  if (!form.donorName.trim()) {
   setSubmitError("Add your full name so the club team can match your donation.");
   return;
  }
  if (!form.transactionId.trim()) {
   setSubmitError("Add the Transaction ID from your payment receipt.");
   return;
  }

  const selectedMethod = config?.paymentMethods.find(
   (method) => method.id === form.paymentMethodId,
  );

  setSubmitting(true);
  try {
   await api.post<{ success: boolean; id: string; status: string }>(
    "/public/donations",
    {
     donorName: form.donorName.trim(),
     keepPrivate: form.keepPrivate,
     donorType: form.donorType,
     email: form.email.trim(),
     phone: form.phone.trim(),
     amount: numericAmount,
     paymentMethodId: selectedMethod?.id ?? "",
     paymentMethodLabel: selectedMethod?.label ?? "Not specified",
     transactionId: form.transactionId.trim(),
     note: form.note.trim(),
    },
   );
   setSubmitted(true);
  } catch (cause) {
   setSubmitError(errorMessage(cause));
  } finally {
   setSubmitting(false);
  }
 }

 function resetForm() {
  const firstMethod = config?.paymentMethods[0];
  setForm({ ...INITIAL_FORM, paymentMethodId: firstMethod?.id ?? "" });
  setSubmitted(false);
  setSubmitError(null);
 }

 const methods = config?.paymentMethods ?? [];
 const suggestedAmounts = config?.suggestedAmounts ?? [];

 return (
  <div className="flex min-h-screen flex-col bg-canvas-alt">
   <Navbar />

   <main className="flex-1">
    {loading && !config ? (
     <div
      className="mx-auto w-full max-w-6xl px-5 py-12 sm:px-8 lg:py-20"
      aria-busy="true"
      aria-label="Loading donation page"
     >
      <div className="h-4 w-40 animate-pulse rounded bg-surface" />
      <div className="mt-5 h-12 w-full max-w-xl animate-pulse rounded-lg bg-surface" />
      <div className="mt-4 h-5 w-full max-w-2xl animate-pulse rounded bg-surface" />
      <div className="mt-12 grid gap-8 lg:grid-cols-2">
       <div className="h-72 animate-pulse rounded-2xl bg-surface" />
       <div className="h-96 animate-pulse rounded-2xl bg-surface" />
      </div>
     </div>
    ) : error && !config ? (
     <section className="mx-auto w-full max-w-2xl px-5 py-16 sm:px-8 lg:py-24">
      <div className="rounded-3xl border border-hairline bg-canvas p-8 sm:p-10">
       <h1 className="font-display text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink">
        Donation details are unavailable
       </h1>
       <p className="mt-3 text-sm leading-6 text-ink-muted">{error}</p>
       <button
        type="button"
        onClick={retry}
        className="mt-6 inline-flex items-center justify-center rounded-lg bg-navy px-5 py-2.5 text-sm font-semibold text-canvas transition-colors hover:bg-navy-hover"
       >
        Try Again
       </button>
      </div>
     </section>
    ) : config ? (
     <>
      <section className="border-b border-hairline bg-canvas-alt">
       <div className="mx-auto w-full max-w-6xl px-5 py-12 sm:px-8 lg:py-20">
        <p className="text-sm font-medium text-ink-muted">
         Sylhet Textile Engineering College
        </p>
        <h1 className="mt-4 max-w-[20ch] text-balance font-display text-[clamp(2.3rem,4.6vw,3.9rem)] font-semibold leading-[1.08] tracking-[-0.035em] text-ink">
         {config.pageTitle}
        </h1>
        <p className="mt-5 max-w-[62ch] text-[17px] leading-[1.7] text-ink-muted">
         {config.pageIntro}
        </p>
        <p className="mt-3 max-w-[62ch] text-sm leading-6 text-ink-secondary">
         Donations are completely voluntary. Every STEC student is
         already a member for free.
        </p>
       </div>
      </section>

      {!config.donationsEnabled ? (
       <section className="border-b border-hairline bg-canvas">
        <div className="mx-auto w-full max-w-6xl px-5 py-14 sm:px-8 lg:py-20">
         <div className="max-w-2xl rounded-3xl border border-hairline bg-canvas-alt p-8 sm:p-10">
          <h2 className="font-display text-2xl font-semibold leading-[1.1] tracking-[-0.025em] text-ink sm:text-3xl">
           Donations are turned off right now.
          </h2>
          <p className="mt-3 max-w-[52ch] text-[15px] leading-7 text-ink-muted">
           Thank you for thinking of the club. Please check back later, or
           message the club team on the{" "}
           <Link
            href="/contact"
            className="font-medium text-navy underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-navy"
           >
            Contact page
           </Link>{" "}
           if you would like to help in another way.
          </p>
         </div>
        </div>
       </section>
      ) : (
       <section className="border-b border-hairline bg-canvas">
        <div className="mx-auto grid w-full max-w-6xl gap-8 px-5 py-12 sm:px-8 lg:grid-cols-12 lg:gap-12 lg:py-16">
         <div className="lg:col-span-6">
          <h2 className="font-display text-2xl font-semibold leading-[1.1] tracking-[-0.025em] text-ink sm:text-3xl">
           Where to Send Your Donation
          </h2>
          <p className="mt-3 max-w-[54ch] text-[15px] leading-7 text-ink-muted">
           Send your gift using one of the methods below, then share the
           transaction details on the right so the club team can match it.
          </p>

          {methods.length === 0 ? (
           <div className="mt-7 rounded-2xl border border-dashed border-line-strong bg-canvas-alt px-5 py-8">
            <p className="max-w-[52ch] text-sm leading-6 text-ink-secondary">
             Payment numbers haven&apos;t been added yet. Please message
             the club on the{" "}
             <Link
              href="/contact"
              className="font-medium text-navy underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-navy"
             >
              Contact page
             </Link>{" "}
             if you&apos;d like to contribute.
            </p>
           </div>
          ) : (
           <>
            {copyError ? (
             <p role="alert" className="mt-4 text-sm leading-6 text-claret">
              {copyError}
             </p>
            ) : null}
            <div className="mt-7 border-y border-hairline">
             {methods.map((method) => (
              <article
               key={method.id}
               className="border-b border-hairline py-6 last:border-b-0"
              >
               <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                 <p className="text-sm font-medium text-ink-muted">
                  {PAYMENT_TYPE_LABEL[method.type] ?? "Payment"}
                 </p>
                 <h3 className="mt-1 font-display text-xl font-semibold tracking-[-0.02em] text-ink">
                  {method.label}
                 </h3>
                </div>
                {method.accountNumber ? (
                 <button
                  type="button"
                  onClick={() => void copyNumber(method.id, method.accountNumber)}
                  className="inline-flex shrink-0 items-center justify-center rounded-lg border border-line-strong bg-canvas px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:border-navy hover:text-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
                 >
                  {copiedId === method.id ? "Copied" : "Copy Number"}
                 </button>
                ) : null}
               </div>

               <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                <div>
                 <dt className="text-ink-muted">Account Name</dt>
                 <dd className="mt-0.5 font-medium text-ink">
                  {method.accountName.trim() || "Not added"}
                 </dd>
                </div>
                <div>
                 <dt className="text-ink-muted">Account Number</dt>
                 <dd className="mt-0.5 break-all font-medium tabular-nums text-ink">
                  {method.accountNumber.trim() || "Not added"}
                 </dd>
                </div>
                {method.branchOrRouting.trim() ? (
                 <div className="sm:col-span-2">
                  <dt className="text-ink-muted">Branch or Routing Number</dt>
                  <dd className="mt-0.5 break-all font-medium tabular-nums text-ink">
                   {method.branchOrRouting}
                  </dd>
                 </div>
                ) : null}
               </dl>

               {method.instructions.trim() ? (
                <p className="mt-3 max-w-[56ch] whitespace-pre-line text-sm leading-6 text-ink-secondary">
                 {method.instructions}
                </p>
               ) : null}
              </article>
             ))}
            </div>
           </>
          )}
         </div>

         <div className="lg:col-span-6">
          <div className="rounded-3xl border border-hairline bg-canvas-alt p-6 sm:p-8 lg:p-10">
           {submitted ? (
            <div>
             <p className="text-sm font-medium text-ink-muted">
              Donation details received
             </p>
             <h2 className="mt-4 max-w-[18ch] text-balance font-display text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink">
              Thank you. The club team will check your donation.
             </h2>
             <p className="mt-4 max-w-[52ch] text-[15px] leading-7 text-ink-muted">
              We will check your Transaction ID and confirm your donation.
              You don&apos;t need to send these details again.
             </p>
             <button
              type="button"
              onClick={resetForm}
              className="mt-7 inline-flex items-center justify-center rounded-lg border border-line-strong bg-canvas px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-navy hover:text-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
             >
              Send Another Donation
             </button>
            </div>
           ) : (
            <>
             <h2 className="font-display text-2xl font-semibold leading-[1.1] tracking-[-0.025em] text-ink sm:text-3xl">
              Send Your Donation Details
             </h2>
             <p className="mt-3 max-w-[54ch] text-[15px] leading-7 text-ink-muted">
              After you send the money, fill this in so the club team can
              check your Transaction ID and confirm it.
             </p>

             <form onSubmit={handleSubmit} className="mt-7 space-y-5">
              {submitError ? (
               <p
                role="alert"
                className="rounded-lg bg-claret/10 px-3.5 py-3 text-sm leading-6 text-claret"
               >
                {submitError}
               </p>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
               <label>
                <span className={FIELD_LABEL}>Full Name *</span>
                <input
                 required
                 maxLength={120}
                 value={form.donorName}
                 onChange={(e) => update("donorName", e.target.value)}
                 placeholder="Type your full name here"
                 className={INPUT_CLASS}
                />
               </label>
               <label className="flex cursor-pointer items-start gap-2.5 pb-2 text-sm text-ink sm:pt-7">
                <input
                 type="checkbox"
                 checked={form.keepPrivate}
                 onChange={(e) => update("keepPrivate", e.target.checked)}
                 className="mt-0.5 h-4 w-4 shrink-0 rounded border-line-strong accent-navy"
                />
                <span>
                 <span className="block font-medium">Keep my name private</span>
                 <span className="mt-0.5 block text-xs leading-5 text-ink-muted">
                  Only the club team uses your name to match the donation.
                 </span>
                </span>
               </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
               <label>
                <span className={FIELD_LABEL}>Who are you?</span>
                <select
                 value={form.donorType}
                 onChange={(e) =>
                  update("donorType", e.target.value as DonationDonorType)
                 }
                 className={cn(INPUT_CLASS, "appearance-auto")}
                >
                 {DONOR_TYPES.map((type) => (
                  <option key={type.value} value={type.value}>
                   {type.label}
                  </option>
                 ))}
                </select>
               </label>
               <label>
                <span className={FIELD_LABEL}>Email (optional)</span>
                <input
                 type="email"
                 maxLength={254}
                 value={form.email}
                 onChange={(e) => update("email", e.target.value)}
                 placeholder="Type your email here"
                 className={INPUT_CLASS}
                />
               </label>
              </div>

              <label>
               <span className={FIELD_LABEL}>Phone (optional)</span>
               <input
                type="tel"
                maxLength={40}
                value={form.phone}
                onChange={(e) => update("phone", e.target.value)}
                placeholder="Type your phone number here"
                className={INPUT_CLASS}
               />
              </label>

              <div>
               <span className={FIELD_LABEL}>Amount in BDT *</span>
               {suggestedAmounts.length > 0 ? (
                <div className="mb-2.5 flex flex-wrap gap-2">
                 {suggestedAmounts.map((value) => {
                  const selected = Number(form.amount) === value;
                  return (
                   <button
                    key={value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => update("amount", String(value))}
                    className={cn(
                     "inline-flex items-center justify-center rounded-lg border px-3.5 py-2 text-sm font-semibold tabular-nums transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy",
                     selected
                      ? "border-navy bg-navy text-canvas"
                      : "border-hairline bg-canvas text-ink hover:border-navy hover:text-navy",
                    )}
                   >
                    {value}
                   </button>
                  );
                 })}
                </div>
               ) : null}
               <input
                required
                type="number"
                min={1}
                max={1_000_000}
                step={1}
                inputMode="numeric"
                value={form.amount}
                onChange={(e) => update("amount", e.target.value)}
                placeholder="Type the amount you sent"
                className={cn(INPUT_CLASS, "tabular-nums")}
               />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
               <label>
                <span className={FIELD_LABEL}>How did you send it?</span>
                <select
                 value={form.paymentMethodId}
                 onChange={(e) => update("paymentMethodId", e.target.value)}
                 disabled={methods.length === 0}
                 className={cn(INPUT_CLASS, "appearance-auto")}
                >
                 {methods.length === 0 ? (
                  <option value="">No payment numbers added yet</option>
                 ) : (
                  methods.map((method) => (
                   <option key={method.id} value={method.id}>
                    {method.label}
                   </option>
                  ))
                 )}
                </select>
               </label>
               <label>
                <span className={FIELD_LABEL}>Transaction ID / Reference Number *</span>
                <input
                 required
                 maxLength={120}
                 value={form.transactionId}
                 onChange={(e) => update("transactionId", e.target.value)}
                 placeholder="Type the ID from your payment receipt"
                 className={INPUT_CLASS}
                />
               </label>
              </div>

              <label>
               <span className={FIELD_LABEL}>Short Note (optional)</span>
               <textarea
                rows={2}
                maxLength={500}
                value={form.note}
                onChange={(e) => update("note", e.target.value)}
                placeholder="Example: General club fund or upcoming workshop"
                className={cn(INPUT_CLASS, "resize-y leading-6")}
               />
              </label>

              <button
               type="submit"
               disabled={submitting}
               className="group inline-flex w-full items-center justify-center gap-2.5 rounded-lg bg-navy px-6 py-3 text-sm font-semibold text-canvas transition-colors hover:bg-navy-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
              >
               {submitting ? "Sending..." : "Send Donation Details"}
               <span
                aria-hidden
                className="transition-transform duration-200 group-hover:translate-x-1"
               >
                →
               </span>
              </button>
             </form>
            </>
           )}
          </div>
         </div>
        </div>
       </section>
      )}
     </>
    ) : null}
   </main>

   <Footer settings={settings} />
  </div>
 );
}
