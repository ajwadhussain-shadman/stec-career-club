# 5. API Specification

**Backend Base URL (Dev):** `http://localhost:5000`  
**REST Prefix:** `/api`  
**Auth Prefix:** `/api/auth/*` (Express v4) or `/api/auth/*splat` (Express v5) — mounted **before** JSON body parser  
**Timezone Standard:** All dates use `YYYY-MM-DD` and times use `HH:mm` (24-hour) interpreted strictly in **`Asia/Dhaka` (UTC+6)**.

---

## 1. API Conventions

- **Response Envelope:** Reads return a resource payload plus pagination metadata where applicable; writes return the created/updated item or `{ success: true }`; errors return `{ error: "CODE", message, details? }`.
- **Standard Status Codes:** `200` OK · `201` Created · `400` Validation error / malformed ObjectId · `401` Unauthenticated · `403` Forbidden (wrong role or unapproved status) · `404` Not found · `409` Conflict (duplicate slug/cohort/off-day, last-admin protection) · `413` Image too large · `429` Rate limited · `503` Cloudinary/database unavailable.
- **Validation:** Every request body, query param, and path ID is validated with Zod on the server (unknown body fields rejected). Malformed MongoDB ObjectIds return `400`.
- **Pagination:** List endpoints accept `page` and `limit` (capped) and return `items` + `pagination: { page, limit, total, totalPages }`.
- **Auth Requirement Notation:**
  - `Public`: No session needed
  - `Auth`: Valid Better Auth session
  - `Admin`: Valid Better Auth session with `role === "ADMIN"` **and** `status === "APPROVED"` — enforced server-side on every `/api/admin/**` route
- **Admin guard order:** `requireAdmin` → `requireDatabase` on every admin router; authentication failures return `401`, non-admin/unapproved sessions return `403`. Every sensitive mutation writes an immutable `AuditLog` entry.
- **Content sanitization:** Markdown fields (`event.description`, `blog.contentMarkdown`) are sanitized before storage (raw HTML stripped, dangerous URL schemes neutralized). URLs are validated (`https`/`http` as appropriate) and unsafe schemes such as `javascript:` are rejected.
- **Uploads:** `/api/admin/**` image upload routes return `503 CLOUDINARY_NOT_CONFIGURED` before multer reads files when Cloudinary credentials are blank/placeholder. Allowed formats JPG/JPEG/PNG/WebP/HEIC/HEIF, max 10 MB, verified by magic bytes + MIME + extension. See `docs_13. Integrations.md`.
- **Study resources:** Strictly Google Drive/Docs links (`https://drive.google.com`, `https://docs.google.com`); `http`, shorteners and other hosts return `400 INVALID_DRIVE_URL`. No PDF/file uploads.

---

## 2. Authentication & Session Endpoints

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| ALL | `/api/auth/*` | Public/Auth | Better Auth handler (Google OAuth start, `/callback/google`, session lookup, sign out) |
| GET | `/api/health` | Public | Server liveness + MongoDB connection status summary (never leaks secrets or URI) |
| GET | `/api/me` | Auth | Returns verified user profile (`id`, `name`, `email`, `image`, `role`, `status`, `cohortId`, `studentId`, `department`, `batchLabel`, `phone`, `isClubMember`, `rejectedReason`) |

---

## 3. Public Website Endpoints (`/api/public/*`)

All public endpoints read only active/published records and require the database (`503` if disconnected).

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| GET | `/api/public/home` | Public | Aggregated homepage payload: settings, active media, published public events/programmes, single featured spotlight, latest blog posts, active partners. Events are serialized in the legacy homepage shape (`startAt`, `endAt`, `status: upcoming\|ongoing\|past`). |
| GET | `/api/public/settings` | Public | Public singleton `SiteContent` (hero copy, announcement, about/campus/programmes, editorial sections, storyDeck, wings, pipeline, highlights, socials/socialLinks, contact, footer tagline, disambiguation, foundingDate). Membership fee fields are retired; donation settings live under `/api/public/donations/config`. Legacy alias: `/api/public/site-content`. |
| GET | `/api/public/media` | Public | Active `MediaAsset` items ordered by `order`; optional `?section=banner\|campus\|gallery`. Each item includes delivery variants `urls: { banner, card, portrait, thumb }`. |
| GET | `/api/public/events` | Public | `PUBLISHED` + `PUBLIC` events/programmes sorted by `order`, `date`, `startTime`; optional `?type=event\|program` (`400` otherwise). Legacy-shaped cards with schedule `status`. |
| GET | `/api/public/events/:slug` | Public | Single `PUBLISHED` + `PUBLIC` event/programme detail; `404` for draft/archived/pending or `STUDENTS_ONLY`. |
| GET | `/api/public/leadership` | Public | Active `CommitteeMember` records ordered by `displayOrder`; optional `?group=ADVISOR\|EXECUTIVE\|FOUNDER`; 4:5 portrait object or `null` (`PHOTO PENDING · 4:5`). |
| GET | `/api/public/partners` | Public | Active `PartnerOrg` records ordered by `displayOrder`. |
| GET | `/api/public/blog` | Public | `PUBLISHED` blog posts newest first (sanitized Markdown); optional `?category=...`. |
| GET | `/api/public/blog/:slug` | Public | Single `PUBLISHED` blog post; `404` for drafts. |
| GET | `/api/public/announcements` | Public | Active non-expired `PUBLIC` announcements (urgent first / newest first). |
| POST | `/api/public/contact` | Public | Creates a `ContactMessage` (`name`, `email`, `subject?`, `message`); returns `201 { success, id }`. |
| POST | `/api/public/join` | Auth (signed-in Google user; rate-limited) | New-member sign-up/onboarding. Strict body accepts only `department`, `batchLabel`, `studentId`, optional `phone`; rejects `role`, `status`, or `isClubMember` from the body. Forces `role: STUDENT`, `status: PENDING`, `isClubMember: false`, trims/uppercases `studentId`, and rejects approved accounts with `409 ALREADY_MEMBER`. |
| GET | `/api/public/donations/config` | Public | Public Donate page config: `donationsEnabled`, `pageTitle`, `pageIntro`, `suggestedAmounts`, and active `paymentMethods` sorted by `order`. Payment methods default to `[]`; never returns donor records, emails, phones, or Transaction IDs. |
| POST | `/api/public/donations` | Public (rate-limited; optional linked session) | Creates a `PENDING` `DonationRecord` with validated donor name, type, optional contact, positive BDT `amount`, selected active payment method, required unique `transactionId`, and optional note. Rejects disabled donations (`403 DONATIONS_DISABLED`) and duplicate Transaction IDs (`409 DUPLICATE_TRANSACTION`). `status` is always forced to `PENDING`; `userId` is attached only from a valid session, never from the body. Returns `201 { success, id, status }`. |

---

## 4. Student Portal Endpoints (`Approved` Required)

All queries derive `cohortId` and `department` **strictly from the authenticated user's database record** (Admins may optionally pass `?cohortId=` to preview any cohort). Student-facing schedule data comes only from confirmed `DailySchedule` documents; a missing date returns `status: NOT_CONFIRMED` with empty classes even if saved template `RoutineSlot` rows exist.

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| GET | `/api/portal/overview` | Approved | Profile/cohort hub plus `today` (`date`, `dayName`, `status`, `classes`, `events`, `offDayReason`, `generalNote`, `publishedAt`, `updatedByName`) and `tomorrow` (same daily shape), `hasGenericRoutine`, notices and events |
| GET | `/api/portal/routine` | Approved | Accepts `?weekStart=` (Saturday `YYYY-MM-DD`) or `?date=`; returns 7-day `days` of confirmed/off-day/not-confirmed actual states, explicit `today` and `tomorrow` objects, and `genericRoutine` (`image`, `driveUrl`, `driveLink`, `label`, `note`, `updatedAt`) — never auto-populates template slots |
| GET | `/api/portal/resources` | Approved | Drive resources filtered by `kind`, `department`, `levelTerm`, `courseCode`, `examType`, `examYear`, `search`; server enforces visibility `$or` (`ALL_STUDENTS`, matching `DEPARTMENT`, matching `COHORT`) |
| GET | `/api/portal/resources/:id` | Approved | Single resource with parsed `embedUrl`, `openUrl`, `downloadUrl` after visibility re-check |
| POST | `/api/portal/resources/:id/report-broken` | Approved | Increments `brokenReportCount` and flags `needsCheck = true` |

---

## 5. CR Workspace Endpoints (`CR` Own Cohort or `Admin`, Admin may pass `?cohortId=`)

CR routes are locked to the CR's own batch from MongoDB; tampered `cohortId` values are ignored for CRs and cross-batch reads/writes return `403`/`404`. Admins use the same routes with `?cohortId=` or the `/api/admin/routines/:cohortId/*` mirrors. All writes write immutable `AuditLog` entries.

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| GET | `/api/cr/overview` | Batch overview with `today` and `tomorrow` confirmed daily states (never unconfirmed template slots) plus pending counts |
| GET / PUT / DELETE | `/api/cr/routine/day?date=YYYY-MM-DD` | Read one date's `NOT_CONFIRMED \| CONFIRMED \| OFF_DAY` state + 7-day status strip; `PUT` saves/publishes `CONFIRMED` classes or `OFF_DAY`; `DELETE` resets to `NOT_CONFIRMED` |
| POST | `/api/cr/routine/day/copy` | Copy draft classes from another confirmed date (`source: "date"`, `sourceDate`) or saved template slots (`source: "template"`, `dayOfWeek`) into `targetDate` without cross-batch access |
| GET / PATCH | `/api/cr/routine/generic` | Read or update official routine reference `label`, `note`, and optional strict Google Drive `driveUrl` (rejects non-Drive HTTPS with `400 INVALID_DRIVE_URL`) |
| POST / DELETE | `/api/cr/routine/generic/image` | Upload/replace/delete official routine photo in Cloudinary `routines` (10 MB, JPG/PNG/WebP/HEIC/HEIF; old asset destroyed, orphan rollback on DB failure) |
| GET / POST / PATCH / DELETE | `/api/cr/routine/slots*` | Optional saved template class slots only (`/slots`, `/slots/copy-day`, `/slots/:id`); never shown to students automatically |

---

## 6. Super Admin Console Endpoints (`/api/admin/*`, `Admin` Only)

All endpoints below require `role === "ADMIN"` and `status === "APPROVED"`; authenticated non-admins receive `403`, anonymous requests `401`.

### 6.1 Overview, Site Content, Audit Logs & Seed
| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| GET | `/api/admin/overview` | KPI totals (`totalUsers`, `pendingStudents` = new sign-ups waiting, `activeCohorts`, `pendingDonations`, `pendingEventProposals`, `flaggedDriveLinks`, `activeMediaAssets`) + latest audit entries |
| GET / PUT | `/api/admin/content` | Read/update the `SiteContent` singleton (strict Zod schema; includes hero, announcement, about/campus/programmes, storyDeck, wings, pipeline, highlights, contact, socials/socialLinks, footer, disambiguation, foundingDate). Membership fee fields are removed; donation settings are under `/api/admin/donations/config`. |
| GET | `/api/admin/audit-logs` | Read-only paginated audit trail; filters `actorId`, `cohortId`, `action` (case-insensitive substring), `fromDate`, `toDate`, `page`, `limit` (`400` invalid dates) |
| POST | `/api/admin/seed/baseline` | Idempotent baseline seed: upserts 8 cohorts (4 departments × batches 1–2), 7 PRD-derived events, 3 verified partners; re-run creates 0 duplicates and writes audit log |

### 6.2 Cohorts & Users
| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| GET | `/api/admin/cohorts` | List all cohorts with resolved `crUser` summary |
| POST | `/api/admin/cohorts` | Create cohort (`department`, `batchNumber`, `batchLabel`, `session`, `activeLevelTerm`, `isActive`); duplicate `(department, batchNumber)` → `409 COHORT_EXISTS` |
| PATCH | `/api/admin/cohorts/:id` | Update `batchLabel`/`session`/`activeLevelTerm`/`isActive` and/or atomically hand over `crUserId` (null revokes CR). Old CR → `STUDENT`, new approved non-admin user → `CR` bound to cohort; rejects `ADMIN` or non-`APPROVED` candidates (`400`); preserves routines/overrides/resources/approvals |
| GET | `/api/admin/users` | Searchable/filterable account directory (`search`, `role`, `status`, `department`, `batch`, `isClubMember`, `page`, `limit`) with cohort summary and requested `department`/`batchLabel`/`phone` |
| PATCH | `/api/admin/users/:id` | Update `role`, `status`, `cohortId`, `rejectedReason`; `isClubMember` is kept for compatibility but computed automatically as `status === "APPROVED"` (approving a new student makes them a club member). CR promotion syncs/clears cohort pointers; refuses demoting/rejecting the last approved ADMIN (`409 LAST_ADMIN_PROTECTION`) |

### 6.3 Donations, Legacy Memberships, Contact Inbox & Events/Programmes
| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| GET / PUT | `/api/admin/donations/config` | Read/update singleton `DonationConfig` (`donationsEnabled`, `pageTitle`, `pageIntro`, `suggestedAmounts`, `paymentMethods[]` with labels/types/account details/instructions/active flags/order). Payment methods default to `[]`; updates log `DONATION_CONFIG_UPDATED`. |
| GET | `/api/admin/donations` | Paginated `DonationRecord` list (`status` filter, search by donor name or Transaction ID) + global summary `{ verifiedTotalBdt, verifiedCount, pendingCount }` |
| PATCH | `/api/admin/donations/:id` | Mark a `PENDING` donation `VERIFIED` (Confirmed) or `REJECTED` (Not Matched) with optional `adminNote`; records `verifiedBy`/`verifiedAt` and logs immutable `AuditLog` action (`DONATION_VERIFIED`/`DONATION_REJECTED`). Already-reviewed records return `409 INVALID_REVIEW_STATE`. |
| GET | `/api/admin/memberships` | Legacy archive only: paginated old `MembershipApplication` records filtered by `status`, `search`. No new records are created by `/join`. |
| PATCH | `/api/admin/memberships/:id` | Legacy archive review (`status: APPROVED\|REJECTED`, optional `reviewNote`); retained only for historical data. |
| GET | `/api/admin/contact-messages` | Paginated inbox filtered by `isRead`, `isHandled`, `search` |
| PATCH | `/api/admin/contact-messages/:id` | Update `isRead` / `isHandled`; sets `handledBy` to acting admin |
| GET | `/api/admin/events` | List all events/programmes; optional `status`, `type` filters |
| POST | `/api/admin/events` | Create event/programme (`title`, optional `slug`, `type`, `category`, `status`, `visibility`, `date` `YYYY-MM-DD`, optional `endDate`, `startTime`/`endTime` zero-padded `HH:mm`, `venue`, `shortSummary`, sanitized `description`, speaker fields, `collaborators`, `registrationUrl`, `registrationDeadline`, `order`, `isFeaturedOnHome`, `featuredBadge`); duplicate explicit slug → `409 SLUG_TAKEN`; featuring un-features others; schedule validation (`endDate >= date`, `endTime > startTime`) |
| PATCH | `/api/admin/events/reorder` | Reorder events; `{ orderedIds }` must match current set exactly (`400 REORDER_MISMATCH`) |
| PATCH | `/api/admin/events/:id` | Update event fields with same schedule/slug validation |
| PATCH | `/api/admin/events/:id/review` | Review a `PENDING_ADMIN` CR proposal: `{ decision: "approve"\|"reject", note? }` → `PUBLISHED` or `ARCHIVED` (`400` unless currently pending); records `approvedBy` |
| PATCH | `/api/admin/events/:id/feature` | Toggle/set single homepage spotlight: `{ isFeaturedOnHome, featuredBadge? }` |
| POST | `/api/admin/events/:id/cover` | Multipart `image` (+ optional `altText`) → Cloudinary `events`/`programs`; replaces and destroys previous cover |
| DELETE | `/api/admin/events/:id/cover` | Remove cover image and destroy its Cloudinary asset |
| POST | `/api/admin/events/:id/gallery` | Multipart up to 12 `images` (+ optional captions/alt) → gallery, ordered; cleans up partial uploads on failure |
| PATCH | `/api/admin/events/:id/gallery/reorder` | Reorder gallery images |
| PATCH | `/api/admin/events/:id/gallery/:imageId` | Update gallery image caption/altText |
| DELETE | `/api/admin/events/:id/gallery/:imageId` | Remove gallery image and destroy its Cloudinary asset |
| DELETE | `/api/admin/events/:id` | Delete event/programme and destroy its Cloudinary cover/gallery assets |

### 6.4 Media Manager
| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| GET | `/api/admin/media` | List media assets (optional `?section=banner\|campus\|gallery`) with admin delivery URLs |
| POST | `/api/admin/media` | Bulk upload 1–12 `images` (multipart) + metadata `section`, optional `title`, `description`, `altText`, `isActive`; Cloudinary folder mapped from section; partial failure cleans up uploaded assets and DB docs |
| PATCH | `/api/admin/media/reorder` | Reorder one section: `{ section, orderedIds }` must match exactly |
| PATCH | `/api/admin/media/:id/replace` | Multipart `image` (+ optional `altText`); uploads new asset, saves to DB, destroys old asset; cleans up new asset if DB save fails |
| PATCH | `/api/admin/media/:id` | Update metadata (`title`, `description`, `altText`, `isActive`) |
| DELETE | `/api/admin/media/:id` | Delete DB doc and destroy Cloudinary asset (`assetDeleted` reports cleanup success) |

### 6.5 Leadership, Blog, Announcements & Partners
| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| GET / POST | `/api/admin/leadership` | List or create leadership members (`name`, `group`, `roleTitle`, `wing`, `department`, `batchLabel`, `bio`, `linkedinUrl`, `email`, `tenureLabel`, `isActive`) |
| PATCH | `/api/admin/leadership/reorder` | Reorder leadership (`orderedIds`) |
| PATCH / DELETE | `/api/admin/leadership/:id` | Update or delete member (delete destroys portrait) |
| POST / DELETE | `/api/admin/leadership/:id/photo` | Upload 4:5 portrait (multipart `image`, optional `altText`, Cloudinary `leadership`) or remove it; replace destroys old asset |
| GET / POST | `/api/admin/blog` | List or create blog posts (`title`, optional `slug`, `category`, `excerpt`, sanitized `contentMarkdown`, `authorName`, `authorRole`, `status`, `publishedAt?`); publishing auto-sets `publishedAt`; duplicate slug → `409 SLUG_TAKEN` |
| PATCH / DELETE | `/api/admin/blog/:id` | Update or delete post (delete destroys cover; DRAFT hidden publicly) |
| POST / DELETE | `/api/admin/blog/:id/cover` | Upload cover image (Cloudinary `blog`) or remove it; replace destroys old asset |
| GET / POST | `/api/admin/announcements` | List or create notices (`title`, `body`, `scope: COHORT\|ALL_STUDENTS\|PUBLIC`, `cohortId` required when `COHORT`, `priority`, optional `expiresAt`) |
| PATCH / DELETE | `/api/admin/announcements/:id` | Update or delete announcement |
| GET / POST | `/api/admin/partners` | List or create partner organizations (`name`, `type: CLUB\|ASSOCIATION\|CORPORATE\|MOU`, `websiteUrl`, `description`, `isActive`) |
| PATCH | `/api/admin/partners/reorder` | Reorder partners (`orderedIds`) |
| PATCH / DELETE | `/api/admin/partners/:id` | Update or delete partner (delete destroys logo) |
| POST / DELETE | `/api/admin/partners/:id/logo` | Upload partner logo (Cloudinary `partners`, thumb 400 delivery) or remove it; replace destroys old asset |

### 6.6 Daily Class Schedules & Official Reference Routine
| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| GET | `/api/admin/routines/:cohortId` | Cohort bundle: `{ cohort, slots (optional template slots), overrides (legacy archive) }` |
| GET / PUT / DELETE | `/api/admin/routines/:cohortId/day?date=YYYY-MM-DD` | Read/save-publish/reset a date's `DailySchedule` (`CONFIRMED` classes or `OFF_DAY` with optional reason; missing = `NOT_CONFIRMED` with empty classes) |
| POST | `/api/admin/routines/:cohortId/day/copy` | Copy draft classes from another confirmed date or saved template slots into `targetDate` (never cross-batch) |
| GET / PATCH | `/api/admin/routines/:cohortId/generic` | Read/update official routine reference `label`, `note`, and optional Drive PDF `driveUrl` (strict HTTPS `drive.google.com`/`docs.google.com`, preserves `resourcekey`) |
| POST / DELETE | `/api/admin/routines/:cohortId/generic/image` | Upload/replace/delete official routine photo in Cloudinary `${CLOUDINARY_FOLDER}/routines`; high-resolution delivery `f_auto/q_auto/c_limit,w_2000`; old asset destroyed, orphan rollback |
| POST / PATCH / DELETE | `/api/admin/routines/:cohortId/slots*` | Optional saved template class slots (`/slots`, `/slots/copy-day`, `/slots/:slotId`) only for pre-filling drafts — not shown to students automatically |

### 6.7 Drive-Only Study Resources
| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| GET | `/api/admin/resources` | Paginated resources; filters `kind`, `department`, `needsCheck`, `search`; flagged Fix Link items sort first |
| POST | `/api/admin/resources` | Create NOTE/QUESTION record from validated Drive/Docs URL + metadata; backend parses `driveType`, `driveId`, `resourceKey`, `embedUrl`, `openUrl`, `downloadUrl` |
| PATCH | `/api/admin/resources/:id` | Update metadata/visibility/URL; changing `driveUrl` resets `needsCheck = false` & `brokenReportCount = 0` |
| DELETE | `/api/admin/resources/:id` | Delete link record only (nothing removed from Google Drive) |
