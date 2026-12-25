# 9. Environment & Service Setup Guide

Follow this guide to set up local development today and transition smoothly to **club-owned production accounts** before launch.

---

## 1. Prerequisites

- **Node.js** (current LTS version) + npm
- **Git** and GitHub account
- **OpenCode** installed and authenticated
- **Google Account** (personal Gmail for dev; official CCS club Gmail for production)

---

## 2. Account Ownership Matrix (Dev vs Production)

| Service | Dev / Build Phase | Production Launch Owner | How Collaborator Access Works |
| :--- | :--- | :--- | :--- |
| MongoDB Atlas | Developer Gmail (free M0) | **Official CCS Club Email** | Club creates Atlas Organization (2FA on) and invites developer Gmail as Org/Project collaborator (MongoDB uses Org-level invitations) |
| Google Cloud Console (OAuth) | Developer Gmail | **Official CCS Club Email** | Club creates project and adds developer as IAM Editor |
| GitHub Repository | Developer or Club Org | **Official CCS Club Email / Org** | Add contributors via repo settings; protect `main` branch |
| Frontend Hosting (Vercel) | Developer account preview | **Official CCS Club Email** | Connected to GitHub repo; holds only `NEXT_PUBLIC_*` vars |
| Backend Hosting (e.g., Render / Railway / Fly) | Dev test instance | **Official CCS Club Email** | Holds secret backend `.env` vars |

*Security Rule:* Never share the club Gmail password in chat. Use 2FA + collaborator invites.

---

## 3. MongoDB Atlas Setup (Free M0)

1. Sign in to MongoDB Atlas and create an Organization + Project (e.g., `ccs-stec`).
2. Deploy **one M0 Free cluster** (AWS region closest to Bangladesh, e.g., Singapore `ap-southeast-1`, for low hostel Wi-Fi latency).
3. Under **Database Access**, create a dedicated database user with a strong random password (`readWrite` scoped to `ccs_stec`).
4. Under **Network Access**, allow your current IP for local dev (or configure temporary dev access; restrict tightly in production per hosting outbound IPs).
5. Copy the **SRV connection string** and append database name `ccs_stec` for `MONGODB_URI`.

---

## 4. Google Cloud Console OAuth Setup

1. Create a Google Cloud project named `Career Club STEC`.
2. Configure the **OAuth Consent Screen**:
   - User Type: **External**
   - App Name: `Career Club STEC (CCS)`
   - Support Email: Club email (or dev email during testing)
   - Scopes: Default basic profile (`openid`, `email`, `profile`) only
   - Publish status: Add your 3 test Gmail accounts while in Testing; switch to **In Production** before student launch so all STEC students can log in.
3. Under **Credentials → Create Credentials → OAuth Client ID → Web Application**:
   - **Authorized JavaScript Origins:**
     - Local: `http://localhost:3000` and `http://localhost:5000`
     - Production: Frontend and backend HTTPS origins
   - **Authorized Redirect URIs (MUST POINT TO BACKEND):**
     - Local: `http://localhost:5000/api/auth/callback/google`
     - Production: `https://<your-api-domain>/api/auth/callback/google`
4. Copy **Client ID** and **Client Secret** into `backend/.env` only.

---

## 5. Environment Variable Reference (NO Secrets in `frontend/`)

### `backend/.env` (Secrets — Never Commit!)
| Variable | Local Value / Format | Purpose |
| :--- | :--- | :--- |
| `NODE_ENV` | `development` | `production` when deployed |
| `PORT` | `5000` | Express server port |
| `TZ` | `Asia/Dhaka` | Server timezone alignment (UTC+6) |
| `MONGODB_URI` | `mongodb+srv://...` | Atlas connection string |
| `MONGODB_DB_NAME` | `ccs_stec` | Explicit DB name |
| `BETTER_AUTH_SECRET` | Random 32+ char high-entropy secret | Generate via OpenSSL random base64 (32 bytes); use `BETTER_AUTH_SECRETS` later for zero-downtime rotation |
| `BETTER_AUTH_URL` | `http://localhost:5000` | Public base URL of **backend** auth server |
| `FRONTEND_URL` | `http://localhost:3000` | Allowed CORS origin & post-login redirect base |
| `TRUSTED_ORIGINS` | `http://localhost:3000` | Comma-separated Better Auth trusted origins |
| `GOOGLE_CLIENT_ID` | Google OAuth Web Client ID | From Google Cloud Console |
| `GOOGLE_CLIENT_SECRET` | Google OAuth Web Client Secret | From Google Cloud Console (secret!) |
| `SEED_ADMIN_EMAIL` | Founder or dev Gmail | Bootstraps initial `ADMIN` + `APPROVED` account |
| `COOKIE_DOMAIN` *(prod opt.)* | `.ccsstec.org` | Parent domain if frontend + API share a root domain |
| `RESEND_API_KEY` *(Phase 2)* | Optional | Only if adding email alerts later |

### `frontend/.env.local` (Public-Safe Only — Never Commit!)
| Variable | Local Value / Format | Purpose |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_API_URL` | `http://localhost:5000/api` | Backend REST base URL |
| `NEXT_PUBLIC_AUTH_URL` | `http://localhost:5000` | Backend Better Auth server URL |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` | Frontend URL for SEO/OG metadata & OAuth `callbackURL` |
| `NEXT_PUBLIC_APP_NAME` | `Career Club STEC (CCS)` | App display label |
| `NEXT_PUBLIC_TIMEZONE` | `Asia/Dhaka` | Locks calendar & Today/Tomorrow logic to Bangladesh time |
| `NEXT_PUBLIC_CONTACT_EMAIL` *(opt.)* | Club public email | Shown in Contact & Footer |

Keep matching blank `.env.example` templates committed inside both folders.

---

## 6. Local Startup & Smoke-Test Sequence

1. Install dependencies in both `backend/` and `frontend/` separately.
2. Start `backend/` in Terminal 1 (`localhost:5000`) and verify the console reports MongoDB connected and zero missing env keys.
3. Open `http://localhost:5000/api/health` and `http://localhost:5000/api/auth/ok` in browser to verify both Express and Better Auth respond healthy.
4. Start `frontend/` in Terminal 2 (`localhost:3000`).
5. Click **Continue with Google** using the email stored in `SEED_ADMIN_EMAIL`. Confirm redirect returns cleanly to `localhost:3000` and `/api/me` shows `role: ADMIN`, `status: APPROVED`.

---

## 7. Production Deployment & Handover Checklist

- Configure backend & frontend on **same root domain subdomains** (e.g., `ccsstec.org` + `api.ccsstec.org`) OR proxy `/api/*` via Next.js rewrites so session cookies stay first-party across all mobile browsers.
- Update `BETTER_AUTH_URL`, `FRONTEND_URL`, `TRUSTED_ORIGINS`, `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_AUTH_URL`, and `NEXT_PUBLIC_SITE_URL` to exact HTTPS production URLs.
- Add production Google OAuth callback URI and switch Consent Screen to **In Production**.
- Seed initial active Cohorts (`YARN`, `FABRIC`, `WET_PROCESS`, `APPAREL` × Batch 01 & Batch 02) before inviting CRs.
- Verify Atlas automated/backup posture, remove dev collaborators, and rotate secrets on handover.
