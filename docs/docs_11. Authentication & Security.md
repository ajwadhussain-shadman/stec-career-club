# 11. Authentication & Security Architecture

**Auth Engine:** Better Auth (`v1.7.x` line) with `@better-auth/mongo-adapter`  
**Primary Sign-In:** Google OAuth 2.0 (personal Gmail permitted)  
**Topology:** Decoupled `backend/` (auth server + API) and `frontend/` (Next.js client)

---

## 1. Better Auth Hardening Checklist

1. **Installed in Both Folders:** `better-auth` present in both `backend/` and `frontend/`; `@better-auth/mongo-adapter` in `backend/` only.
2. **Minimal Server Bundle:** Import `betterAuth` from `better-auth/minimal` with MongoDB adapter passing both database instance and cached MongoClient (enables Atlas replica-set transactions).
3. **ESM & Express Handler Order:** `backend/` uses ES Modules. Mount Better Auth handler **before** any JSON body parser so OAuth callbacks and raw streams never hang.
4. **High-Entropy Secret:** `BETTER_AUTH_SECRET` must be ≥32 random characters; support zero-downtime rollover later via `BETTER_AUTH_SECRETS`.
5. **Client-Side Field Locking:** Configure `role`, `status`, `cohortId`, `studentId`, `isClubMember`, `approvedBy`, and `rejectedReason` as **non-writable from client input**. Prevent self-promotion even if a malicious user crafts raw POST/PATCH requests against Better Auth endpoints.
6. **Account Selection & Open Gmail Policy:** Set `prompt: "select_account"` (helpful on shared hostel/lab PCs). Do **not** set Workspace `hd` restrictions because STEC students use personal Gmail accounts.
7. **Admin Bootstrap Safety:** Only the exact verified email in `SEED_ADMIN_EMAIL` receives automatic `ADMIN` + `APPROVED` promotion on server bootstrap/sign-in. Never expose an unprotected "make me admin" API route.
8. **Type-Safe Client:** Configure additional-field inference on the Better Auth React client so role/status/cohort fields stay accurately typed without unsafe casts.
9. **Next.js 16+ Proxy Discipline:** If using Next.js 16+, use `proxy.ts` instead of `middleware.ts`. Cookie-existence checks are UX redirects only—never authorization boundaries.

---

## 2. Authorization & Threat Mitigations

| Threat | Mitigation |
| :--- | :--- |
| Privilege Escalation (Student → CR/Admin) | Locked Better Auth additional fields + `PATCH /api/me/profile` ignores privilege keys + only Admin endpoints modify `role` |
| Cross-Cohort Tampering (CR of Yarn editing Fabric) | Every `/api/cr/*` route compares `sessionUser.cohortId` with target document's `cohortId` on the server; returns `403` on mismatch |
| Pending User Data Scraping | Every `/api/portal/*` route rejects `PENDING`/`REJECTED` status with `403` before hitting routine/resource collections |
| Past-Question / Private-Note Leakage | `StudyResource` queries strictly inject server-derived `$or` visibility predicate (`ALL_STUDENTS`, own `DEPARTMENT`, own `COHORT`) |
| Last-Admin Lockout | Admin role endpoint blocks demoting/deleting the sole remaining `ADMIN` account |
| Cross-Origin CSRF / Unauthorized Sites | Explicit CORS allowlist (`FRONTEND_URL` with credentials) + matching Better Auth `trustedOrigins` |
| Spam / Abuse on Public Forms | Rate limiting on `/api/public/contact`, `/api/public/join`, and `/api/portal/resources/:id/report` |
| XSS via Blog Markdown or Event Bios | Sanitize all rendered Markdown / strip raw HTML tags and dangerous `javascript:` links before displaying |
| Malicious Links / Open Redirects via Drive URLs | Server-side strict URL allowlist: `https:` protocol ONLY, exact hostnames `drive.google.com` or `docs.google.com`, strict regex ID extraction |
| iframe Clickjacking / Over-Permissive Embeds | Render Drive previews with conservative `referrerPolicy` and explicit sandbox permissions matching Google preview requirements; keep fallback **Open in Drive** link using `rel="noopener noreferrer"` |
| Secret Leakage to Git or Browser | `.env` / `.env.local` gitignored; zero secrets in `NEXT_PUBLIC_*`; scrub MongoDB URIs & stack traces from HTTP error responses |

---

## 3. Cookie & Cross-Origin Security Notes

- Session cookies are HTTP-only and signed via `BETTER_AUTH_SECRET`.
- In production, enforce HTTPS (`Secure` cookies).
- **Avoid mismatched root domains** (e.g., `vercel.app` frontend calling `onrender.com` backend), which triggers Safari/Chrome cross-site cookie blocking. Use subdomains under the same root domain (with `COOKIE_DOMAIN`) OR route `/api/*` through a Next.js same-origin rewrite proxy.

---

## 4. Auditability & Incident Response

- Append an immutable `AuditLog` record for every sensitive event: CR promotion/demotion, cohort handover, student approve/reject/revoke, off-day mark/revert, routine delete, resource delete, membership approval, event publish/reject, and site settings change.
- **If a secret or collaborator account is compromised:**
  1. Revoke collaborator access on Atlas, Google Cloud, GitHub, and Hosting.
  2. Rotate `BETTER_AUTH_SECRET` (or roll via `BETTER_AUTH_SECRETS` to invalidate old sessions).
  3. Rotate `GOOGLE_CLIENT_SECRET` in Google Cloud Console.
  4. Rotate MongoDB database user password and update `MONGODB_URI`.
  5. Audit recent `AuditLog` records for unauthorized role changes or cohort edits.
