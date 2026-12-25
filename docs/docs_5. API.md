# 5. API Specification

**Backend Base URL (Dev):** `http://localhost:5000`  
**REST Prefix:** `/api`  
**Auth Prefix:** `/api/auth/*` (Express v4) or `/api/auth/*splat` (Express v5) — mounted **before** JSON body parser  
**Timezone Standard:** All dates use `YYYY-MM-DD` and times use `HH:mm` (24-hour) interpreted strictly in **`Asia/Dhaka` (UTC+6)**.

---

## 1. API Conventions

- **Response Envelope:** Consistent JSON payloads containing success flag/data object for reads/writes, and clear error code + human-readable message on failures.
- **Standard Status Codes:** `200` OK · `201` Created · `400` Validation error · `401` Unauthenticated · `403` Forbidden (wrong role, unapproved status, or cross-cohort access) · `404` Not found · `409` Conflict (duplicate slug/cohort/off-day) · `429` Rate limited.
- **Validation:** Every request body, query param, and path ID validated with Zod on the server. Reject malformed MongoDB ObjectIds cleanly with `400`.
- **Pagination:** List endpoints (`events`, `blog`, `resources`, `audit-logs`, `users`) accept `page` and `limit` (capped max limit e.g. 50) and return total count + pagination metadata.
- **Auth Requirement Notation:**
  - `Public`: No session needed
  - `Auth`: Valid Better Auth session (any status)
  - `Approved`: Valid session + `status === APPROVED`
  - `CR/Admin`: `CR` (scoped strictly to own `cohortId`) or `ADMIN` (any cohort)
  - `Admin`: Strictly `role === ADMIN`

---

## 2. Authentication & Session Endpoints

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| ALL | `/api/auth/*` | Public/Auth | Better Auth handler (Google OAuth start, `/callback/google`, session lookup, sign out) |
| GET | `/api/health` | Public | Server liveness + MongoDB connection status summary (never leaks secrets or URI) |
| GET | `/api/me` | Auth | Returns verified user profile (`id`, `name`, `email`, `image`, `role`, `status`, `cohortId`, `cohort` summary, `studentId`, `isClubMember`) |
| POST | `/api/onboarding` | Auth | Allows `PENDING` / `REJECTED` user with missing or unapproved cohort info to submit `department`, `batchNumber`/`cohortId`, and `studentId`. Rejects if already `APPROVED` (must ask Admin to change cohort) or if client tries passing `role`/`status` |
| PATCH | `/api/me/profile` | Auth | Limited editable personal info (display name / contact preference only); ignores/blocks `role`, `status`, `cohortId`, `isClubMember` |

---

## 3. Public Website Endpoints

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| GET | `/api/public/home` | Public | Aggregated homepage data: settings, stats counts, featured hero slides, featured event, latest 3 blogs, partners |
| GET | `/api/public/settings` | Public | Club metadata, tagline, social URLs, active gallery items, public contact info |
| GET | `/api/public/cohorts` | Public | Active departments & batches list (dropdown data for Onboarding & Join CCS; NO student lists) |
| GET | `/api/public/events` | Public | Published `PUBLIC` events; filterable by `status` (`upcoming`/`past`), `category`, `search`, pagination |
| GET | `/api/public/events/:slug` | Public | Single published public event detail |
| GET | `/api/public/leadership` | Public | Active Advisors, Executive Committee, Founders; filterable by `group`, `wing` |
| GET | `/api/public/blog` | Public | Published blog posts & public notices; filterable by `category`, `search`, pagination |
| GET | `/api/public/blog/:slug` | Public | Single published post |
| GET | `/api/public/partners` | Public | Active collaborating clubs, associations & MoU partners |
| POST | `/api/public/contact` | Public (Rate-limited) | Saves `ContactMessage` inquiry |
| POST | `/api/public/join` | Public / Auth (Rate-limited) | Submits `MembershipApplication` (links `userId` automatically if signed in) |
| GET | `/api/public/my-application` | Auth | Returns logged-in user's own club membership application status |

---

## 4. Private Student Portal Endpoints (`Approved` Required)

All queries derive `cohortId` and `department` **strictly from the authenticated user's database record** (Admins may optionally pass `?cohortId=` to preview any cohort).

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| GET | `/api/portal/dashboard` | Approved | Returns live `Asia/Dhaka` timestamp, **Today** schedule, **Tomorrow (`Today + 1`, never skipping Fri/Sat)** schedule, day states (`SCHEDULED` / `OFF_DAY` / `EMPTY`), next-scheduled-slot hint, recent CR updates, urgent notices, and upcoming campus functions |
| GET | `/api/portal/routines/weekly` | Approved | Full 7-day (`SAT–FRI`) recurring routine + upcoming 14-day overrides merged per date |
| GET | `/api/portal/routines/day/:date` | Approved | Merged schedule for one exact `YYYY-MM-DD` date (classes + overrides + campus events) |
| GET | `/api/portal/calendar` | Approved | Monthly view (`?month=YYYY-MM`) returning colored indicators for classes, extra classes, off-days, and campus functions (`PUBLIC` + `STUDENTS_ONLY`) |
| GET | `/api/portal/events/:slug` | Approved | Event detail accessible for `STUDENTS_ONLY` campus functions as well as `PUBLIC` events |
| GET | `/api/portal/resources` | Approved | Lists `StudyResource` entries filtered by `kind` (`NOTE`/`QUESTION`), `department`, `levelTerm`, `courseCode`, `examType`, `examYear`, `search`. **Server strictly enforces visibility `$or`:** `ALL_STUDENTS`, or (`DEPARTMENT` matching user's dept), or (`COHORT` matching user's cohort) |
| GET | `/api/portal/resources/:id` | Approved | Single resource detail including parsed `embedUrl`, `openUrl`, `downloadUrl` (re-checks visibility!) |
| POST | `/api/portal/resources/:id/report` | Approved (Rate-limited) | Increments `brokenReportCount` and flags `needsCheck = true` for CR/Admin review |

---

## 5. CR Workspace Endpoints (`CR` Own Cohort or `Admin`)

Every CR mutation checks **both** `role === CR` **and** `targetRecord.cohortId === sessionUser.cohortId`. Any mismatch returns **`403 Forbidden`** and logs nothing silently.

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| GET | `/api/cr/overview` | CR/Admin | Pending student count, approved student count, weekly slot count, active overrides, flagged broken Drive links |
| GET | `/api/cr/students` | CR/Admin | Lists cohort students filtered by `status` (`PENDING`, `APPROVED`, `REJECTED`) |
| PATCH | `/api/cr/students/:userId/status` | CR/Admin | Approves, rejects (with optional reason), or revokes **own-cohort `STUDENT` accounts only** (CR cannot alter another CR or Admin!) |
| GET | `/api/cr/routine-slots` | CR/Admin | Lists all recurring `SAT–FRI` routine slots for own cohort |
| POST | `/api/cr/routine-slots` | CR/Admin | Creates new recurring slot (any day `SAT–FRI`, free start/end times) |
| PATCH | `/api/cr/routine-slots/:id` | CR/Admin | Updates slot belonging to own cohort |
| DELETE | `/api/cr/routine-slots/:id` | CR/Admin | Deletes slot belonging to own cohort + writes AuditLog |
| POST | `/api/cr/routine-slots/copy-day` | CR/Admin | Duplicates all slots from one day (`sourceDay`) to another (`targetDay`) |
| GET | `/api/cr/overrides` | CR/Admin | Lists upcoming & recent overrides for own cohort |
| POST | `/api/cr/overrides` | CR/Admin | Creates `OFF_DAY`, `CANCELLED`, `RESCHEDULED`, `EXTRA_CLASS`, or `ROOM_SWAP` on any date (incl. Fri/Sat) |
| DELETE | `/api/cr/overrides/:id` | CR/Admin | Reverts/removes an override belonging to own cohort |
| GET | `/api/cr/resources` | CR/Admin | Lists Drive resources owned by own cohort (highlights `needsCheck: true` first) |
| POST | `/api/cr/resources` | CR/Admin | Adds new Note or Previous Exam Q after server-side Google Drive URL validation & parsing |
| PATCH | `/api/cr/resources/:id` | CR/Admin | Edits metadata/visibility/URL; resets `needsCheck` & `brokenReportCount` when URL updated |
| DELETE | `/api/cr/resources/:id` | CR/Admin | Removes Drive entry belonging to own cohort |
| POST | `/api/cr/announcements` | CR/Admin | Posts instant `COHORT`-scoped notice |
| POST | `/api/cr/event-proposals` | CR/Admin | Submits campus-wide event as `PENDING_ADMIN` for Admin approval |
| GET | `/api/cr/submissions` | CR/Admin | Lists own cohort notices & submitted event proposals with approval status |

---

## 6. Super Admin Console Endpoints (`Admin` Only)

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| GET | `/api/admin/overview` | Admin | KPI totals (users, pending CRs/students, pending club apps, cohorts, live events, broken links) + latest 10 audit events |
| GET / POST | `/api/admin/cohorts` | Admin | List all cohorts or create new batch cohort |
| PATCH | `/api/admin/cohorts/:id` | Admin | Update `activeLevelTerm`, `batchLabel`, `isActive`, or handover `crUserId` (syncs user roles atomically & writes AuditLog) |
| GET | `/api/admin/users` | Admin | Global searchable/filterable user directory (`role`, `status`, `department`, `batch`, `search`) |
| PATCH | `/api/admin/users/:id` | Admin | Approve/reject any user, promote/demote `CR`, reassign `cohortId`, toggle `isClubMember` (prevents accidental self-demotion if last Admin) |
| GET | `/api/admin/memberships` | Admin | Lists club membership applications (`PENDING`, `APPROVED`, `REJECTED`, wing filter) |
| PATCH | `/api/admin/memberships/:id` | Admin | Approves/rejects application (approval also sets linked user's `isClubMember = true`) |
| GET / POST / PATCH / DELETE | `/api/admin/routines/:cohortId/*` | Admin | Full override management of any cohort's `RoutineSlot` & `ScheduleOverride` |
| GET / POST / PATCH / DELETE | `/api/admin/resources` | Admin | Global Drive resource management across all cohorts & visibility scopes |
| GET / POST / PATCH / DELETE | `/api/admin/events` | Admin | Full CRUD + publish/reject CR-submitted `PENDING_ADMIN` events |
| GET / POST / PATCH / DELETE | `/api/admin/leadership` | Admin | Full CRUD + ordering for Advisors, EC, Founders |
| GET / POST / PATCH / DELETE | `/api/admin/blog` | Admin | Full CRUD + publish/draft toggle |
| GET / POST / PATCH / DELETE | `/api/admin/partners` | Admin | Full CRUD + ordering for partner organizations |
| GET / PATCH | `/api/admin/contact-messages` | Admin | View & mark contact inquiries as read/handled |
| GET / PATCH | `/api/admin/settings` | Admin | Update site tagline, hero slides, stats overrides, socials, gallery items, fee toggle |
| GET | `/api/admin/audit-logs` | Admin | Filterable audit trail (`actorId`, `cohortId`, `action`, `fromDate`, `toDate`, paginated) |
