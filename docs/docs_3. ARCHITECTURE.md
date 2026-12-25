# 3. System Architecture

**Pattern:** Decoupled Monorepo-Style Two-Folder Split (`backend/` + `frontend/`)  
**Stack:** Node.js + Express (ESM, TypeScript) · MongoDB Atlas (Mongoose) · Better Auth · Next.js App Router (TypeScript, Tailwind CSS)

---

## 1. High-Level Architecture Overview

```text
  Browser / Mobile Phone (Students, CRs, Admins, Public Guests)
                │
                │  HTTPS + Credentials (Session Cookie)
                ▼
  ┌──────────────────────────────────────────────────────────┐
  │  frontend/  (Next.js App Router · Port 3000 dev)         │
  │  • Public Editorial Site (`/`, `/about`, `/academics`, `/events`, `/events/[slug]`, `/blog`, `/blog/[slug]`, `/contact`)│
  │  • Google Sign-In UI + `/join` Sign-Up & Status Gate      │
  │  • `/donate` Voluntary Donations Page                     │
  │  • Student Portal (`/portal/**`) · CR Panel (`/cr/**`)    │
  │  • Admin Console (`/admin/**`) · Only NEXT_PUBLIC_* env    │
  └──────────────────────────┬───────────────────────────────┘
                             │  REST API (/api/**) & Auth (/api/auth/**)
                             │  Credentials included · CORS allowlist
                             ▼
  ┌──────────────────────────────────────────────────────────┐
  │  backend/   (Express ESM + TypeScript · Port 5000 dev)   │
  │  • Better Auth Handler (mounted BEFORE JSON body parser) │
  │  • Role & Cohort Guard Middleware (server-verified)      │
  │  • Zod Validation · Asia/Dhaka 7-Day Date Engine         │
  │  • Google Drive URL Parser & Embed Builder               │
  │  • Holds ALL secrets (DB URI, Auth Secret, OAuth Secret) │
  └───────────────┬──────────────────────────┬───────────────┘
                  │                          │
                  ▼                          ▼
     ┌────────────────────────┐   ┌──────────────────────────┐
     │  MongoDB Atlas (M0)    │   │  External Google Services│
     │  Shared Mongoose /     │   │  • Google OAuth 2.0      │
     │  MongoClient Pool      │   │  • Google Drive/Docs     │
     │  (3-Node Replica Set)  │   │    Embeds (Links Only)   │
     └────────────────────────┘   └──────────────────────────┘
```

---

## 2. Folder Structure

```text
ccs-stec-web/
├── docs/                           # These 15 specification files
├── backend/                        # Express ESM API & Better Auth server
│   ├── .env                        # Local secrets (gitignored)
│   ├── .env.example                # Blank committed template
│   ├── .gitignore
│   ├── package.json                # ESM ("type": "module")
│   ├── tsconfig.json
│   └── src/
│       ├── index.ts                # Server bootstrap and startup maintenance
│       ├── app.ts                  # CORS, Better Auth mount, JSON parser, /api routes, errors
│       ├── config/
│       │   └── env.ts              # Validated env loader; blanks keep services in setup mode
│       ├── lib/
│       │   ├── mongo.ts            # Shared native MongoClient + Mongoose connection
│       │   ├── auth.ts             # Better Auth (Mongo adapter + Google OAuth)
│       │   ├── cloudinary.ts       # Public/club image upload + cleanup
│       │   ├── cms.ts              # CMS serializers (events, leadership, blog, partners, content)
│       │   ├── cr.ts               # CR cohort context resolution
│       │   ├── dhakaTime.ts        # Asia/Dhaka date/time helpers
│       │   ├── donations.ts        # Voluntary donation serializers
│       │   ├── drive.ts            # Strict HTTPS Google Drive/Docs URL parser
│       │   ├── http.ts             # ApiError and Zod parse helpers
│       │   ├── membership.ts       # Member-by-default backfill: isClubMember === (status === "APPROVED")
│       │   ├── portal.ts           # Portal resources/events/announcements/profile serializers
│       │   ├── routine.ts          # DailySchedule + Cohort.genericRoutine serializers and writes
│       │   ├── rateLimit.ts        # In-memory public write rate limiter
│       │   ├── sanitize.ts         # Markdown sanitizer / excerpt helper
│       │   └── audit.ts            # Immutable AuditLog writer (Admin + CR actors)
│       ├── middleware/             # requireDatabase, requireAdmin, requirePortalUser,
│       │                           # requireCrUser, requireCloudinary, image upload
│       ├── models/                 # Mongoose models (see 4. DATABASE.md)
│       ├── validators/             # Zod schemas per resource
│       └── routes/
│           ├── health.routes.ts    # /api/health
│           ├── me.routes.ts        # /api/me
│           ├── public.routes.ts    # /api/public/* (content, events, blog, contact, join, donations)
│           ├── portal.routes.ts    # /api/portal/* (overview, routine, resources, announcements, events, profile)
│           ├── cr.routes.ts        # /api/cr/* (strict cohort-scoped CR Panel)
│           └── admin*.routes.ts    # /api/admin/* (overview, cohorts, users, donations, content, contact, events, media, routines, resources)
│
└── frontend/                       # Next.js App Router web client
    ├── .env.local                  # Public-safe env vars only (gitignored)
    ├── .env.example
    ├── package.json
    ├── public/
    │   └── images/logo.jpeg         # Sole static public image (club emblem)
    └── src/
        ├── app/
        │   ├── layout.tsx          # Instrument Sans + Inter fonts, metadata, icons
        │   ├── globals.css         # CCS editorial tokens & Tailwind theme
        │   ├── page.tsx            # Public homepage (CMS-driven)
        │   ├── robots.ts / sitemap.ts # /academics excluded from sitemap (disallowed in robots.txt)
        │   ├── about/ academics/ events/ events/[slug]/ blog/ blog/[slug]/ contact/ join/ donate/
        │   ├── portal/             # /portal, routine, resources, notices, profile
        │   ├── cr/                 # /cr, routine, resources, results, students, announcements, events
        │   └── admin/              # overview, content, cohorts, users, donations, routines,
        │                           # resources, results, audit-logs, memberships (legacy archive)
        ├── components/
        │   ├── site/               # Navbar (left hamburger + 4 desktop links: About, Events, Academics, Campus), Footer, public pages/cards
        │   ├── portal/             # PortalRouteShell, PortalShell, PortalUi, portal pages
        │   ├── cr/                 # CrRouteShell, CrShell, CR pages
        │   ├── routine/            # Shared CR/Admin RoutineManager (two tabs)
        │   └── admin/              # AdminShell, content panels, media uploader, modals, toast, UI
        ├── config/site.ts          # Static navigation + static logo.jpeg import (SITE_LOGO_IMAGE/SITE_LOGO_SRC)
        ├── types/                  # Shared API/response types
        └── lib/
            ├── auth-client.ts      # Better Auth React client
            ├── api.ts              # Credentialed fetch wrapper for backend REST API
            ├── dhakaTime.ts        # Asia/Dhaka display helpers
            ├── portal.ts / cr.ts / routine.ts # Portal, CR and daily-routine helpers
            ├── publicContent.ts / publicServer.ts # Public page helpers
            └── useNow.ts / useUnsavedChanges.ts
```

### Live Routes (Built)

- **Public:** `/`, `/about`, `/academics`, `/events`, `/events/[slug]`, `/blog`, `/blog/[slug]`, `/contact`, `/donate`, `/join` (new-member sign-up only with active `cohortId`), `/robots.txt`, `/sitemap.xml`. `/academics` is intentionally excluded from `sitemap.xml` because it is disallowed in `robots.txt` (approved-user hub with an Unauthorized gate).
- **Student Portal:** `/portal`, `/portal/routine`, `/portal/resources`, `/portal/notices`, `/portal/profile`.
- **CR Panel:** `/cr`, `/cr/routine`, `/cr/resources`, `/cr/results`, `/cr/students`, `/cr/announcements`, `/cr/events`.
- **Admin Console:** `/admin`, `/admin/content`, `/admin/cohorts`, `/admin/users`, `/admin/donations`, `/admin/routines`, `/admin/resources`, `/admin/results`, `/admin/audit-logs`, `/admin/memberships` (legacy archive only).

---

## 3. Critical Architectural Decisions

### A. Single Shared MongoDB Connection
Both Mongoose and Better Auth's `@better-auth/mongo-adapter` share the same underlying MongoClient retrieved from the cached Mongoose connection singleton. This prevents duplicate connection pools in dev hot-reload and stays well below Atlas M0's 500-connection ceiling.

### B. Split-Origin Cookie & CORS Strategy
- **Local Development:** Frontend on `http://localhost:3000`, backend on `http://localhost:5000`. CORS explicitly allows `FRONTEND_URL` with credentials enabled; Better Auth lists `FRONTEND_URL` inside `trustedOrigins`; Google OAuth callback points strictly to the backend (`http://localhost:5000/api/auth/callback/google`).
- **Production Deployment Risk:** Modern browsers restrict cross-site third-party cookies when frontend and backend live on completely different root domains (e.g., `vercel.app` vs `onrender.com`). **Recommended production topology:**
  - **Preferred:** Host both under subdomains of the same club domain (e.g., `ccsstec.org` + `api.ccsstec.org`) and configure a parent cookie domain.
  - **Alternative (zero custom domain yet):** Proxy `/api/*` and `/api/auth/*` through Next.js rewrites so browser cookies remain first-party to the frontend origin.

### C. Express ESM & Route Mounting Order
Better Auth requires ES Modules (no CommonJS). Express MUST apply CORS first, mount Better Auth's Node catch-all handler **before** any JSON body parser (`/api/auth/*` on Express v4; `/api/auth/*splat` on Express v5), and register application routes after the body parser.

### D. Server-Side Cohort Scoping (Zero Trust on UI)
- The frontend hides unauthorized buttons for clean UX, **never for security**.
- Every `/api/portal/*`, `/api/cr/*`, and `/api/admin/*` route resolves the caller's session directly through Better Auth on the server, loads their database user state (`role`, `status`, `cohortId`, `department`), and validates access before running any query.
- **Cohort Handover Invariance:** Daily schedules, generic routine references, template slots, and student memberships bind to `cohortId`, never `crUserId`. Swapping a CR when a new semester begins updates only the Cohort's assigned CR pointer and user roles—zero schedule or approval data is lost.

### E. Night-Before Confirmed Daily Schedule & Reference Routine
- Both backend and frontend calculate "today" and "tomorrow" strictly in **`Asia/Dhaka` (UTC+6)**—never server UTC.
- Day order enum is `SAT`, `SUN`, `MON`, `TUE`, `WED`, `THU`, `FRI`. No weekend-skipping logic exists anywhere.
- Teachers do not reliably follow a fixed weekly routine, so the student source of truth is **`DailySchedule`** keyed uniquely by `(cohortId, date)`: CR/Admin confirms each date the night before as `CONFIRMED` (ordered classes with `CANCELLED`, `ROOM_CHANGED`, `RESCHEDULED`, `EXTRA_CLASS` statuses, `generalNote`, `publishedAt`, author details) or `OFF_DAY` (optional reason, empty classes). A missing document means **`NOT_CONFIRMED`** with empty classes.
- Student APIs (`/api/portal/overview`, `/api/portal/routine`) and CR overview read only `DailySchedule` — they never auto-show unconfirmed `RoutineSlot` rows. `RoutineSlot` rows remain optional saved templates for "Copy From" drafting only; legacy `ScheduleOverride` records are not student-facing.
- Each `Cohort.genericRoutine` stores the official semester routine as a Cloudinary photo (`${CLOUDINARY_FOLDER}/routines`, delivered `f_auto/q_auto/c_limit,w_2000` for readable timetable text) and/or a validated HTTPS Drive PDF link (`drive.google.com`/`docs.google.com`, preserving `resourcekey`), with a label/note shown as **reference only**.
- `/cr/routine` and `/admin/routines` expose two tabs: **Confirm Classes** and **Official / Generic Routine**. `/portal/routine` exposes **Daily Confirmed Classes** and **Official / Generic Routine**. `GET /api/cr/routine/day` / `PUT` / `DELETE` and `/day/copy` manage nightly daily states; `/generic` and `/generic/image` manage the reference routine; every mutation writes `AuditLog`.

### F. Storage & Content Boundaries
- **Club/public imagery:** Cloudinary stores every CMS-managed image (banners, campus, gallery, event/programme covers, leadership portraits, blog covers, partner logos, and official routine photos). The only static public image is the club crest at `frontend/public/images/logo.jpeg`, imported statically through `frontend/src/config/site.ts` (`SITE_LOGO_IMAGE` / content-hashed `SITE_LOGO_SRC`) so browsers get cache-busted URLs.
- **Study resources:** All Lecture Notes and Previous Exam Questions store validated HTTPS Google Drive/Docs links only. No multipart upload parser or storage is used for them, and no PDFs/files are stored in MongoDB or Cloudinary. Embeds render lazily in the cinema-contrast preview modal with an immediate **Open in Drive** fallback.
- **Membership & self-service:** Every approved STEC student is a club member automatically (`isClubMember === (status === "APPROVED")`). `/join` is signed-in new-member sign-up only via `POST /api/public/join`; it accepts preferred `cohortId` (resolving canonical `department`/`batchLabel`) or legacy `department`+`batchLabel`, plus `studentId` and optional `phone`. Students can update their own `cohortId` and optional `studentId` via `PATCH /api/me/cohort`; any accepted change sets `status: PENDING`, `isClubMember: false`, and stores `pendingChangeSummary` for CR/Admin queues until re-approved. CR/Admin batch bindings are Admin-managed; no `/api/onboarding` route exists.
- **Donations:** Separate and voluntary: `/donate`, `/api/public/donations`, and `/admin/donations`. Payment methods start empty.
- **Public write protection:** `POST /api/public/contact` is rate-limited to **12 requests per 10 minutes per IP** (alongside `/join` and `/donations`).
- **Admin content workspace:** `/admin/content` uses a sticky inner section sidebar with `?section=<key>` deep links (two groups: Homepage Sections and Lists & Messages) instead of horizontal tabs; Homepage Section edits share unsaved `SiteContent` state and a sticky Save/Discard bar, while list/media panels auto-save inside each item.

### G. Next.js 16+ Compatibility Note
If `frontend/` uses Next.js 16+, route-level optimistic redirects belong in `proxy.ts` (replacing `middleware.ts`). Always treat cookie presence checks as UX redirects only—actual authorization happens in protected API calls and server checks against Better Auth.

### H. Account Ownership & Handover Architecture
Production MongoDB Atlas, Google Cloud Console OAuth project, GitHub repository, and hosting belong to **Career Club STEC's official club email** (2FA enabled). Developers receive collaborator/IAM access and are removed cleanly upon handover, followed by secret rotation.
