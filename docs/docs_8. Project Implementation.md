# 8. Project Implementation Roadmap

**Workflow Rule:** Build one phase at a time in OpenCode. Verify in the browser, run type/build checks on both folders, and commit to Git before moving to the next phase.

---

## Phase Overview

| Phase | Milestone | Exit Criteria |
| :--- | :--- | :--- |
| **Phase 0** | Workspace Split & Better Auth Smoke Test | `backend/` (ESM Express) + `frontend/` (Next.js) run locally; Google Sign-In works end-to-end; `SEED_ADMIN_EMAIL` lands as `ADMIN` / `APPROVED` |
| **Phase 1** | Public Editorial Website | Home, About, Events, Blog, Contact, Join and Donate pages match `2. DESIGN.md` (`Instrument Sans` + `Inter`, cinema-blur modals, CMS-driven copy and Cloudinary imagery, zero slop) |
| **Phase 2** | Auth, `/join` & Membership-by-Default | Mongoose models created; `/join` collects Department, Batch, Student ID and optional phone from signed-in Google users via `POST /api/public/join`; approval automatically sets `isClubMember: true`; no `/onboarding` route |
| **Phase 3** | Admin Console, CR Panel & Donations | Admin manages cohorts, users, donations, CMS and audit logs; CRs operate `POST/PATCH/DELETE /api/cr/*` strictly scoped to their own `cohortId` (`403` on cross-cohort attempts) |
| **Phase 4** | Student Portal & Night-Before Daily Schedule | Live `/api/portal/*` + `/portal/**`; nightly CR/Admin-confirmed `DailySchedule` (`CONFIRMED` / `OFF_DAY`, missing = `NOT_CONFIRMED`), Today/Tomorrow views, Official / Generic Routine reference photo/Drive link, scoped Drive resources, notices and events, profile phone update |
| **Phase 5** | Notes & Previous Exam Questions (Drive Only) | Validated HTTPS Drive/Docs links only, visibility scopes, inline preview modal, Open in Drive fallback, broken-link reporting and `needsCheck` triage |
| **Phase 6** | QA, Security Audit & Production Launch | Pass all checklists in `14. Testing & QA.md`; swap env keys to club-owned production accounts; live deploy verified |

---

## Complete Page & Component Inventory

### Shared Global Shells
- **Public site shell:** `Navbar` + `Footer` in `frontend/src/components/site/`. `Navbar` has a left-side hamburger button before the logo, 4 desktop links (**About**, **Events**, **Academics**, **Campus**), and a left drawer carrying the remaining public, club/support and account links; logo is the static `logo.jpeg` import.
- **PortalShell:** Desktop sidebar / mobile drawer, live `Asia/Dhaka` clock, Student Portal links, conditional `CR Panel` link for `CR`/`ADMIN`, and `Admin Panel` link for `ADMIN`.
- **CrShell:** Responsive sidebar/mobile drawer, batch label, live `Asia/Dhaka` clock, Admin-only batch switcher (`?cohortId=`), Student Portal / Admin Panel / main site / sign-out links.
- **AdminShell:** Sidebar with Overview, Homepage & Club Info, Batches & Departments, Students & Accounts, Donations; Academics group (Class Routines, Notes & Past Questions, Top Results); Activity History; mobile drawer and sign-out.

### Public Website Pages
- **`/`:** CMS-driven hero, spotlight, focus pillars, events, About/roadmap, campus photos, gallery, pathways and CTA.
- **`/about`:** Club story, story deck, wings/what we do, roadmap, Advisors / Founders / Executive Committee with 4:5 Cloudinary portraits, and Partner organisations.
- **`/events` (+ `/events/[slug]`):** Published public events and programmes with type and Upcoming/Past filters, featured highlight, and detail page.
- **`/blog` (+ `/blog/[slug]`):** Active PUBLIC notices, category-filtered published articles (Career Tips, Event Recap, Research, Notice), sanitized Markdown reader, `404` for missing/draft slugs.
- **`/contact`:** CMS contact details and social links plus working contact form (`POST /api/public/contact`, rate-limited 12 requests per 10 minutes per IP).
- **`/donate`:** Voluntary donations page backed by `DonationConfig` / `DonationRecord`; payment methods start empty.
- **`/join`:** New-member student sign-up only for signed-in Google users. Selects an active Department/Batch (`cohortId`, canonical `department`/`batchLabel` resolved from the active Cohort document) plus `studentId` and optional `phone`; forces `role: STUDENT`, `status: PENDING`, `isClubMember: false`; approval later sets `isClubMember: true`.
- **`/academics`:** Approved-student Academics hub (Today/Tomorrow confirmed classes, notes, notices, Top Results) with a calm Unauthorized gate for signed-out/pending/rejected visitors. Intentionally excluded from `sitemap.xml` because `/academics` is disallowed in `robots.txt`.

### Auth & Status Experience
- Sign-in is handled by Better Auth + Google OAuth; `/portal/**` and `/cr/**` use access gates (`PortalRouteShell`, `CrRouteShell`) that show calm sign-in / pending / rejected / wrong-role messages on the page instead of separate `/onboarding` or `/pending` routes.
- Member-by-default rule: `isClubMember === (status === "APPROVED")`; backend startup backfills approved accounts.
- Student self-service: `PATCH /api/me/cohort` accepts `cohortId` plus optional `studentId`; any accepted change sets `status: PENDING`, clears `isClubMember`, and stores `pendingChangeSummary` (old → new batch/ID) for CR/Admin approval queues.

### Student Portal (`/portal/**`)
- **`/portal`:** Overview with batch info, live `Asia/Dhaka` Today and Tomorrow confirmed-class cards, urgent notices, upcoming events, generic routine link, and quick links.
- **`/portal/routine`:** Two tabs: **Daily Confirmed Classes** (Today/Tomorrow, 7-day SAT–FRI week strip, selected-day Copy for WhatsApp) and **Official / Generic Routine** (reference-only Cloudinary photo/zoom lightbox and optional Drive PDF preview). Unposted dates show `NOT_CONFIRMED` with empty classes; template slots never appear automatically.
- **`/portal/resources`:** Drive-only Notes & Past Exam Questions with filters, `DrivePreviewModal`, Open in Drive, and Report Access Issue.
- **`/portal/notices`:** Announcements and campus events; approved students can open `STUDENTS_ONLY` event details.
- **`/portal/profile`:** Account details, safe phone update, and Department/Batch/Student ID self-service form.

### CR Panel (`/cr/**`)
- **`/cr`:** Batch overview with Today and prominent Tomorrow daily-schedule status (direct Confirm Tomorrow’s Classes link), pending-student notice, counts and quick actions.
- **`/cr/routine`:** Two tabs: **Confirm Classes** (defaults to Tomorrow in `Asia/Dhaka`; confirm `DailySchedule` as `CONFIRMED` classes or `OFF_DAY`, class statuses, copy from date/template, reset, Save & Publish, Copy for WhatsApp) and **Official / Generic Routine** (reference photo upload/zoom, caption/note, Google Drive PDF link, preview/clear, collapsed optional reusable template list).
- **`/cr/resources`:** Own-batch `COHORT` Drive links only; add/edit/delete; fixing a link resets `needsCheck` and `brokenReportCount`.
- **`/cr/results`:** Own-cohort Department Top Results manager.
- **`/cr/students`:** Searchable own-batch students with Pending / Approved / Rejected tabs and pending-approval notice; approve or reject pending students and review `pendingChangeSummary`.
- **`/cr/announcements`:** Own-batch `COHORT` notices (Normal / Urgent).
- **`/cr/events`:** Submit/edit/delete own Draft or Review ideas; optional Cloudinary cover upload; published/archived events locked.

All `/api/cr/*` routes require an approved `CR` or `ADMIN`; CR batch context is derived from MongoDB and checked against `Cohort.crUserId`. A CR supplying a different `cohortId` is rejected with `403 COHORT_FORBIDDEN`; Admin access uses a validated `?cohortId=` preview/manage flow or `/api/admin/routines/:cohortId/*`. Every CR mutation writes an immutable `AuditLog`.

### Admin Console (`/admin/**`)
- **`/admin`:** KPI cards (accounts, pending sign-ups, cohorts, pending donations, event ideas, flagged Drive links, media) plus latest 10 audit entries.
- **`/admin/cohorts`:** Create/edit batches and assign or hand over CRs.
- **`/admin/users`:** Search/filter accounts, approve/reject students, change roles, assign cohorts; supports `?status=PENDING` and shows `pendingChangeSummary`.
- **`/admin/donations`:** Donation settings/payment methods and confirmation/rejection of submitted donations.
- **`/admin/content`:** Sticky inner section sidebar with `?section=<key>` deep links in two groups (Homepage Sections / Lists & Messages), shared unsaved state + sticky Save/Discard bar across Homepage Sections, and auto-saving list/media panels; replaces the old horizontal tabs.
- **`/admin/routines`:** Night-before `DailySchedule` and Official / Generic Routine manager for the selected batch (mirrors `/api/cr/routine` routes under `/api/admin/routines/:cohortId/*`).
- **`/admin/resources`:** Global Drive-only resource manager and broken-link triage; supports `?needsCheck=true`.
- **`/admin/results`:** Department Top Results manager for any batch.
- **`/admin/audit-logs`:** Accountability log with filters.
- **`/admin/memberships`:** Legacy archive only for old `MembershipApplication` records; no new records are created.

### Imagery & Storage
- **Cloudinary:** All public/club imagery (banners, campus, gallery, events/programmes, leadership, blog covers, partner logos, official routine photos in `${CLOUDINARY_FOLDER}/routines` at `f_auto/q_auto/c_limit,w_2000`). Only static public image is `frontend/public/images/logo.jpeg`, imported statically through `config/site.ts` so Next.js serves a content-hashed URL.
- **Google Drive/Docs:** Lecture Notes and Previous Exam Questions are stored as validated HTTPS Drive/Docs links only; no PDFs or files are uploaded for them. `Cohort.genericRoutine` may also store one validated Drive PDF link for reference only.

---

## Post-Launch Enhancements (Phase 2)
1. Installable PWA manifest, offline routine cache, home-screen icons.
2. Curated Textile Career & CV Resource Vault (downloadable Drive templates).
3. Public Certificate Verification Lookup (`/verify/[id]`).
4. Textile/RMG Internship & Management Trainee Opportunities Board.
5. Email notifications via Resend/SMTP + `.ics` calendar downloads.

---

## Git & Milestone Rhythm
- Initialize repo cleanly with root `.gitignore` plus per-folder `.gitignore`.
- Commit after every verified phase (`feat: phase-0 workspace and better auth`, `feat: phase-1 editorial public site`, etc.).
- Keep a live Vercel/preview branch once Phase 1 finishes so the founder can review early and send remaining assets faster.
