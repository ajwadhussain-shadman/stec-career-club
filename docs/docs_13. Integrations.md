# 13. External Integrations Specification

Every external service, library integration, and deferred future connector for Career Club STEC (CCS).

---

## 1. Google OAuth 2.0 (via Better Auth)
- **Purpose:** Primary student, CR, and admin sign-in.
- **Scopes:** Basic identity (`openid`, `email`, `profile`) — no sensitive Drive/Gmail OAuth permissions requested from students.
- **Domain Policy:** Open to all Google accounts (personal `@gmail.com`); no Workspace `hd` lock.
- **UX Policy:** `select_account` prompt enabled so shared hostel/lab devices don't auto-login the wrong student.
- **Callback Target:** Always registered on the **backend** (`/api/auth/callback/google`).

---

## 2. MongoDB Atlas
- **Purpose:** Primary persistence for Better Auth collections + all CCS domain collections.
- **Connection Pattern:** Cached singleton Mongoose connection; native MongoClient extracted and shared with `@better-auth/mongo-adapter` (transactions enabled on Atlas replica sets).
- **Tier:** Free M0 (512 MB storage, 3-node replica set, 500 max connections, 100 ops/sec, 10 GB/week transfer, 30-day idle pause).
- **Region Choice:** Closest low-latency AWS region to Bangladesh (e.g., Singapore `ap-southeast-1`).

---

## 3. Google Drive & Google Docs Links (Study Resources Only)
Zero OAuth, zero API keys, zero storage buckets—pure validated URL parsing & iframe embedding.

| Input URL Pattern | Detected Type | Inline Embed Strategy | Download / Export Behavior | Fallback Link |
| :--- | :--- | :--- | :--- | :--- |
| `drive.google.com/file/d/{id}/...` or `/open?id={id}` or `/uc?id={id}` | `FILE` | `/file/d/{id}/preview` (preserves `?resourcekey=`) | Direct download link (`/uc?export=download&id={id}`) | View on Drive |
| `drive.google.com/drive/folders/{id}` (optional `/u/N/`) | `FOLDER` | `/embeddedfolderview?id={id}#list` or `#grid` toggle (preserves `resourcekey`) | None (multi-file folder) | Open Folder in Drive |
| `docs.google.com/document/d/{id}/...` | `DOC` | `/document/d/{id}/preview?embedded=true` | Export as PDF (`/export?format=pdf`) | Open Doc |
| `docs.google.com/presentation/d/{id}/...` | `SLIDES` | `/presentation/d/{id}/embed` | Export as PDF (`/export?format=pdf`) | Open Slides |
| `docs.google.com/spreadsheets/d/{id}/...` | `SHEET` | No default iframe (sheets require manual web-publish) | Export as XLSX (`/export?format=xlsx`) | Open Sheet directly |

### Operational Rules for Drive Links
- Accept **HTTPS only** from exact hostnames `drive.google.com` or `docs.google.com`; reject `http`, URL shorteners, and every other host.
- The backend parses and stores `driveType`, `driveId`, optional `resourceKey`, plus derived `embedUrl`, `openUrl`, and `downloadUrl`. No PDF/file upload or Cloudinary storage is used for Lecture Notes or Previous Exam Questions.
- Show CR/Admin reminder: *"Set Drive sharing to 'Anyone with the link → Viewer'."*
- Recommend leading-zero filenames inside folders (`01_`, `02_`, `10_`) so alphabetical sorting matches page order.
- Always render an **Open in Drive** external button beside every preview modal (crucial for mobile browsers and users logged into multiple Google accounts).
- Wire **Report Access Issue** to increment `brokenReportCount` and flag `needsCheck: true`; the `/admin/resources` **Fix Link** queue sorts flagged links first. Saving a changed `driveUrl` resets `needsCheck: false` and `brokenReportCount: 0`.

---

## 4. Cloudinary (Club & Public Website Imagery)
- **Purpose:** Store CMS-managed public/club images only (banners, campus, gallery, events/programmes, leadership portraits, blog covers, partner logos). The logo at `frontend/public/images/logo.jpeg` is the sole static public image.
- **Credentials:** Server-side only in `backend/.env`: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, plus optional root `CLOUDINARY_FOLDER` (default `ccs-stec`). No Cloudinary SDK or secrets exist in the frontend.
- **Upload Validation:** Multer memory storage with 10 MB per-file limit (max 12 files per bulk upload). Accepted extensions/MIME types are JPG, JPEG, PNG, WebP, HEIC, HEIF; magic bytes must agree with extension and declared MIME. Partially completed multi-file uploads and newly uploaded `publicId`s are cleaned up if a later upload or DB save fails.
- **Folders:** `CLOUDINARY_FOLDER/<subfolder>` where subfolder is `banners`, `campus`, `gallery`, `events`, `programs`, `leadership`, `blog`, or `partners` (mapped from CMS section/event type).
- **Delivery URLs:** Slash-separated delivery-time transforms only (never incoming upload transforms): `f_auto/q_auto/c_limit,w_<width>/...`. Width caps: `banner` 1600, `card` 1000, `portrait` 800 (4:5 portraits), `thumb` 400. The backend returns `urls: { banner, card, portrait, thumb }` alongside the raw `url` and `publicId`.
- **Lifecycle:** Replacing or deleting an image destroys the previous Cloudinary asset (`uploader.destroy`, `invalidate: true`). Every upload/replace/delete/reorder is written to `AuditLog`.
- **Failure Mode:** Blank or placeholder credentials never crash startup; upload endpoints return `503 CLOUDINARY_NOT_CONFIGURED` before multer reads the request, and the admin UI shows the configuration error. `CLOUDINARY_API_SECRET` is never logged, serialized, or returned to clients.
- **Frontend Rendering:** Images render from API-returned Cloudinary URLs; `frontend/next.config.ts` permits `https://res.cloudinary.com` in `images.remotePatterns`.

---

## 5. Google Fonts (`Instrument Sans` + `Inter`)
- Load through Next.js optimized font loader (self-hosted at build time for zero external layout shift and fast hostel Wi-Fi loading).
- **Instrument Sans:** Variable weight `400–700`, width axis `75–100`, italic support, enable tabular figures (`tnum`) where numbers appear in headings/counters.
- **Inter:** UI copy, buttons, forms, navigation, and dense 7-day student timetable columns (`tnum` enabled).

---

## 6. Motion & Carousel Libraries
- **Motion for React** (`motion` package, imported from `motion/react`): Spring tab underlines, staggered one-after-one reveals (played once), shared-element card expansion, cinema-contrast blur modal & lightbox exit choreography (`AnimatePresence`), global reduced-motion support.
- **Embla Carousel** (`embla-carousel-react` + `embla-carousel-fade` + `embla-carousel-autoplay`): Lightweight unstyled slideshows for Homepage Hero, Leaders carousel, and Photo Gallery with touch swipe, pause-on-hover/focus, and ARIA keyboard support.

---

## 7. WhatsApp & Messenger Clipboard Share (No API Required)
- Generates clean formatted plain-text routines for Tomorrow/Today directly in the browser clipboard for instant pasting into STEC batch WhatsApp/Messenger groups.
- Includes College/Cohort Header, `Asia/Dhaka` Day + Date, Level/Term, numbered class lines (time, course, room, type) or explicit Off-Day reason, and short footer link back to the portal.

---

## 8. Optional / Deferred Future Integrations (Phase 2+)
- **Email Service (Resend or SMTP):** Approval confirmations, URGENT off-day alerts, contact-form forwarding.
- **Calendar Export (`.ics`):** Add-to-Google/Apple-Calendar button on campus seminars and exam dates.
- **PWA Manifest + Service Worker:** Installable mobile app with cached last-fetched routine for spotty hostel connections.
- **Public Verification QR / Certificate IDs:** Event participation certificate checker.
- **Direct PDF/file uploads:** Still excluded for Lecture Notes and Previous Exam Questions — those remain Google Drive/Docs links only. Cloudinary is used only for club/public imagery.
