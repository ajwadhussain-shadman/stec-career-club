"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  CAMPUS_LOCATION,
  CLUB_FULL_NAME,
} from "@/lib/founding";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { socialLinksFromSettings } from "@/lib/publicContent";
import type { SiteContent } from "@/types/cms";
import { Footer } from "./Footer";
import { Navbar } from "./Navbar";

const SECTION_PAD = "mx-auto w-full max-w-6xl px-5 sm:px-8";
const PRIMARY_BUTTON =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-navy px-5 py-2.5 text-sm font-semibold text-canvas transition-colors hover:bg-navy-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:cursor-not-allowed disabled:opacity-60";
const SECONDARY_BUTTON =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong bg-canvas px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-navy hover:text-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy";
const INPUT_CLASS =
  "w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/60 transition-colors focus:border-navy focus:outline-none focus:ring-2 focus:ring-navy/15 disabled:cursor-not-allowed disabled:opacity-60";
const FIELD_LABEL = "mb-1.5 block text-[13px] font-medium text-ink-secondary";

interface ContactFormState {
 name: string;
 email: string;
 subject: string;
 message: string;
}

const INITIAL_FORM: ContactFormState = {
 name: "",
 email: "",
 subject: "",
 message: "",
};

export function ContactPage() {
 const [settings, setSettings] = useState<SiteContent | null>(null);
 const [loadingSettings, setLoadingSettings] = useState(true);
 const [settingsError, setSettingsError] = useState<string | null>(null);
 const [form, setForm] = useState<ContactFormState>(INITIAL_FORM);
 const [formError, setFormError] = useState<string | null>(null);
 const [submitting, setSubmitting] = useState(false);
 const [submitted, setSubmitted] = useState(false);

 useEffect(() => {
  let active = true;
  void (async () => {
   try {
    const content = await api.get<SiteContent>("/public/site-content");
    if (!active) return;
    setSettings(content);
    setSettingsError(null);
   } catch (cause) {
    if (!active) return;
    setSettingsError(errorMessage(cause));
   } finally {
    if (active) setLoadingSettings(false);
   }
  })();
  return () => {
   active = false;
  };
 }, []);

 const email = settings?.contactEmail?.trim() ?? "";
 const phone = settings?.contactPhone?.trim() ?? "";
 const address = settings?.contactAddress?.trim() || CAMPUS_LOCATION;
 const telHref = phone.replace(/[^\d+]/g, "");
 const hasContact = email !== "" || phone !== "" || address !== "";
 const socials = useMemo(() => socialLinksFromSettings(settings), [settings]);

 function update<K extends keyof ContactFormState>(key: K, value: ContactFormState[K]) {
  setForm((previous) => ({ ...previous, [key]: value }));
 }

 function validate(): string | null {
  const name = form.name.trim();
  const emailValue = form.email.trim();
  const subject = form.subject.trim();
  const message = form.message.trim();

  if (!name) return "Enter your name.";
  if (name.length > 120) return "Keep your name under 120 characters.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailValue)) {
   return "Enter a valid email address, like name@example.com.";
  }
  if (emailValue.length > 254) return "That email address is too long.";
  if (subject.length > 160) return "Keep the subject under 160 characters.";
  if (!message) return "Write a message before sending.";
  if (message.length > 5000) return "Keep your message under 5,000 characters.";
  return null;
 }

 async function handleSubmit(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  if (submitting) return;
  setFormError(null);

  const validationError = validate();
  if (validationError) {
   setFormError(validationError);
   return;
  }

  setSubmitting(true);
  try {
   await api.post<{ success: boolean; id: string }>("/public/contact", {
    name: form.name.trim(),
    email: form.email.trim(),
    subject: form.subject.trim(),
    message: form.message.trim(),
   });
   setSubmitted(true);
   setForm(INITIAL_FORM);
  } catch (cause) {
   setFormError(errorMessage(cause));
  } finally {
   setSubmitting(false);
  }
 }

 return (
  <div className="flex min-h-screen flex-col bg-canvas-alt">
   <Navbar />
   <main className="flex-1">
    <section className="border-b border-hairline bg-canvas-alt">
     <div className={cn(SECTION_PAD, "py-12 lg:py-16")}>
      <p className="text-sm font-medium text-ink-muted">{CLUB_FULL_NAME}</p>
      <h1 className="mt-3 max-w-[18ch] text-balance font-display text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-5xl">
       Contact
      </h1>
      <p className="mt-5 max-w-[58ch] text-[15px] leading-7 text-ink-muted">
       Send a message to the club team. We will reply by email.
      </p>
     </div>
    </section>

    <section className={cn(SECTION_PAD, "py-10 lg:py-14")}>
     <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
      <div className="lg:col-span-5">
       <h2 className="font-display text-2xl font-semibold leading-[1.15] tracking-[-0.02em] text-ink">
        Club contact details
       </h2>
       {loadingSettings ? (
        <div className="mt-6 space-y-3">
         <div className="h-4 w-52 rounded bg-surface" />
         <div className="h-4 w-40 rounded bg-surface" />
         <div className="h-4 w-64 rounded bg-surface" />
        </div>
       ) : settingsError ? (
        <div className="mt-5 rounded-xl border border-hairline bg-canvas p-5">
         <p className="text-sm leading-6 text-ink-muted">
          Contact details could not load right now. You can still send a message using the
          form.
         </p>
        </div>
       ) : hasContact ? (
        <dl className="mt-6 space-y-5 border-t border-hairline pt-6">
         {email ? (
          <div>
           <dt className="text-xs font-medium text-ink-muted">Email</dt>
           <dd className="mt-1 text-[15px]">
            <a
             href={`mailto:${email}`}
             className="break-all text-navy underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-navy"
            >
             {email}
            </a>
           </dd>
          </div>
         ) : null}
         {phone ? (
          <div>
           <dt className="text-xs font-medium text-ink-muted">Phone</dt>
           <dd className="mt-1 text-[15px] tabular-nums">
            <a
             href={`tel:${telHref}`}
             className="text-navy underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-navy"
            >
             {phone}
            </a>
           </dd>
          </div>
         ) : null}
         {address ? (
          <div>
           <dt className="text-xs font-medium text-ink-muted">Campus address</dt>
           <dd className="mt-1 max-w-[38ch] whitespace-pre-line text-[15px] leading-7 text-ink-secondary">
            {address}
           </dd>
          </div>
         ) : null}
        </dl>
       ) : (
        <p className="mt-5 max-w-[44ch] text-sm leading-6 text-ink-muted">
         Contact details will appear here once they are added in the admin panel.
        </p>
       )}

       {socials.length > 0 ? (
        <div className="mt-7 border-t border-hairline pt-6">
         <h2 className="text-xs font-medium text-ink-muted">Follow the club</h2>
         <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {socials.map((social) => (
           <li key={social.url}>
            <a
             href={social.url}
             target="_blank"
             rel="noopener noreferrer"
             className="text-navy underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-navy"
            >
             {social.label}
            </a>
           </li>
          ))}
         </ul>
        </div>
       ) : null}
      </div>

      <div className="lg:col-span-7">
       <div className="rounded-2xl border border-hairline bg-canvas p-6 sm:p-8">
        {submitted ? (
         <div role="status" aria-live="polite">
          <h2 className="font-display text-2xl font-semibold leading-[1.15] tracking-[-0.02em] text-ink">
           Message sent
          </h2>
          <p className="mt-3 max-w-[50ch] text-sm leading-6 text-ink-muted">
           Thank you for writing to us. The club team will get back to you by email.
          </p>
          <button
           type="button"
           onClick={() => {
            setSubmitted(false);
            setFormError(null);
           }}
           className={cn(SECONDARY_BUTTON, "mt-6")}
          >
           Send another message
          </button>
         </div>
        ) : (
         <form onSubmit={(event) => void handleSubmit(event)} noValidate>
          <h2 className="font-display text-2xl font-semibold leading-[1.15] tracking-[-0.02em] text-ink">
           Send a message
          </h2>
          <p className="mt-2 text-sm leading-6 text-ink-muted">
           Fill in the form and the club team will read it in the admin inbox.
          </p>

          <div className="mt-6 grid gap-5 sm:grid-cols-2">
           <div>
            <label htmlFor="contact-name" className={FIELD_LABEL}>
             Name
            </label>
            <input
             id="contact-name"
             name="name"
             type="text"
             autoComplete="name"
             required
             maxLength={120}
             value={form.name}
             onChange={(event) => update("name", event.target.value)}
             className={INPUT_CLASS}
             disabled={submitting}
            />
           </div>
           <div>
            <label htmlFor="contact-email" className={FIELD_LABEL}>
             Email
            </label>
            <input
             id="contact-email"
             name="email"
             type="email"
             autoComplete="email"
             required
             maxLength={254}
             value={form.email}
             onChange={(event) => update("email", event.target.value)}
             className={INPUT_CLASS}
             disabled={submitting}
            />
           </div>
          </div>

          <div className="mt-5">
           <label htmlFor="contact-subject" className={FIELD_LABEL}>
            Subject / topic
           </label>
           <input
            id="contact-subject"
            name="subject"
            type="text"
            maxLength={160}
            value={form.subject}
            onChange={(event) => update("subject", event.target.value)}
            className={INPUT_CLASS}
            placeholder="What is this about?"
            disabled={submitting}
           />
          </div>

          <div className="mt-5">
           <label htmlFor="contact-message" className={FIELD_LABEL}>
            Message
           </label>
           <textarea
            id="contact-message"
            name="message"
            rows={6}
            required
            maxLength={5000}
            value={form.message}
            onChange={(event) => update("message", event.target.value)}
            className={cn(INPUT_CLASS, "resize-y")}
            disabled={submitting}
           />
           <p className="mt-1.5 text-right text-xs text-ink-muted tabular-nums">
            {form.message.length} / 5000
           </p>
          </div>

          {formError ? (
           <p
            role="alert"
            className="mt-4 rounded-lg border border-claret/25 bg-claret/5 px-3.5 py-2.5 text-sm leading-6 text-claret"
           >
            {formError}
           </p>
          ) : null}

          <div className="mt-6">
           <button type="submit" disabled={submitting} className={PRIMARY_BUTTON}>
            {submitting ? "Sending..." : "Send message"}
            {!submitting ? <span aria-hidden>→</span> : null}
           </button>
          </div>
         </form>
        )}
       </div>
      </div>
     </div>
    </section>
   </main>
   <Footer settings={settings} />
  </div>
 );
}
