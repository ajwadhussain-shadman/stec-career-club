# 10. Feature Development Specifications

Detailed behavioral specs and acceptance criteria for every functional module.

---

## 1. Public Editorial Website & STEC Identity
- **Acceptance Criteria:**
  - All copy accurately reflects Sylhet Textile Engineering College (`BUTEX`-affiliated, South Surma, Sylhet; 4 departments × 30 regular seats + 3 reserved; 2 active batches + upcoming 3rd batch).
  - Explicitly differentiates STEC from Shyamoli Textile Engineering College and Sylhet Textile Institute.
  - Public copy, events, leadership, partners, blog posts, notices and contact details are CMS-driven through `/api/public/*` and editable in `/admin/content`.
  - All public/club imagery (banners, campus, gallery, events/programmes, leadership portraits, blog covers, partner logos, and official routine photos) is uploaded to Cloudinary and stored in MongoDB. The only static public image is the club crest at `frontend/public/images/logo.jpeg`, imported statically through `config/site.ts` so Next.js serves a content-hashed URL.
  - `Navbar` shows a left-side hamburger button before the logo with only 4 desktop links (**About**, **Events**, **Academics**, **Campus**); remaining public, support and account links live in the left drawer and footer.
  - Live public routes: `/`, `/about`, `/academics`, `/events`, `/events/[slug]`, `/blog`, `/blog/[slug]`, `/contact`, `/donate`, `/join`, `/robots.txt`, `/sitemap.xml`. `/academics` is an approved-student hub with an Unauthorized gate and is intentionally excluded from `sitemap.xml` because it is disallowed in `robots.txt`.

---

## 2. Editorial Slideshows & Cinema-Blur Modals
- **Scope:** Homepage Hero, About Story Deck (`01 Mission` → `04 Identity`), Leaders carousel, Photo Gallery lightbox, Event detail modal, and Drive preview modal.
- **Acceptance Criteria:**
  - Smooth transparent crossfade + subtle drift; calm 5–6 s autoplay pausing on hover/focus; 1 px progress indicator.
  - Clicking a card/photo opens the **higher-contrast cinema blur modal** (deep translucent charcoal scrim + fixed 12–16 px blur; opacity animated instead of blur radius).
  - Escape key, backdrop click, and X button close smoothly (exit slightly faster than enter); background scroll locks while open; keyboard focus trapped and restored on close.
  - Honors `prefers-reduced-motion`.

---

## 3. Google-First Auth, `/join` Sign-Up & Membership
- **Acceptance Criteria:**
  - Clicking **Continue with Google** opens Google account selector (`select_account`) and accepts any personal Gmail.
  - Member-by-default rule: `isClubMember === (status === "APPROVED")`. Every STEC student is a club member by default once approved. `/join` is new-member sign-up only and requires a signed-in Google session.
  - `POST /api/public/join` accepts preferred `cohortId` (or legacy `department` + `batchLabel` matching an active Cohort, from which canonical `department`/`batchLabel` are derived), `studentId`, and optional `phone`; it rejects client-supplied `role`, `status`, or `isClubMember`, forces `role: STUDENT`, `status: PENDING`, `isClubMember: false`, trims/uppercases `studentId`, and returns `409 ALREADY_MEMBER` for approved accounts. There is no `/api/onboarding` route.
  - Student self-service: `PATCH /api/me/cohort` requires `cohortId` plus optional `studentId`; changing only Student ID (same `cohortId`) or changing Department/Batch succeeds, sets `status: PENDING`, `isClubMember: false`, records `pendingChangeSummary` (e.g., `Updated Student ID from old to new` or old/new batch + ID), clears approval, and writes `AuditLog`. CR/Admin accounts cannot use this endpoint.
  - Approving a pending student (`PATCH /api/cr/students/:id/review` or Admin user update) sets `status: APPROVED` and `isClubMember: true`; `/cr/students` and `/admin/users` show `pendingChangeSummary` while pending.
  - `/portal/**` and `/cr/**` use server-verified session/user checks and show calm access messages for pending/rejected/wrong-role accounts. Pending/rejected users cannot call `/api/portal/*` or `/api/cr/*` directly (`401` signed out, `403` forbidden).
  - When an Admin or the student's own-batch CR approves a student (`status: APPROVED`), the account automatically becomes a club member (`isClubMember: true`). Rejected students keep any optional reason shown in the status view.
  - Exact verified `SEED_ADMIN_EMAIL` receives `ADMIN` + `APPROVED` on bootstrap. Startup also backfills `isClubMember: true` for existing approved accounts.

---

## 4. Night-Before Confirmed Daily Schedule & Official Reference Routine (`SAT–FRI`, `Asia/Dhaka`)
- **Critical Rule:** Treat **every single day** (`SAT`, `SUN`, `MON`, `TUE`, `WED`, `THU`, `FRI`) equally. Never skip Friday or Saturday.
- **Date Resolution:**
  - Compute `Today` strictly in `Asia/Dhaka` (UTC+6); `Tomorrow` is `Today + 1` calendar day (Thursday → Friday; Friday → Saturday; Saturday → Sunday).
- **Source of Truth — `DailySchedule`:** Unique per `(cohortId, date)`. CR/Admin confirms each date the night before as:
  1. **`CONFIRMED`:** Ordered classes with `courseName`, optional `courseCode`, optional `teacherName`/`room`/`note`, `startTime`/`endTime` (`HH:mm`, `endTime > startTime`), and `classStatus`: `SCHEDULED`, `CANCELLED`, `ROOM_CHANGED`, `RESCHEDULED`, or `EXTRA_CLASS`; plus optional `generalNote`, `publishedAt`, and author display fields. Students see 12-hour times, room/teacher/note, and flat status badges.
  2. **`OFF_DAY`:** Empty classes plus optional `offDayReason` shown prominently as **No Classes / Off Day**.
  3. **`NOT_CONFIRMED`:** No `DailySchedule` document exists for that date; APIs return status `NOT_CONFIRMED` with empty classes. Unconfirmed `RoutineSlot` rows are **never** auto-shown as live classes.
- **Night-before workflow:** `/cr/routine` and `/admin/routines` default to Tomorrow with a Today/Tomorrow/date picker and SAT–FRI status strip. CR/Admin can add/edit/remove classes with statuses, mark Off Day with optional reason, Copy From an earlier confirmed date or saved Template Class list, Reset to Not Confirmed, **Save & Publish for Students**, and **Copy for WhatsApp**. `RoutineSlot` rows are optional saved templates only; legacy `ScheduleOverride` data is not student-facing.
- **Official / Generic Routine:** `Cohort.genericRoutine` stores a Cloudinary reference photo (`${CLOUDINARY_FOLDER}/routines`, delivered `f_auto/q_auto/c_limit,w_2000`), optional validated HTTPS Google Drive PDF link (preserving `resourcekey`), label, and note. UI always labels it reference only because teachers often don't follow it.
- **Two-tab UI:** `/cr/routine` (and `/admin/routines`) uses **Confirm Classes** + **Official / Generic Routine**. `/portal/routine` uses **Daily Confirmed Classes** (Today/Tomorrow cards, week strip, Copy for WhatsApp) + **Official / Generic Routine** (photo zoom lightbox + Drive preview).
- **APIs:** CR/Admin `GET/PUT/DELETE /api/cr/routine/day`, `POST /day/copy`, `GET/PATCH /generic`, `POST/DELETE /generic/image` (Admin mirrors under `/api/admin/routines/:cohortId/*`); student `GET /api/portal/overview` returns `today`/`tomorrow` daily states + `hasGenericRoutine`, and `GET /api/portal/routine` returns 7 daily states + today/tomorrow + `genericRoutine`. Every mutation writes immutable `AuditLog`.

---

## 5. Portal, Academics & Student Routes
- Live Student Portal pages: `/portal` (Today and Tomorrow confirmed-class cards, notices, events, generic routine link), `/portal/routine` (two tabs above), `/portal/resources` (Drive-only Notes & Past Exam Questions), `/portal/notices` (announcements and campus events), and `/portal/profile` (profile, safe phone update, and Department/Batch/Student ID self-service form).
- `/academics` is the approved-student Academics hub with Today/Tomorrow confirmed-class cards, Top Results, notices, resources, and a calm Unauthorized gate; it is intentionally excluded from `sitemap.xml` and disallowed in `robots.txt`.
- Approved students can view `STUDENTS_ONLY` campus events through `/portal/notices` and `/api/portal/events`. The portal uses `/api/portal/overview`, `/api/portal/routine`, `/api/portal/resources`, `/api/portal/announcements`, `/api/portal/events`, `/api/portal/events/:slug`, and `/api/portal/profile`; there is no separate monthly calendar route.
- `GET /api/portal/overview` returns `today`/`tomorrow` daily schedule states, `hasGenericRoutine`, visible notices, upcoming events and counts. `GET /api/portal/routine` never auto-populates unconfirmed template slots.

## 6. CR Panel (Strict Cohort Isolation)
- Live pages: `/cr` (overview with Today + prominent Tomorrow status and pending-student notice), `/cr/routine` (two tabs: Confirm Classes + Official / Generic Routine), `/cr/resources` (own-batch `COHORT` Drive links), `/cr/results` (own-cohort Department Top Results), `/cr/students` (pending/approved/rejected own-batch students, `pendingChangeSummary`, pending counter), `/cr/announcements` (own-batch notices), and `/cr/events` (event ideas with optional Cloudinary cover).
- Live API under `/api/cr/*`: `overview`, `routine/day` (`GET`/`PUT`/`DELETE`) + `routine/day/copy`, `routine/generic` (`GET`/`PATCH`) + `routine/generic/image` (`POST`/`DELETE`), optional template `routine/slots*`, `resources`, `top-results`, `students` + `students/:id/review`, `announcements`, and `events` + cover upload/delete.
- **Locked Header:** `CrShell` always shows which Department + Batch the CR manages.
- **Scope enforcement:** Every `/api/cr/*` route requires an approved `CR` or `ADMIN`. For CRs, batch context is derived from the DB user and verified against `Cohort.crUserId`; a tampered/different `cohortId` is rejected with `403 COHORT_FORBIDDEN`, and CRs with no batch receive `409 CR_NO_BATCH`. Admin can preview/manage with validated `?cohortId=` (`404` for unknown batch) or `/api/admin/routines/:cohortId/*`.
- **Cross-batch protection:** CRs can only manage their own batch's daily schedules, generic routine, resources, top results, students and notices; cross-batch attempts fail with `403`/`404`.
- **Student approvals:** Approve/reject only `STUDENT` accounts inside the CR's own cohort; approval sets `status: APPROVED` + `isClubMember: true`; `pendingChangeSummary` is shown for pending students and cleared on review.
- **Notices & event ideas:** Cohort notices are forced `COHORT`; event ideas are forced `DRAFT` or `PENDING_ADMIN`, `type: "event"`, `category: "SEMINAR"`, `visibility: "PUBLIC"`, `isFeaturedOnHome: false`; published/archived events are locked.
- **Audit:** Every CR mutation writes an immutable `AuditLog`.

## 7. Admin Console, CR Handover, Donations & Audit Log
- Live Admin pages: `/admin`, `/admin/content`, `/admin/cohorts`, `/admin/users`, `/admin/donations`, `/admin/routines`, `/admin/resources`, `/admin/results`, `/admin/audit-logs`, and legacy `/admin/memberships` archive.
- Create/edit Batches/Cohorts and advance `activeLevelTerm` (e.g., `L-1 T-1` → `L-1 T-2`) without losing student approvals or routines.
- Atomic CR Handover: Assigning a new CR demotes/replaces the previous CR pointer cleanly while preserving all history; CR profile `department`/`batchLabel` stay synced with the assigned cohort.
- `/admin/users` manages accounts, roles, statuses and cohorts; shows `pendingChangeSummary`; approval automatically sets `status: APPROVED` + `isClubMember: true` (`isClubMember === (status === "APPROVED")`).
- Donations are separate from `SiteContent`: `/donate` is public, `/api/public/donations` stores voluntary `DonationRecord`s, and `/admin/donations` manages `DonationConfig` settings/payment methods (starting empty) plus donation confirmation/rejection. Legacy `/admin/memberships` remains read/reviewable archive data only.
- `/admin/content` uses a sticky inner section sidebar instead of horizontal tabs, with `?section=<key>` deep links in two groups (Homepage Sections / Lists & Messages). Homepage Sections share unsaved `SiteContent` state in the parent workspace with a sticky Save Changes / Discard Changes bar and beforeunload warning; list/media sections auto-save inside each item. `/admin/content` covers site content, events/programmes, media, leadership, blog/notices, partners, and contact inbox; all public/club images live in Cloudinary.
- `/admin/routines` manages the night-before `DailySchedule` and Official / Generic Routine for the selected batch; `/admin/results` manages Department Top Results; `/admin/resources?needsCheck=true` opens the flagged Drive-link filter. `/admin/audit-logs` shows immutable activity history.
- Immutable **Audit Log** captures sensitive actions with Actor, Role, Cohort, Action Type, Summary, and Timestamp (`DAILY_SCHEDULE_PUBLISHED`, `DAILY_SCHEDULE_RESET`, `GENERIC_ROUTINE_UPDATED`, `GENERIC_ROUTINE_IMAGE_UPDATED`, `GENERIC_ROUTINE_IMAGE_REMOVED`, `STUDENT_COHORT_CHANGED`, etc.).

## 8. Notes & Previous Exam Questions (Google Drive Links Only)
- **No Upload Policy:** Accept **only** HTTPS links from `drive.google.com` or `docs.google.com`. Reject `http://`, shortened URLs, or third-party hosts. No PDFs/files are uploaded or stored for Notes/Past Questions; Cloudinary is only for club/public imagery.
- **Supported Link Types:**
  - Drive **File** (`/file/d/{id}` or `?id={id}`) → inline `/preview` embed + direct download URL + Open in Drive
  - Drive **Folder** (`/drive/folders/{id}`) → inline `embeddedfolderview` with **`#list` / `#grid` toggle** + Open in Drive
  - Google **Docs** → inline `/preview?embedded=true` + PDF export link + Open in Drive
  - Google **Slides** → inline `/embed` + PDF export link + Open in Drive
  - Google **Sheets** → clearly notes inline preview unavailable unless published; shows crisp **Open in Drive** + `.xlsx` export link
  - Preserves Google **`resourcekey`** query parameter whenever present.
- **CR Form Helper Notice:** Visible reminder directly under the URL field: *"Set Drive sharing to 'Anyone with the link → Viewer'."* Also remind CRs to prefix multi-page filenames with leading zeros (`01_`, `02_`, `10_`).
- **Academic Filters & Visibility:**
  - Notes default to `COHORT` visibility; Previous Exam Questions recommend `DEPARTMENT` (or `ALL_STUDENTS` for common 1st-year Math/Physics/Chemistry/English courses).
  - Exam-only fields: Exam Type (`TERM_TEST`, `MID`, `FINAL`, `QUIZ`, `LAB_FINAL`, `OTHER`), Exam Year, Origin Batch Label.
- **Broken Link Workflow:** Any approved student can tap **Report Access Issue** → increments `brokenReportCount` and flags `needsCheck: true` → floats to the top of CR/Admin resource tables with a **"Fix Link"** badge until updated/reset.

---

## 9. `/join`, `/donate`, `/contact` & Rate Limits
- **Contact:** `/contact` is a real two-column page pulling contact details from `SiteContent`. `POST /api/public/contact` persists to `ContactMessage` and is rate-limited to **12 requests per 10 minutes per IP** (`429 RATE_LIMITED`), then appears in `/admin/content` → Messages from Visitors with read/handled toggles.
- **Join:** `/join` is new-member sign-up only for signed-in Google users and calls `POST /api/public/join` (rate-limited to 12 requests per 10 minutes per IP). It submits the chosen active `cohortId` (canonical `department`/`batchLabel` resolved from that Cohort; legacy `department`+`batchLabel` still accepted), `studentId`, and optional `phone`. There is no membership fee, payment transaction field, or separate application; approval automatically grants club membership (`isClubMember === (status === "APPROVED")`).
- **Donate:** `/donate` is a separate voluntary donations page backed by `DonationConfig` and `DonationRecord`. `POST /api/public/donations` is rate-limited to 8 requests per 10 minutes per IP; donation settings, payment numbers, and confirming donations live in `/admin/donations` (not `SiteContent`). Payment methods start empty — never seed fake account or phone numbers.
- Legacy `MembershipApplication` records are kept only as archive data in `/admin/memberships`; no new records are created.
