interface AuthErrorShape {
 status?: number;
 statusText?: string;
 code?: string;
 message?: string;
 body?: {
  code?: string;
  message?: string;
 };
}

export interface NormalizedAuthError {
 status?: number;
 code: string;
 message: string;
}

export function normalizeAuthError(error: unknown): NormalizedAuthError {
 const candidate =
  error && typeof error === "object" ? (error as AuthErrorShape) : {};
 const status =
  typeof candidate.status === "number" ? candidate.status : undefined;
 const code = String(candidate.code ?? candidate.body?.code ?? "").trim();
 const message = String(
  candidate.message ?? candidate.body?.message ?? "",
 ).trim();
 return { status, code, message };
}

function isRateLimited(error: NormalizedAuthError): boolean {
 return (
  error.status === 429 ||
  error.code === "RATE_LIMITED" ||
  /too many (attempts|requests)/i.test(error.message)
 );
}

export function signInErrorMessage(error: unknown): string {
 const normalized = normalizeAuthError(error);
 if (isRateLimited(normalized)) {
  return "Too many attempts. Please wait a minute and try again.";
 }
 if (
  normalized.code === "INVALID_EMAIL_OR_PASSWORD" ||
  normalized.code === "INVALID_EMAIL" ||
  normalized.code === "INVALID_PASSWORD" ||
  normalized.status === 401 ||
  normalized.status === 400
 ) {
  return "Email or password is incorrect.";
 }
 return "We couldn't sign you in right now. Please try again.";
}

export function signUpErrorMessage(error: unknown): string {
 const normalized = normalizeAuthError(error);
 if (isRateLimited(normalized)) {
  return "Too many attempts. Please wait a minute and try again.";
 }
 if (
  normalized.code === "USER_ALREADY_EXISTS" ||
  normalized.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL" ||
  normalized.status === 422 ||
  normalized.status === 409
 ) {
  return "An account with this email already exists. Sign in instead, or use a different email.";
 }
 if (normalized.code === "PASSWORD_TOO_SHORT") {
  return "Use at least 8 characters for your password.";
 }
 if (normalized.code === "PASSWORD_TOO_LONG") {
  return "Use 128 characters or fewer for your password.";
 }
 if (normalized.code === "INVALID_EMAIL") {
  return "Enter a valid email address.";
 }
 return "We couldn't create your account right now. Please try again.";
}

export function passwordResetRequestErrorMessage(error: unknown): string {
 const normalized = normalizeAuthError(error);
 if (isRateLimited(normalized)) {
  return "Too many attempts. Please wait a minute and try again.";
 }
 if (normalized.code === "INVALID_EMAIL") {
  return "Enter a valid email address.";
 }
 return "We couldn't send the email right now. Please try again.";
}

export function resetPasswordErrorMessage(error: unknown): string {
 const normalized = normalizeAuthError(error);
 if (isRateLimited(normalized)) {
  return "Too many attempts. Please wait a minute and try again.";
 }
 if (normalized.code === "PASSWORD_TOO_SHORT") {
  return "Use at least 8 characters for your password.";
 }
 if (normalized.code === "PASSWORD_TOO_LONG") {
  return "Use 128 characters or fewer for your password.";
 }
 if (
  normalized.code === "INVALID_TOKEN" ||
  normalized.code === "TOKEN_EXPIRED" ||
  normalized.code === "USER_NOT_FOUND"
 ) {
  return "This reset link is invalid or has expired. Request a new link to continue.";
 }
 return "We couldn't update your password right now. Please try again.";
}

export function isInvalidResetTokenError(error: unknown): boolean {
 const normalized = normalizeAuthError(error);
 return (
  normalized.code === "INVALID_TOKEN" ||
  normalized.code === "TOKEN_EXPIRED" ||
  normalized.code === "USER_NOT_FOUND"
 );
}

export function changePasswordErrorMessage(error: unknown): string {
 const normalized = normalizeAuthError(error);
 if (isRateLimited(normalized)) {
  return "Too many attempts. Please wait a minute and try again.";
 }
 if (normalized.code === "INVALID_PASSWORD") {
  return "Your current password is incorrect.";
 }
 if (normalized.code === "CREDENTIAL_ACCOUNT_NOT_FOUND") {
  return "This account doesn't have a password yet. Request a set-password link first.";
 }
 if (normalized.code === "PASSWORD_TOO_SHORT") {
  return "Use at least 8 characters for your new password.";
 }
 if (normalized.code === "PASSWORD_TOO_LONG") {
  return "Use 128 characters or fewer for your new password.";
 }
 if (normalized.status === 401) {
  return "Your session has expired. Please sign in again.";
 }
 return "We couldn't change your password right now. Please try again.";
}
