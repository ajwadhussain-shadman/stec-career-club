import nodemailer from "nodemailer";
import {
  env,
  getMailFrom,
  isProductionRuntime,
  isResendConfigured,
  isSmtpConfigured,
  isSmtpSecure,
} from "../config/env.js";

export interface PasswordResetEmailInput {
  to: string;
  name?: string | null;
  resetUrl: string;
}

interface EmailContent {
  subject: string;
  html: string;
  text: string;
}

const SUBJECT = "Reset your Career Club STEC (CCS) password";
const EXPIRY_NOTE = "This link expires in 1 hour.";
const IGNORE_NOTE =
  "If you didn't request this, you can safely ignore this email.";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function greetingName(name?: string | null): string {
  const clean = (name ?? "").trim().replace(/\s+/g, " ");
  if (!clean) return "Hi,";
  return `Hi ${clean},`;
}

/**
 * Clean STEC transactional template: warm paper ground, white card, navy
 * header bar, one primary button and a plain fallback URL.
 */
export function buildPasswordResetEmail(
  input: PasswordResetEmailInput,
): EmailContent {
  const safeResetUrl = escapeHtml(input.resetUrl);
  const greeting = greetingName(input.name);
  const safeGreeting = escapeHtml(greeting);
  const sender = escapeHtml(getMailFrom());

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(SUBJECT)}</title>
  </head>
  <body style="margin:0;padding:0;background:#FAF9F6;color:#11151C;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#FAF9F6;">
      <tr>
        <td align="center" style="padding:32px 16px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background:#FFFFFF;border:1px solid #E5E3DC;border-radius:6px;overflow:hidden;">
            <tr>
              <td style="background:#14294B;padding:20px 28px;color:#FFFFFF;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-size:17px;font-weight:600;letter-spacing:-0.01em;">
                Career Club STEC (CCS)
              </td>
            </tr>
            <tr>
              <td style="padding:28px;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#11151C;">
                <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">${safeGreeting}</p>
                <p style="margin:0 0 22px;font-size:15px;line-height:1.6;color:#3F4854;">
                  We received a request to reset your Career Club STEC (CCS) password. Use the button below to choose a new password.
                </p>
                <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 22px;">
                  <tr>
                    <td style="border-radius:6px;background:#14294B;">
                      <a href="${safeResetUrl}" style="display:inline-block;padding:12px 22px;border-radius:6px;background:#14294B;color:#FFFFFF;font-size:14px;font-weight:600;line-height:20px;text-decoration:none;">Reset Your Password</a>
                    </td>
                  </tr>
                </table>
                <p style="margin:0 0 8px;font-size:13px;line-height:1.6;color:#525A66;">
                  ${EXPIRY_NOTE} ${IGNORE_NOTE}
                </p>
                <p style="margin:22px 0 8px;font-size:12px;line-height:1.6;color:#525A66;">
                  If the button doesn&apos;t work, copy and paste this link into your browser:
                </p>
                <p style="margin:0 0 22px;font-size:12px;line-height:1.6;word-break:break-all;">
                  <a href="${safeResetUrl}" style="color:#14294B;text-decoration:underline;">${safeResetUrl}</a>
                </p>
                <p style="margin:0;padding-top:18px;border-top:1px solid #E5E3DC;font-size:12px;line-height:1.6;color:#525A66;">
                  Sent by ${sender}<br />
                  Career Club STEC (CCS), Sylhet Textile Engineering College (Est. 2025) · Affiliated with BUTEX · South Surma, Sylhet
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = [
    greeting,
    "",
    "We received a request to reset your Career Club STEC (CCS) password.",
    "",
    "Reset Your Password:",
    input.resetUrl,
    "",
    `${EXPIRY_NOTE} ${IGNORE_NOTE}`,
    "",
    "If the button in the HTML email doesn't work, copy and paste the link above into your browser.",
    "",
    "Career Club STEC (CCS)",
    "Sylhet Textile Engineering College (Est. 2025) · Affiliated with BUTEX · South Surma, Sylhet",
  ].join("\n");

  return { subject: SUBJECT, html, text };
}

async function sendViaResend(
  input: PasswordResetEmailInput,
  content: EmailContent,
): Promise<void> {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY.trim()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: getMailFrom(),
      to: [input.to],
      subject: content.subject,
      html: content.html,
      text: content.text,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    throw new Error(`Resend rejected the reset email (HTTP ${response.status}).`);
  }
}

async function sendViaSmtp(
  input: PasswordResetEmailInput,
  content: EmailContent,
): Promise<void> {
  const transport = nodemailer.createTransport({
    host: env.SMTP_HOST.trim(),
    port: env.SMTP_PORT,
    secure: isSmtpSecure(),
    auth: {
      user: env.SMTP_USER.trim(),
      pass: env.SMTP_PASS.trim(),
    },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });

  try {
    await transport.sendMail({
      from: getMailFrom(),
      to: input.to,
      subject: content.subject,
      html: content.html,
      text: content.text,
    });
  } catch (error) {
    const code =
      typeof (error as { code?: unknown })?.code === "string"
        ? (error as { code: string }).code
        : "";
    throw new Error(
      `SMTP delivery failed${code ? ` (${code})` : ""}.`,
    );
  }
}

/**
 * Sends a password reset email using Resend first, then SMTP.
 * When neither provider is configured:
 * - development logs a clear warning and the reset link so local testing works;
 * - production logs only a non-secret error and never logs the link/token.
 */
export async function sendPasswordResetEmail(
  input: PasswordResetEmailInput,
): Promise<void> {
  const content = buildPasswordResetEmail(input);

  if (isResendConfigured()) {
    await sendViaResend(input, content);
    return;
  }

  if (isSmtpConfigured()) {
    await sendViaSmtp(input, content);
    return;
  }

  if (isProductionRuntime()) {
    console.error(
      "[mail] Email provider not configured; cannot deliver reset email",
    );
    return;
  }

  console.warn(
    "[mail] Email provider not configured. Development-only password reset link:",
  );
  console.warn(`[mail] To: ${input.to}`);
  console.warn(`[mail] ${input.resetUrl}`);
}
