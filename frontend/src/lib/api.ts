import type { ApiErrorPayload } from "@/types/api";

/** Plain-English messages shown in the admin panel for common API errors. */
const SIMPLE_ERROR_MESSAGES: Record<string, string> = {
 BRANDING_LOGO_TOO_LARGE: "Logo must be 5 MB or smaller.",
 INVALID_LOGO_SLOT: "That logo slot isn't valid. Refresh the page and try again.",
 UNSUPPORTED_LOGO_TYPE: "Use a PNG, JPG, JPEG, or WebP logo image.",
 BRANDING_UPDATE_FAILED: "The logo changes couldn't be saved. Please try again.",
 CLOUDINARY_NOT_CONFIGURED:
  "Photo uploads aren't connected yet. Ask the developer to add the Cloudinary keys to backend/.env.",
 CLOUDINARY_UPLOAD_FAILED:
  "The photo couldn't be saved right now. Please try again in a moment.",
 NETWORK_ERROR:
  "Can't reach the website server. Check that it is running and try again.",
 UPLOAD_FAILED: "The photo couldn't be uploaded. Please try again.",
 IMAGE_TOO_LARGE: "That photo is larger than 10 MB. Please pick a smaller photo.",
 UNSUPPORTED_IMAGE_TYPE:
  "That file isn't a supported photo. Use JPG, PNG, WebP, or an iPhone HEIC photo.",
 INVALID_IMAGE_FILE:
  "That file doesn't look like a valid photo. Please pick a different image.",
 EMPTY_IMAGE: "That photo file is empty. Please pick another one.",
 NO_FILE: "Choose a photo first, then upload.",
 NO_FILES: "Choose at least one photo first, then upload.",
 TOO_MANY_FILES: "You can upload up to 12 photos at a time.",
 LIMIT_FILE_SIZE: "Each photo must be 10 MB or smaller.",
 LIMIT_FILE_COUNT: "You can upload up to 12 photos at a time.",
 UNEXPECTED_FILE:
  "The photo couldn't be uploaded. Refresh the page and try again.",
 LAST_ADMIN_PROTECTION:
  "You can't remove the last approved admin. Make someone else an admin first.",
 SLUG_TAKEN:
  "That page web link is already used by another item. Try a different one.",
 OFF_DAY_CONFLICT: "An off day is already set for this date in this batch.",
 COHORT_EXISTS: "This department and batch already exists.",
 INVALID_DATE_RANGE: "The end date must be the same as or after the start date.",
 INVALID_TIME_RANGE: "The end time must be later than the start time.",
 INVALID_CR_USER: "Administrators can't be assigned as CR. Choose an approved student or CR account.",
 NO_SLOTS_TO_COPY: "That day has no classes to copy yet. Add a class first or pick another day.",
 REORDER_MISMATCH: "The list changed before your move was saved. Refresh and try again.",
 INVALID_REVIEW_STATE: "This item is no longer waiting for approval. Refresh the page.",
 DONATION_NOT_FOUND: "That donation record couldn't be found. Refresh the page and try again.",
 DONATIONS_DISABLED: "Donations are turned off right now. Please check back later.",
 DUPLICATE_TRANSACTION: "This Transaction ID has already been sent to the club team. If you need to correct something, please contact us.",
 ALREADY_MEMBER: "You're already a member of Career Club STEC. Open your student portal instead.",
 STUDENT_ID_TAKEN: "That Student ID is already linked to another account. Check the number or contact the club team.",
 RATE_LIMITED: "Too many requests. Please wait a few minutes and try again.",
 RESOURCE_NOT_FOUND: "That study resource couldn't be found. Refresh the page and try again.",
 RESOURCE_NOT_VISIBLE: "That study resource isn't available for your batch or department.",
 COHORT_NOT_FOUND: "That batch couldn't be found. Choose another batch and try again.",
 COHORT_REQUIRED: "Choose a batch before opening the CR panel.",
  CR_NO_BATCH: "Your CR account is not linked to a batch yet. Ask a club admin to assign your batch.",
  CR_NOT_ASSIGNED: "You are no longer the CR for this batch. Refresh the page or contact a club admin.",
  COHORT_FORBIDDEN: "You can only open your own batch.",
  COHORT_INACTIVE: "That Department and Batch is not active right now. Choose an active batch.",
  COHORT_UNCHANGED: "You are already assigned to this department and batch.",
  ADMIN_BATCH_LOCKED: "Admins change batches inside Batches & Departments in the Admin Panel.",
  CR_BATCH_LOCKED: "You are currently assigned as CR for your batch. Ask an Admin to change your CR assignment before switching batches.",
  TOP_RESULT_NOT_FOUND: "That top result could not be found. Refresh the page and try again.",
  MEMBER_NOT_FOUND: "That club leader could not be found. Refresh the page and try again.",
 EVENT_LOCKED: "Published or archived events can only be changed by an Admin.",
 RESOURCE_NOT_OWNED: "You can only change study links shared with your own batch.",
 STUDENT_NOT_IN_BATCH: "That student is not in your batch.",
 STUDENT_NOT_FOUND: "That student account could not be found. Refresh the page and try again.",
 ANNOUNCEMENT_NOT_FOUND: "That batch notice could not be found. Refresh the page and try again.",
 INVALID_DRIVE_URL:
  "Paste a Google Drive or Google Docs link that starts with https://drive.google.com or https://docs.google.com.",
 VALIDATION_ERROR: "Some details need fixing. Please check the form and try again.",
 CONFLICT: "That value is already used by another item. Try a different one.",
 NOT_FOUND: "We couldn't find that item. It may have already been removed.",
 UNAUTHORIZED: "Please sign in again to continue.",
 FORBIDDEN: "You don't have permission to do that. Ask a club admin for access.",
 AUTH_NOT_CONFIGURED: "Sign-in isn't set up yet. Ask the developer to finish setting up login.",
 DATABASE_NOT_CONNECTED: "The website data can't load right now. Ask the developer to check the database connection.",
 INVALID_ID: "That item couldn't be found. Refresh the page and try again.",
 REQUEST_FAILED: "Something went wrong. Please try again.",
};

export const API_BASE_URL = (
 process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000/api"
).replace(/\/+$/, "");

export class ApiRequestError extends Error {
 readonly status: number;
 readonly code: string;
 readonly details?: unknown;

 constructor(
  message: string,
  status = 0,
  code = "NETWORK_ERROR",
  details?: unknown,
 ) {
  super(message);
  this.name = "ApiRequestError";
  this.status = status;
  this.code = code;
  this.details = details;
 }
}

function resolveUrl(path: string): string {
 if (/^https?:\/\//i.test(path)) return path;
 return `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

async function toApiError(response: Response): Promise<ApiRequestError> {
 let payload: ApiErrorPayload | null = null;
 try {
  payload = (await response.json()) as ApiErrorPayload;
 } catch {
  payload = null;
 }

 const fallback =
  response.status === 401
   ? "Please sign in again to continue."
   : response.status === 403
    ? "You don't have permission to do that."
    : response.status === 404
     ? "We couldn't find that item. It may have been removed."
     : response.status === 503
      ? "This service isn't available right now. Please try again in a moment."
      : `Something went wrong (error ${response.status}). Please try again.`;

 const code = payload?.error || "REQUEST_FAILED";
 const friendly = SIMPLE_ERROR_MESSAGES[code];

 return new ApiRequestError(
  friendly ?? payload?.message ?? fallback,
  response.status,
  code,
  payload?.details,
 );
}

export async function apiFetch<T>(
 path: string,
 init: RequestInit = {},
): Promise<T> {
 const headers = new Headers(init.headers);
 const isFormData = typeof FormData !== "undefined" && init.body instanceof FormData;

 if (init.body !== undefined && !isFormData && !headers.has("Content-Type")) {
  headers.set("Content-Type", "application/json");
 }

 let response: Response;
 try {
  response = await fetch(resolveUrl(path), {
   ...init,
   headers,
   credentials: "include",
   cache: "no-store",
  });
 } catch {
  throw new ApiRequestError(
   "Can't reach the website server. Check that it is running and try again.",
   0,
   "NETWORK_ERROR",
  );
 }

 if (!response.ok) throw await toApiError(response);
 if (response.status === 204) return undefined as T;

 return (await response.json()) as T;
}

export const api = {
 get<T>(path: string): Promise<T> {
  return apiFetch<T>(path);
 },
 post<T>(path: string, body: unknown): Promise<T> {
  return apiFetch<T>(path, { method: "POST", body: JSON.stringify(body) });
 },
 put<T>(path: string, body: unknown): Promise<T> {
  return apiFetch<T>(path, { method: "PUT", body: JSON.stringify(body) });
 },
 patch<T>(path: string, body: unknown): Promise<T> {
  return apiFetch<T>(path, { method: "PATCH", body: JSON.stringify(body) });
 },
 del<T>(path: string): Promise<T> {
  return apiFetch<T>(path, { method: "DELETE" });
 },
};

/**
 * Multipart upload with real progress via XMLHttpRequest (fetch has no upload
 * progress). Sends the Better Auth session cookie with credentials.
 */
export function uploadWithProgress<T>(
 path: string,
 formData: FormData,
 onProgress?: (percent: number) => void,
 method: "POST" | "PATCH" = "POST",
): Promise<T> {
 return new Promise<T>((resolve, reject) => {
  const xhr = new XMLHttpRequest();
  xhr.open(method, resolveUrl(path));
  xhr.withCredentials = true;

  xhr.upload.onprogress = (event) => {
   if (event.lengthComputable && onProgress) {
    onProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)));
   }
  };

  xhr.onerror = () => {
   reject(
    new ApiRequestError(
     SIMPLE_ERROR_MESSAGES.NETWORK_ERROR ?? "Can't reach the website server. Check that it is running and try again.",
     0,
     "NETWORK_ERROR",
    ),
   );
  };

  xhr.onabort = () => {
   reject(new ApiRequestError("Upload cancelled.", 0, "ABORTED"));
  };

  xhr.onload = () => {
   let payload: unknown = null;
   try {
    payload = xhr.responseText ? JSON.parse(xhr.responseText) : null;
   } catch {
    payload = null;
   }

   if (xhr.status >= 200 && xhr.status < 300) {
    onProgress?.(100);
    resolve(payload as T);
    return;
   }

   const errorPayload = payload as ApiErrorPayload | null;
   const code = errorPayload?.error || "UPLOAD_FAILED";
   const friendly = SIMPLE_ERROR_MESSAGES[code];
   reject(
    new ApiRequestError(
     friendly ?? errorPayload?.message ?? `The upload didn't finish (error ${xhr.status}). Please try again.`,
     xhr.status,
     code,
     errorPayload?.details,
    ),
   );
  };

  xhr.send(formData);
 });
}

export function errorMessage(error: unknown): string {
 if (error instanceof ApiRequestError) {
  const friendly = SIMPLE_ERROR_MESSAGES[error.code];
  if (friendly) return friendly;
  if (error.message) return error.message;
 }
 if (error instanceof Error && error.message) return error.message;
 return "Something went wrong. Please try again.";
}
