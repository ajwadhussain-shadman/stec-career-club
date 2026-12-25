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
  │  • Public Editorial Site (SSR/ISR + Motion + Embla)      │
  │  • Google Sign-In UI + Onboarding / Pending Gate         │
  │  • Student Portal (7-Day Routine, Notes, Exam Qs)        │
  │  • CR Workspace & Admin Console                          │
  │  • Only NEXT_PUBLIC_* env vars — ZERO secrets            │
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
│       ├── index.ts                # Server bootstrap, CORS, Better Auth mount, routes
│       ├── config/
│       │   └── env.ts              # Safe env loader & missing-secret startup logger
│       ├── lib/
│       │   ├── db.ts               # Cached Mongoose + native MongoClient singleton
│       │   ├── auth.ts             # Better Auth instance (minimal + mongo adapter + Google)
│       │   ├── dhakaTime.ts        # Strict Asia/Dhaka 7-day (SAT–FRI) date utilities
│       │   ├── drive.ts            # HTTPS Google Drive/Docs validator & URL parser
│       │   └── audit.ts            # Helper to append immutable AuditLog records
│       ├── middleware/
│       │   ├── requireAuth.ts      # Verifies session via Better Auth fromNodeHeaders
│       │   ├── requireApproved.ts  # Blocks PENDING/REJECTED users
│       │   ├── requireRole.ts      # Role + strict cohortId ownership check
│       │   └── errorHandler.ts     # Normalized JSON error envelope
│       ├── models/                 # Mongoose models (see 4. DATABASE.md)
│       ├── validators/             # Zod schemas per resource
│       └── routes/
│           ├── health.ts           # /api/health, /api/me
│           ├── onboarding.ts       # /api/onboarding
│           ├── public.ts           # /api/public/*, events, leadership, blog, partners, contact, join
│           ├── portal.ts           # /api/portal/* (dashboard, routines, calendar, resources)
│           ├── cr.ts               # /api/cr/* (strict cohort scoping)
│           └── admin.ts            # /api/admin/* (Super Admin only)
│
└── frontend/                       # Next.js App Router web client
    ├── .env.local                  # Public-safe env vars only (gitignored)
    ├── .env.example
    ├── .gitignore
    ├── package.json
    ├── public/                     # Static icons, placeholder assets, founder-provided logo
    └── src/
        ├── app/
        │   ├── layout.tsx          # Instrument Sans + Inter fonts, metadata, Motion config
        │   ├── globals.css         # Monochrome editorial tokens & Tailwind theme
        │   ├── (public)/           # Home, /about, /events, /events/[slug], /leadership,
        │   │                       # /gallery, /blog, /blog/[slug], /contact, /join
        │   ├── (auth)/             # /login, /onboarding, /pending
        │   ├── portal/             # /portal, /routine, /calendar, /notes, /questions, /profile
        │   ├── cr/                 # /cr, /routine, /overrides, /students, /resources, /events
        │   └── admin/              # /admin, /cohorts, /users, /memberships, /routines,
        │                           # /resources, /content, /audit-logs
        ├── components/
        │   ├── layout/             # Navbar, MobileDrawer, Footer, PortalShell, CRShell, AdminShell
        │   ├── motion/             # CinemaModal, GalleryLightbox, FadeDeck, RevealRow, UnderlineTabs
        │   ├── public/             # HeroSlideshow, AboutStoryDeck, WingsIndex, EventCard, LeaderCard
        │   ├── portal/             # DayTabs7, ScheduleSlotCard, OffDayBanner, WhatsAppCopyButton,
        │   │                       # DrivePreviewModal, ResourceFilterBar
        │   └── ui/                 # Minimal accessible primitives restyled to CCS monochrome tokens
        ├── data/
        │   └── club.ts             # Centralized editable club branding, copy & fallback data
        └── lib/
            ├── auth-client.ts      # Better Auth React client pointing at NEXT_PUBLIC_AUTH_URL
            ├── api.ts              # Credentialed fetch wrapper for backend REST API
            ├── dhakaTime.ts        # Frontend display helpers locked to Asia/Dhaka
            └── drive.ts            # Client-side preview URL helper mirroring backend validator
```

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
- **Cohort Handover Invariance:** Routines, overrides, and student memberships bind to `cohortId`, never `crUserId`. Swapping a CR when a new semester begins updates only the Cohort's assigned CR pointer and user roles—zero schedule or approval data is lost.

### E. Strict 7-Day `Asia/Dhaka` Scheduling Engine
- Both backend and frontend calculate "today" and "tomorrow" strictly in **`Asia/Dhaka` (UTC+6)**—never server UTC.
- Day order enum is `SAT`, `SUN`, `MON`, `TUE`, `WED`, `THU`, `FRI`. No weekend-skipping logic exists anywhere.
- **Tomorrow Resolution Algorithm:** Take current `Asia/Dhaka` calendar date → add exactly 1 calendar day (`Today + 1`). Look up `ScheduleOverride` for `(cohortId, targetDate)`, recurring `RoutineSlot` matching `targetDate`'s day of week, and `CampusEvent` on `targetDate`. Emit one of three explicit states: `SCHEDULED`, `OFF_DAY`, or `EMPTY` (with an optional hint for the next scheduled slot ahead).

### F. Zero-Storage Study Resources Architecture
All Lecture Notes and Previous Exam Questions store validated Google Drive/Docs links only. No multipart upload parsers, no GridFS blobs, and no third-party storage SDKs exist in either folder. Embeds are rendered lazily inside the cinema-contrast modal only when a student opens an item, with immediate fallback to **Open in Drive**.

### G. Next.js 16+ Compatibility Note
If `frontend/` uses Next.js 16+, route-level optimistic redirects belong in `proxy.ts` (replacing `middleware.ts`). Always treat cookie presence checks as UX redirects only—actual authorization happens in protected API calls and server checks against Better Auth.

### H. Account Ownership & Handover Architecture
Production MongoDB Atlas, Google Cloud Console OAuth project, GitHub repository, and hosting belong to **Career Club STEC's official club email** (2FA enabled). Developers receive collaborator/IAM access and are removed cleanly upon handover, followed by secret rotation.
