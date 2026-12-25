# 15. Debugging & Troubleshooting Playbook

Fast **symptom → likely cause → fix** reference tailored specifically to CCS's split-folder Express ESM + Next.js + MongoDB Atlas + Better Auth + Drive-only stack.

---

## 1. Authentication & Cookie Issues

| Symptom | Most Likely Cause | Fix |
| :--- | :--- | :--- |
| Google Sign-In fails with `redirect_uri_mismatch` | Redirect URI in Google Cloud Console points to frontend (`:3000`) instead of backend (`:5000`), or protocol/trailing slash differs from `BETTER_AUTH_URL` | Register exact `http://localhost:5000/api/auth/callback/google` (and exact HTTPS prod backend URL) in Google Cloud Console; verify `BETTER_AUTH_URL` matches character-for-character |
| Login succeeds, then user immediately appears logged out | Missing CORS `credentials`, frontend fetch omits credentials, missing `FRONTEND_URL` in `trustedOrigins`, or cross-root-domain prod cookies blocked (e.g., `vercel.app` ↔ `onrender.com`) | Enable credentials on both CORS and frontend auth client; add exact frontend origin to `trustedOrigins`; in prod use same-root subdomains or Next.js `/api/*` rewrite proxy |
| OAuth/auth POST requests hang or return `400`/empty body | Better Auth handler mounted **after** `express.json()` or wrong Express catch-all pattern | Move Better Auth mount **above** all body-parsing middleware; confirm Express v4 uses `/api/auth/*` and Express v5 uses `/api/auth/*splat` |
| `SEED_ADMIN_EMAIL` user lands as `STUDENT` / `PENDING` | Email case mismatch, bootstrap only ran on signup not existing record, or stale browser session cache | Normalize emails to lowercase trimmed before comparing; re-run bootstrap check when existing unprivileged record signs in; sign out and back in to refresh session |
| Frontend TypeScript complains `role` / `status` / `cohortId` missing on `session.user` | Client missing additional-field type inference plugin | Wire additional-field inference in `frontend/src/lib/auth-client.ts` matching server `auth.ts` field definitions |
| Other students get "Access blocked: app has not completed Google verification / Test users only" | Google OAuth Consent Screen still in **Testing** mode | Switch OAuth Consent Screen publishing status to **In Production** (basic profile scopes need no restricted review) |
| Next.js 16 throws middleware warning or bypass error | Using deprecated `middleware.ts` instead of `proxy.ts`, or relying on cookie-presence check alone | Rename to `proxy.ts` exporting `proxy()`, and always re-verify full sessions on protected API routes/server fetches |

---

## 2. Backend, ESM & MongoDB Issues

| Symptom | Most Likely Cause | Fix |
| :--- | :--- | :--- |
| `ERR_MODULE_NOT_FOUND` or `require is not defined` in `backend/` | Better Auth requires ESM, or relative TS imports lack `.js` extension expected by Node ESM config | Keep `"type": "module"` in `backend/package.json` and align `tsconfig.json` module resolution + dev runner |
| Atlas connection timeout on local startup | Current hostel/home IP not allowlisted in Atlas Network Access, or special chars in DB password not URL-encoded | Add current IP in Atlas Network Access; URL-encode special characters in `MONGODB_URI` password |
| Transaction errors when testing against local MongoDB | Local standalone MongoDB has no replica set, while `client` option enables transactions | Either test against Atlas Free M0 (replica set built-in) or disable adapter transactions locally only |
| Server exits immediately before you finish adding `.env` keys | Startup env validator crashes instead of logging missing keys during Phase 0 scaffold | Guard startup env checks cleanly with clear missing-key warnings during local dev; enforce strict fail-fast in `NODE_ENV=production` |
| Atlas M0 appears unreachable after long break | M0 free clusters auto-pause after 30 days of zero connections | Resume cluster inside MongoDB Atlas dashboard (takes a couple of minutes) |

---

## 3. Scheduling & Timezone Issues

| Symptom | Most Likely Cause | Fix |
| :--- | :--- | :--- |
| Thursday night shows wrong "Tomorrow" day or rolls over at 6:00 AM Bangladesh time | Date calculated in server UTC instead of **`Asia/Dhaka` (UTC+6)** | Use explicit `Asia/Dhaka` timezone conversion everywhere before extracting `YYYY-MM-DD` or weekday index; double-check `TZ=Asia/Dhaka` |
| Friday or Saturday disappears or jumps to Sunday | Accidental weekend-skip logic copied from generic school templates | Remove any day-skipping conditional; confirm `DAYS` enum includes all 7 equal values (`SAT`–`FRI`) |
| Extra class or cancelled slot appears on wrong date | Mixing ISO UTC timestamp strings with local calendar dates | Store override dates strictly as `YYYY-MM-DD` strings interpreted in `Asia/Dhaka` |
| Routine slots appear unsorted (`14:00` before `08:30` or `9:00` after `10:00`) | Missing leading zero on single-digit hour (`9:00` vs `09:00`) | Zero-pad all `HH:mm` strings via Zod validation before saving |

---

## 4. Google Drive Embed & Link Issues

| Symptom | Most Likely Cause | Fix |
| :--- | :--- | :--- |
| Preview modal shows "You need access" or blank box | Drive file/folder sharing left on **Restricted**, or viewer logged into blocked Google session | Ask CR to set sharing to **"Anyone with the link → Viewer"**; students can tap **Open in Drive** fallback |
| Folder images sort as `1, 10, 11, 2` | Drive sorts strings alphabetically | Instruct CRs to rename files with leading zeros (`01_`, `02_`, `10_`) |
| Google Sheet renders blank or refuses framing | Standard Sheet `/view` URLs do not support iframe embed | Intentional behavior: treat `SHEET` as `embedUrl = null`, displaying crisp **Open in Drive** + `.xlsx` export button |
| Old shared Drive file fails to preview despite "Anyone with link" | Missing `resourcekey` query parameter stripped during save | Ensure backend URL parser preserves `?resourcekey=...` and appends it to `embedUrl` / `openUrl` |
| Student reports broken link but CR misses it | `needsCheck: true` items buried on page 3 | Sort `needsCheck: true` items to top of CR/Admin resource tables and show count badge on CR dashboard |

---

## 5. Design, Motion & Mobile Issues

| Symptom | Most Likely Cause | Fix |
| :--- | :--- | :--- |
| Cinema-blur modal stutters badly on budget Android phones | Animating CSS `backdrop-filter: blur(0px → 14px)` frame-by-frame | Keep blur radius **constant** on the scrim layer and animate **opacity (`0 → 1`)** only |
| Modal still lets background page scroll on mobile Safari/Android | Missing body scroll lock while modal/lightbox is open | Lock body overflow cleanly on mount and restore immediately on unmount/close |
| Numbers jump horizontally as live clock ticks or counters shift | Missing tabular numeral setting | Enable OpenType `tnum` on `Instrument Sans` counters and `Inter` timetable/clock text |
| Page falls back to Arial/system sans instead of `Instrument Sans` / `Inter` | Font CSS variable not attached to root layout or not mapped in Tailwind config | Attach both font variables on the root element and bind display/body font utilities explicitly |
| Carousel swipes conflict with page vertical scrolling on phones | Drag axis misconfigured or missing Embla touch options | Keep Embla horizontal axis clean so vertical touch-scroll passes through smoothly |
| Hero/About slideshow auto-advances while user is reading | Missing hover/focus pause handlers | Pause autoplay on pointer enter and keyboard focus within; disable entirely under `prefers-reduced-motion` |

---

## 6. Fast Triage Checklist Before Asking OpenCode to Fix a Bug
1. Capture the exact **browser console error**, **Network status code + response body**, and **backend terminal line**.
2. Confirm both `.env` / `.env.local` match current URLs and ports (`3000` vs `5000`).
3. Test the failing route with a different role account (e.g., Admin vs CR vs Student) to separate UI bugs from `403` RBAC guards.
4. Paste **only the single failing symptom + exact error** into OpenCode and ask it not to touch unrelated files.
