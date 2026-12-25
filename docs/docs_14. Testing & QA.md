# 14. Testing & QA Plan

Execute this complete verification checklist before launching Career Club STEC (CCS) to students.

---

## 1. Mandatory 4-Account Test Setup

Prepare **four separate Google accounts** so real RBAC boundaries are proven—not assumed:

| Test Account | Assigned Role / Cohort | Purpose |
| :--- | :--- | :--- |
| **Account A** | `ADMIN` (`APPROVED`, matches `SEED_ADMIN_EMAIL`) | Tests bootstrap promotion, cohorts, CR handover, CMS, audit logs |
| **Account B** | `CR` (`APPROVED`, **Yarn Engineering — Batch 01**) | Tests cohort editing, student approval, Drive links, and cross-cohort blocking |
| **Account C** | `STUDENT` (`APPROVED`, **Fabric Engineering — Batch 01**) | Tests cross-department isolation & visibility scopes (`COHORT` vs `DEPARTMENT` vs `ALL_STUDENTS`) |
| **Account D** | `STUDENT` (`PENDING`, **Yarn Engineering — Batch 01**) | Tests Google sign-in, `/join` new-member sign-up, Pending access gate, and approval by Account B |

---

## 2. Functional & Security Test Matrix

### A. Auth, `/join` Sign-Up, Membership & Privilege Locking
- [ ] First sign-in with Account A lands as `ADMIN` / `APPROVED` automatically.
- [ ] First sign-in with Account D opens Google account chooser (`select_account`), then creates a pending student account on `/join` with active Department/Batch (`cohortId`; canonical `department`/`batchLabel` stored from that Cohort), Student ID, and optional phone (`POST /api/public/join`).
- [ ] Account D sees the Pending access screen when opening `/portal` or `/cr`. Calling `/api/portal/overview`, `/api/portal/routine`, or `/api/portal/resources` directly returns **`403 Forbidden`** (signed-out requests return `401`).
- [ ] There is no `/api/onboarding` route; `/join` is new-member sign-up only. Sending tampered `role`, `status`, or `isClubMember` to `/api/public/join` or `/api/portal/profile` is **rejected or ignored**.
- [ ] Member-by-default rule holds everywhere: `isClubMember === (status === "APPROVED")`. Approving Account D sets `isClubMember: true`; no membership fee or separate application is required.
- [ ] Student self-service: Account C changes only Student ID (same `cohortId` + new `studentId`) via `PATCH /api/me/cohort` → succeeds, account becomes `PENDING` + `isClubMember: false`, and `pendingChangeSummary` records the old → new Student ID; a request without `cohortId` is rejected. `/cr/students` and `/admin/users` both display the previous/current change summary while pending, and approval restores `APPROVED` + `isClubMember: true`.
- [ ] Account D is blocked from `/api/cr/*` and `/api/admin/*`. Sign Out clears the session completely; hitting Browser Back does not expose cached private portal data.

### B. Strict Cohort Isolation, CR Panel & Handover
- [ ] Account B (Yarn B1 CR) sees and approves Account D (Yarn B1 Pending) via `/cr/students` (`PATCH /api/cr/students/:id/review`) — succeeds; Account D unlocks `/portal`.
- [ ] Account B attempting to approve/reject a Fabric B1 student directly returns **`403 Forbidden`**.
- [ ] Account B attempting to edit/delete a `DailySchedule`, `Cohort.genericRoutine`, template `RoutineSlot`, or `StudyResource` belonging to Fabric B1 returns **`403`/`404`**; a tampered `cohortId` on `/api/cr/routine/*` returns **`403 COHORT_FORBIDDEN`**.
- [ ] Account B attempting to call any `/api/admin/*` endpoint returns **`403 Forbidden`**. CR accounts with no batch get `409 CR_NO_BATCH`; Admin `?cohortId=` preview validates the id and returns `400`/`404` for invalid/missing batches.
- [ ] Account B submitting a campus-wide event idea in `/cr/events` lands as `PENDING_ADMIN` (or `DRAFT`) and is hidden from public `/events` until Account A publishes it. Published/archived events are locked for CR edits.
- [ ] Admin CR handover via `/admin/cohorts` preserves **all** existing daily schedules, generic routine references, template slots, Drive links, and approved students; `/admin/cohorts` checks `Cohort.crUserId` for CR context.
- [ ] Audit Log records every role change, approval, daily schedule publish/reset, generic routine update/image change, resource/notice/event mutation, and event publish, with role-appropriate actor and batch target.
- [ ] Department Top Results are manageable at `/admin/results` (all batches) and `/cr/results` (own cohort only), and read-only on `/academics` and the homepage.

### C. Night-Before Daily Schedule & Official Routine (`SAT–FRI`, `Asia/Dhaka`)
- [ ] `/portal/routine`, `/cr/routine`, `/admin/routines`, and `/api/portal/overview` expose **all 7 days (`SAT`–`FRI`)** equally—Friday and Saturday are normal schedulable days. (There is no separate `/portal/calendar` route in the built portal.)
- [ ] Verify literal `Today + 1` Tomorrow behavior in `Asia/Dhaka`:
  - [ ] Thursday → Tomorrow displays **Friday**
  - [ ] Friday → Tomorrow displays **Saturday**
  - [ ] Saturday → Tomorrow displays **Sunday**
  - [ ] Late-night check around **11:55 PM vs 12:05 AM BST** rolls over on Bangladesh midnight, not UTC midnight.
- [ ] Unposted date returns `NOT_CONFIRMED` with empty classes on CR/Admin day view, `/api/portal/overview`, and `/api/portal/routine`—even when saved template `RoutineSlot` rows exist.
- [ ] `/cr/routine` shows two tabs (**Confirm Classes** / **Official / Generic Routine**) and defaults Confirm Classes to Tomorrow. CR publishes `CONFIRMED` classes (including `SCHEDULED`), edits one to `CANCELLED`/`ROOM_CHANGED`/`RESCHEDULED`/`EXTRA_CLASS`, marks another date `OFF_DAY` with optional reason, copies from an earlier confirmed date and from saved template slots, and resets a date to `NOT_CONFIRMED`.
- [ ] `/portal/routine` shows two tabs (**Daily Confirmed Classes** / **Official / Generic Routine**), Today and Tomorrow cards, SAT–FRI week strip with Prev/Next, per-day statuses (`Confirmed`, `Off Day`, `Not Posted`), and Copy for WhatsApp for the selected day.
- [ ] Student `/portal` and `/academics` show side-by-side Today/Tomorrow cards with exact classes/off-day states, and honest *"Not confirmed yet"* copy when unposted; no template rows appear automatically.
- [ ] `Cohort.genericRoutine` uploads a reference photo to Cloudinary `${CLOUDINARY_FOLDER}/routines` with `f_auto/q_auto/c_limit,w_2000` delivery, replaces/deletes old assets cleanly (orphan rollback), accepts only valid HTTPS Drive/Docs links (rejects HTTP/shorteners/other hosts), and displays the reference-only note. Drive preview modal and full-screen photo zoom work.
- [ ] Copy-for-WhatsApp outputs clean formatted plain text matching the active batch, date, updated time, statuses, room/teacher/note, or Off Day reason.
- [ ] Invalid class times (`endTime <= startTime`) are rejected; duplicate/invalid daily schedule writes and generic routine image operations write AuditLog entries.

### D. Notes & Previous Exam Questions (Google Drive Only)
- [ ] Rejects `http://` links, shortened links (`bit.ly`), random domains, and malformed URLs with clear validation error.
- [ ] Accepts valid `FILE`, `FOLDER`, `DOC`, `SLIDES`, `SHEET`, and URLs containing `resourcekey`.
- [ ] Preview modal renders safely; Sheet links skip broken iframe and show crisp **Open in Drive** + `.xlsx` export actions.
- [ ] Visibility scoping verified (across `/portal/resources`, `/cr/resources`, `/api/portal/resources`):
  - [ ] Yarn B1 `COHORT` Note is **hidden** from Fabric B1 (Account C) even via direct ID lookup.
  - [ ] Yarn B1 `DEPARTMENT` Exam Q is visible to Yarn B2, hidden from Fabric B1.
  - [ ] `ALL_STUDENTS` Common Exam Q is visible to all approved students across all 4 departments.
- [ ] Account C tapping **Report Access Issue** increments `brokenReportCount`, sets `needsCheck: true`, and flags the link in CR/Admin review (`/admin/resources?needsCheck=true` opens the Needs New Link filter); saving a fixed Drive URL resets both.
- [ ] No PDF/file upload exists for Notes or Past Questions; Cloudinary is used only for club/public imagery.

### E. Public Website, Imagery, Contact & SEO
- [ ] Explicit **Sylhet Textile Engineering College (BUTEX-affiliated)** disambiguation visible on About/Footer/SEO meta.
- [ ] Zero fabricated member names or unverified phone numbers anywhere. Empty leadership, partners, blog, events, and announcements show calm empty states.
- [ ] All public/club CMS imagery loads from Cloudinary (including `Cohort.genericRoutine` photos); the only static public image is `frontend/public/images/logo.jpeg`, imported statically through `config/site.ts` so Next.js serves a content-hashed URL (also used as favicon/icon).
- [ ] `/`, `/about`, `/academics`, `/events`, `/events/[slug]`, `/blog`, `/blog/[slug]`, `/contact`, `/donate`, `/join` work; missing or draft `/blog/[slug]` returns `404`; Blog Markdown is sanitized (script tags/javascript URLs must not execute). `/academics` shows a calm Unauthorized gate when signed out or pending/rejected.
- [ ] `/contact` form persists to `ContactMessage`; `POST /api/public/contact` enforces rate limit **12 requests per 10 minutes per IP** (`429 RATE_LIMITED`), and `/join` / `/donations` keep their own rate limits.
- [ ] `/donate` is separate from membership and `SiteContent`; `/admin/donations` payment methods start empty and do not show fake numbers.
- [ ] `/robots.txt` disallows `/admin`, `/portal`, `/cr`, `/api`, and `/academics`; `/academics` is intentionally excluded from `sitemap.xml` because it is disallowed in `robots.txt`; `/sitemap.xml` lists the other static public routes; key public pages have clean `<title>` and `description` metadata.
- [ ] Public Navbar shows the hamburger button on the left of the logo with only 4 desktop links (`About`, `Events`, `Academics`, `Campus`); all other public/account links are in the left drawer and footer. Static `logo.jpeg` is imported through `config/site.ts`.
- [ ] `/admin/content` uses the sticky inner section sidebar (no horizontal tabs), keeps `?section=<key>` in the URL on refresh, preserves unsaved Homepage Section text when switching sections until Save/Discard, warns on tab close/reload via beforeunload, and shows the auto-save note for list/media sections. The outer AdminShell sidebar title shows `Career Club STEC` without truncation.

---

## 3. Design, Motion & Mobile QA Checklist

- [ ] **Typography:** Confirm **`Instrument Sans`** loads on headings and **`Inter`** on body/UI/tables; verify tabular numerals line up straight on clocks, times, and counters.
- [ ] **Palette & Contrast:** Verify `#FFFFFF` / `#FAFAF9` alternating surfaces, `#111110` black buttons, readable `#52524E` / `#73736E` secondary/muted text, and portal-only semantic colors.
- [ ] **Anti-Slop Audit:** Zero purple/blue gradients, zero glowing blobs, zero repetitive 3-column icon boxes, zero heavy drop shadows, zero emojis/sparkles on public pages.
- [ ] **Higher-Contrast Cinema Blur Modals:** Smooth open/exit on desktop AND budget Android phone (no frame stutter); Escape, scrim click, and X button all close cleanly; body scroll locked while open; focus trapped & returned.
- [ ] **Slideshows:** Hero, About Story Deck, Leaders, and Gallery smoothly crossfade; autoplay pauses on hover/focus; keyboard arrows work.
- [ ] **Reduced Motion:** Enabling OS `prefers-reduced-motion` softens transitions and stops autoplay.
- [ ] **Responsive Breakpoints:** Test `360px` (compact Android), `390px` (iPhone), `768px` (tablet), `1280px` (laptop), and `1440px` (desktop)—zero horizontal scrollbars, legible buttons, tappable 44px touch targets.

---

## 4. Production Go / No-Go Gate
Do not share the live URL with STEC batches until **every** Security/RBAC, 7-Day Timezone, and Google Consent Screen ("In Production") check passes 100%, and production env vars point to the **club-owned** accounts.
