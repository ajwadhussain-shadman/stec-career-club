# 10. Feature Development Specifications

Detailed behavioral specs and acceptance criteria for every functional module.

---

## 1. Public Editorial Website & STEC Identity
- **Acceptance Criteria:**
  - All copy accurately reflects Sylhet Textile Engineering College (`BUTEX`-affiliated, South Surma, Sylhet; 4 departments × 30 regular seats + 3 reserved; 2 active batches + upcoming 3rd batch).
  - Explicitly differentiates STEC from Shyamoli Textile Engineering College and Sylhet Textile Institute.
  - All verified July–September 2026 events and partners seeded; pending logos/photos use crisp `#F4F4F2` fallback frames (`PHOTO PENDING · 4:5` etc.).
  - Centralized club data config lets founder swap logo, tagline, EC list, socials, and optional accent color without editing layout components.

---

## 2. Editorial Slideshows & Cinema-Blur Modals
- **Scope:** Homepage Hero, About Story Deck (`01 Mission` → `04 Identity`), Leaders carousel, Photo Gallery lightbox, Event detail modal, and Drive preview modal.
- **Acceptance Criteria:**
  - Smooth transparent crossfade + subtle drift; calm 5–6 s autoplay pausing on hover/focus; 1 px progress indicator.
  - Clicking a card/photo opens the **higher-contrast cinema blur modal** (deep translucent charcoal scrim + fixed 12–16 px blur; opacity animated instead of blur radius).
  - Escape key, backdrop click, and X button close smoothly (exit slightly faster than enter); background scroll locks while open; keyboard focus trapped and restored on close.
  - Honors `prefers-reduced-motion`.

---

## 3. Google-First Auth, Onboarding & Approval Gate
- **Acceptance Criteria:**
  - Clicking **Continue with Google** opens Google account selector (`select_account`) and accepts any personal Gmail.
  - New user lands on `/onboarding` until `cohortId` and `studentId` are submitted (picks active Department + Batch, enters trimmed uppercase Student ID).
  - After onboarding, user sees `/pending` displaying chosen Dept/Batch and waiting message. Pending/Rejected users **cannot** read `/portal/**` data even by calling backend endpoints directly.
  - `REJECTED` users see the optional rejection reason and can edit cohort info + re-submit back to `PENDING`.
  - Exact verified `SEED_ADMIN_EMAIL` bypasses onboarding hold and receives `ADMIN` + `APPROVED`.

---

## 4. 7-Day Equal Routine Engine (`SAT–FRI`, `Asia/Dhaka`)
- **Critical Rule:** Treat **every single day** (`SAT`, `SUN`, `MON`, `TUE`, `WED`, `THU`, `FRI`) equally. Never skip Friday or Saturday.
- **Date Resolution:**
  - Compute `Today` strictly in `Asia/Dhaka` (UTC+6).
  - Compute `Tomorrow` strictly as `Today + 1` calendar day (Thursday → Friday; Friday → Saturday; Saturday → Sunday).
- **Three Explicit States per Date:**
  1. **`SCHEDULED`:** Displays recurring slots merged with date-specific overrides (`CANCELLED` marked struck-through with reason, `ROOM_SWAP` highlighted with new room, `RESCHEDULED` with new time, `EXTRA_CLASS` appended in chronological order) plus Campus Events falling on that date.
  2. **`OFF_DAY`:** Displays prominent subtle brick-red Off-Day Banner with the CR/Admin's exact reason (unless an explicit campus function is separately listed).
  3. **`EMPTY`:** Displays calm *"No classes or events scheduled"* card plus a non-blocking hint naming the next scheduled class/event date & time ahead.
- **Free Start/End Times:** Accept arbitrary `HH:mm` times (supporting weekend makeup labs and evening seminars). Validate `endTime > startTime`.
- **Copy for WhatsApp / Messenger:** One-tap button generates clean plain-text summary for Tomorrow (header with Day + Date + Dept/Batch + Level/Term, numbered class times/courses/rooms, or Off-Day notice) and shows brief toast confirmation.

---

## 5. Campus Functions & Monthly Calendar
- Displays both `PUBLIC` events and `STUDENTS_ONLY` campus functions inside `/portal/calendar`.
- Clicking any date cell on the 7-column grid (including Friday and Saturday columns) opens the Day Events Drawer showing merged classes, overrides, and functions for that exact date.

---

## 6. CR Workspace (Strict Cohort Isolation)
- **Locked Header:** Always reminds CR which Department + Batch they manage.
- **Routine & Override CRUD:** Add, edit, delete, or copy a day's slots across all 7 days; toggle explicit `OFF_DAY` on any date; revert mistakes cleanly.
- **Student Approval Queue:** Approve, reject (with optional short reason), or revoke **only `STUDENT` accounts inside the CR's own cohort**. CR cannot edit/demote another CR or Admin.
- **Notices & Event Proposals:** Cohort notices publish instantly to own cohort; campus-wide event proposals save as `PENDING_ADMIN` until Admin approves.

---

## 7. Admin Console, CR Handover & Audit Log
- Create/edit Batches/Cohorts and advance `activeLevelTerm` (e.g., `L-1 T-1` → `L-1 T-2`) without losing student approvals or routines.
- Atomic CR Handover: Assigning a new CR demotes/replaces the previous CR pointer cleanly while preserving all history.
- Manage club membership applications (`isClubMember` synced automatically upon approval).
- Full CMS for Events, Leadership, Blog, Partners, Gallery, Contact Inbox, and `SiteSettings`.
- Immutable **Audit Log** captures sensitive actions with Actor, Role, Cohort, Action Type, Summary, and Timestamp.

---

## 8. Notes & Previous Exam Questions (Google Drive Links Only)
- **No Upload Policy:** Accept **only** HTTPS links from `drive.google.com` or `docs.google.com`. Reject `http://`, shortened URLs, or third-party hosts.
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

## 9. Join CCS & Contact Workflows
- Contact inquiry persists to `ContactMessage` with rate limiting and appears in Admin's inbox with read/handled toggles.
- Join CCS form supports both logged-out visitors and signed-in users (auto-linking `userId` and showing live application status banner on `/join` and `/portal/profile`). Optional payment transaction ID field stays hidden unless toggled on by Admin in `SiteSettings`.
