# 4. Database Schema & Indexing Specification

**Database:** MongoDB Atlas (Free Tier M0 for launch)  
**ODM:** Mongoose (shared native MongoClient passed to Better Auth MongoDB Adapter)  
**Database Name:** `ccs_stec`

---

## 1. Atlas M0 Constraints to Respect

| Limit | M0 Value | Design Implication |
| :--- | :--- | :--- |
| Storage | 512 MB uncompressed | Drive-links-only rule keeps DB well under 20–50 MB even at full 480+ student scale |
| Topology | 3-node replica set | Transactions enabled in Better Auth MongoDB adapter when `client` is passed |
| Max Connections | 500 | Single cached Mongoose/MongoClient singleton per backend process |
| Throughput | 100 ops/sec | Add targeted indexes on `cohortId`, `dayOfWeek`, `date`, `status`, and `slug` |
| Data Transfer | 10 GB/week | Lean projections; paginate blogs, events, resources, and audit logs |
| Idle Pause | 30 days with zero connections | Daily student routine checks prevent pauses; reconnect dev clusters if idle |

*Note on Better Auth migrations:* Do **not** run SQL/Kysely migration commands (`migrate`). Better Auth automatically manages its collections and indexes on MongoDB.

---

## 2. Better Auth Core Collections

### `user` (Extended via Better Auth Additional Fields)
| Field | Type | Client-Writable? | Notes |
| :--- | :--- | :---: | :--- |
| `id` / `_id` | String / ObjectId | No | Managed by Better Auth |
| `name` | String | Profile only | Synced from Google on first login |
| `email` | String (Unique) | No | Primary identity from Google OAuth |
| `emailVerified` | Boolean | No | Verified by Google |
| `image` | String (Optional) | No | Google avatar URL |
| `role` | Enum: `STUDENT` \| `CR` \| `ADMIN` | **LOCKED (No)** | Default `STUDENT`; elevated only by Admin or `SEED_ADMIN_EMAIL` bootstrap |
| `status` | Enum: `PENDING` \| `APPROVED` \| `REJECTED` | **LOCKED (No)** | Default `PENDING` |
| `cohortId` | String (Ref: `Cohort`, Nullable) | **LOCKED (No)** | Set exclusively via Admin update (and validated admin cohort assignment) |
| `studentId` | String (Nullable) | **LOCKED (No)** | Set via signed-in onboarding (`POST /api/public/join`, trimmed & uppercase normalized) or Admin update |
| `department` / `batchLabel` / `phone` | String (Nullable) | **LOCKED (No)** | Captured by signed-in onboarding; `department` and `batchLabel` are synced when an Admin assigns a cohort |
| `isClubMember` | Boolean | **LOCKED (No)** | Kept for backward compatibility. Default `false` for pending accounts; automatically `true` for every `APPROVED` account (no separate application or fee). An idempotent startup backfill marks existing approved accounts |
| `approvedBy` | String (Nullable) | **LOCKED (No)** | User ID of CR or Admin who last approved/rejected |
| `rejectedReason` | String (Nullable) | **LOCKED (No)** | Optional short explanation shown on `/pending` |
| `createdAt` / `updatedAt` | Date | No | Timestamps |

### Companion Better Auth Collections
Managed directly by Better Auth:
- **`session`:** Active login tokens, expiration, user reference, IP/user agent.
- **`account`:** Linked Google OAuth provider account ID and tokens.
- **`verification`:** Temporary OAuth state/CSRF verification records.

---

## 3. Application Domain Collections

### `Cohort` (Core Scoping & Handover Key)
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `department` | Enum: `YARN` \| `FABRIC` \| `WET_PROCESS` \| `APPAREL` | Required |
| `batchNumber` | Number | e.g., `1`, `2`, `3` |
| `batchLabel` | String | e.g., `Batch 01 (2024–25)` |
| `session` | String | e.g., `2024-25` |
| `activeLevelTerm` | String | e.g., `L-1 T-1`, `L-1 T-2` |
| `crUserId` | String (Nullable) | Points to current CR user; swap safely during handover |
| `isActive` | Boolean | Default `true` |
| `genericRoutine` | Embedded Object (Optional) | Official reference routine only: `image { url, publicId, altText } \| null`, `driveUrl \| null`, `label`, `note`, `updatedAt \| null`, `updatedBy \| null`. Photo lives in Cloudinary `${CLOUDINARY_FOLDER}/routines` (delivered `f_auto/q_auto/c_limit,w_2000`); Drive links use the strict HTTPS `drive.google.com` / `docs.google.com` validator; display always notes teachers often don't follow it |
| `createdAt` / `updatedAt` | Date | Timestamps |

*Unique Index:* Compound unique on `(department, batchNumber)`.

### `DailySchedule` (Latest Confirmed Daily Classes — Student Source of Truth)
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `cohortId` | ObjectId (Ref: `Cohort`) | Required, indexed |
| `date` | String | Required `YYYY-MM-DD` in `Asia/Dhaka` (all 7 days equal) |
| `status` | Enum: `CONFIRMED` \| `OFF_DAY` | Required; missing document for a date means `NOT_CONFIRMED` with empty classes |
| `offDayReason` | String | Optional reason shown for `OFF_DAY` |
| `classes` | Array | Ordered embedded docs: `_id`, optional `courseCode`, `courseName`, optional `teacherName`/`room`, `startTime`/`endTime` (`HH:mm`, `endTime > startTime`), optional `note`, `classStatus: SCHEDULED \| CANCELLED \| ROOM_CHANGED \| RESCHEDULED \| EXTRA_CLASS` |
| `generalNote` | String | Optional short CR/Admin message for the date |
| `publishedAt` | Date | Updated on every publish/edit (Dhaka timestamp shown as `25 Dec, 10:50 PM`) |
| `updatedBy` / `updatedByName` / `updatedByRole` | String / String / `CR` \| `ADMIN` | Display-only author summary without exposing sensitive fields |
| `createdAt` / `updatedAt` | Date | Timestamps |

*Unique Index:* Compound unique on `(cohortId, date)`. CR requests are locked to the CR's own cohort; Admin uses `/api/admin/routines/:cohortId/*` or `?cohortId=`. Portal overview and routine read only `DailySchedule` — never unconfirmed `RoutineSlot` rows.

### `RoutineSlot` (Optional Saved Template Class Slots — Drafting Only)
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `cohortId` | ObjectId (Ref: `Cohort`) | Required, indexed |
| `dayOfWeek` | Enum: `SAT` \| `SUN` \| `MON` \| `TUE` \| `WED` \| `THU` \| `FRI` | **All 7 days equal — zero weekend exclusion** |
| `startTime` | String | 24-hour `HH:mm` format in `Asia/Dhaka` (free input; no fixed bell lock) |
| `endTime` | String | 24-hour `HH:mm` format (`endTime > startTime`) |
| `courseCode` | String | Uppercase trimmed (e.g., `YE 101`, `PHY 103`) |
| `courseTitle` | String | Required |
| `type` | Enum: `THEORY` \| `LAB` \| `SEMINAR` \| `TUTORIAL` \| `OTHER` | Required |
| `room` | String (Optional) | Classroom / Lab name |
| `teacher` | String (Optional) | Instructor name / initials |
| `note` | String (Optional) | Short instruction (e.g., "Bring lab apron") |
| `updatedBy` | String | User ID of CR or Admin |
| `timestamps` | Date | `createdAt`, `updatedAt` |

*Indexes:* Compound on `(cohortId, dayOfWeek, startTime)`. Template slots are never shown to students automatically; they only pre-fill drafts when a CR clicks "Copy From" while confirming a date's real classes.

### `ScheduleOverride` (Legacy Date-Specific Records — Not Student Source of Truth)
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `cohortId` | ObjectId (Ref: `Cohort`) | Required, indexed |
| `date` | String | Exact `YYYY-MM-DD` in `Asia/Dhaka` (any day incl. Fri/Sat) |
| `overrideType` | Enum: `OFF_DAY` \| `CANCELLED` \| `RESCHEDULED` \| `EXTRA_CLASS` \| `ROOM_SWAP` | Required |
| `targetSlotId` | ObjectId (Ref: `RoutineSlot`, Optional) | Used for `CANCELLED`, `RESCHEDULED`, `ROOM_SWAP` |
| `startTime` / `endTime` | String (Optional) | Required for `EXTRA_CLASS` / `RESCHEDULED` |
| `courseCode` / `courseTitle` | String (Optional) | Required for `EXTRA_CLASS` |
| `type` | Enum (Optional) | `THEORY` \| `LAB` \| `SEMINAR` \| `OTHER` |
| `room` / `teacher` | String (Optional) | Replacement room or extra-class instructor |
| `reason` | String | Required human note (shown in Off-Day banner & CR updates feed) |
| `updatedBy` | String | User ID of CR or Admin |
| `timestamps` | Date | `createdAt`, `updatedAt` |

*Indexes:* Compound on `(cohortId, date)`. Unique partial constraint advised so one cohort cannot hold duplicate conflicting `OFF_DAY` records for the same date.

### `StudyResource` (Lecture Notes & Previous Exam Questions — Drive Links Only)
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `kind` | Enum: `NOTE` \| `QUESTION` | Required, indexed |
| `title` | String | Required |
| `description` | String (Optional) | Short context |
| `department` | Enum: `YARN` \| `FABRIC` \| `WET_PROCESS` \| `APPAREL` \| `COMMON` | Required, indexed |
| `levelTerm` | String | e.g., `L-1 T-1`, indexed |
| `courseCode` | String | Uppercase trimmed, indexed |
| `courseTitle` | String | Required |
| `examType` | Enum (Optional) | `TERM_TEST` \| `MID` \| `FINAL` \| `QUIZ` \| `LAB_FINAL` \| `OTHER` (`QUESTION` only) |
| `examYear` | Number (Optional) | e.g., `2025`, `2026` (`QUESTION` only) |
| `batchLabel` | String (Optional) | Origin batch label (e.g., `Batch 01`) |
| `driveUrl` | String | Validated HTTPS `drive.google.com` or `docs.google.com` link |
| `driveType` | Enum: `FILE` \| `FOLDER` \| `DOC` \| `SHEET` \| `SLIDES` | Auto-detected by backend parser |
| `driveId` | String | Auto-extracted Google file/folder ID |
| `resourceKey` | String (Optional) | Preserved if Google URL contains `resourcekey` |
| `cohortId` | ObjectId (Ref: `Cohort`) | Owner cohort (restricts CR edit/delete rights) |
| `visibility` | Enum: `COHORT` \| `DEPARTMENT` \| `ALL_STUDENTS` | Default `COHORT` for notes, recommended `DEPARTMENT`/`ALL_STUDENTS` for past exam Qs |
| `postedBy` | String | User ID |
| `posterRole` | Enum: `CR` \| `ADMIN` | Required |
| `brokenReportCount` | Number | Default `0` |
| `needsCheck` | Boolean | Default `false`; triggers "Fix Link" alert badge for CR/Admin |
| `timestamps` | Date | `createdAt`, `updatedAt` |

*Indexes:* Compound on `(kind, department, levelTerm, visibility)`, plus `(cohortId, needsCheck)`.

*Drive-only enforcement:* `driveUrl` must be HTTPS on exact hosts `drive.google.com` or `docs.google.com`; `http`, shorteners and other hosts return `400 INVALID_DRIVE_URL`. Backend parsing derives `driveType`, `driveId`, optional `resourceKey`, and delivery links (`embedUrl`, `openUrl`, `downloadUrl`). No file/PDF bytes are stored in MongoDB or Cloudinary. Changing `driveUrl` on a flagged record resets `needsCheck = false` and `brokenReportCount = 0`.

### `CampusEvent` (Public Club Events, Programmes & Internal Campus Functions)
Collection: `campusevents`. Public `/api/public/*` responses serialize the legacy homepage shape (`startAt`/`endAt`, `status: upcoming|ongoing|past`, plain `category`) while admin APIs return the richer fields below.
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `title` / `slug` | String | `slug` unique, auto-generated from title when omitted |
| `type` | Enum: `event` \| `program` | Distinguishes events from recurring programmes |
| `category` | Enum: `SEMINAR` \| `WORKSHOP` \| `COMPETITION` \| `CAMPUS_FUNCTION` \| `ORIENTATION` \| `INDUSTRIAL_TOUR` | Required |
| `status` | Enum: `DRAFT` \| `PENDING_ADMIN` \| `PUBLISHED` \| `ARCHIVED` | Only `PUBLISHED` + `PUBLIC` appears publicly; CR proposals enter as `PENDING_ADMIN` and are approved/rejected by Admin |
| `visibility` | Enum: `PUBLIC` \| `STUDENTS_ONLY` | `STUDENTS_ONLY` is hidden from public endpoints (404 on detail) |
| `date` | String | `YYYY-MM-DD` in `Asia/Dhaka` (supports Sat–Fri) |
| `endDate` | String (Nullable) | Multi-day series (e.g., Sept 4–5 research series); must be `>= date` |
| `startTime` / `endTime` | String | Zero-padded `HH:mm` in `Asia/Dhaka`; `endTime > startTime` when both set |
| `venue` | String | Room/auditorium or online platform |
| `shortSummary` / `description` | String | Short card summary / sanitized Markdown (raw HTML stripped, dangerous URL schemes neutralized) |
| `speakerName` / `speakerBio` | String | Speaker spotlight data |
| `collaborators` | Array of Strings | e.g., `JTEC Career Club`, `TEA` |
| `registrationUrl` / `registrationDeadline` | String / Date (Nullable) | Optional external RSVP link and deadline |
| `coverImage` | Image subdocument (Nullable) | `{ url, publicId, altText }` stored in Cloudinary (`events`/`programs` subfolder) |
| `gallery` | Array | `{ url, publicId, caption, altText, order }` Cloudinary images, reorderable |
| `order` | Number | Manual display order; ascending on public lists |
| `isFeaturedOnHome` | Boolean | Single-spotlight invariant: featuring one event un-features every other event |
| `featuredBadge` | String | Optional spotlight label |
| `submittedBy` / `approvedBy` | String (Nullable) | User IDs for CR proposal workflow |
| `timestamps` | Date | `createdAt`, `updatedAt` |

*Indexes:* `(status, visibility, order)`, `(date, startTime)`, `(isFeaturedOnHome, order)` plus unique `slug`. Delete endpoints destroy associated Cloudinary cover/gallery assets.

### `Announcement` (Cohort-Scoped Notices & Public Alerts)
Collection: `announcements`.
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `title` / `body` | String | Short notice copy |
| `scope` | Enum: `COHORT` \| `ALL_STUDENTS` \| `PUBLIC` | CRs restricted to `COHORT`; Admin can pick any |
| `cohortId` | ObjectId (Nullable) | Required when `scope = COHORT`; validated against `cohorts` |
| `priority` | Enum: `NORMAL` \| `URGENT` | Urgent surfaces top banner inside portal |
| `expiresAt` | Date (Nullable) | Auto-hides outdated notices; public endpoint only returns active non-expired `PUBLIC` notices |
| `createdBy` | String | User ID |
| `timestamps` | Date | `createdAt`, `updatedAt` |

### `MembershipApplication` (Legacy Archive Only)
Collection: `membershipapplications`.

> **Legacy only:** every STEC student is now a club member by default, and `/join` is new-member sign-up only. No new `MembershipApplication` documents are created. Existing documents are preserved so historical records are never lost, and the old Admin page remains read/reviewable for archive purposes only.

| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `userId` | String (Nullable) | Linked automatically when applicant is signed in |
| `name`, `email`, `phone` | String | Required; `phone` optional in form |
| `studentId` | String | Required, trimmed & uppercase normalized |
| `department` / `batchLabel` | String | Required |
| `preferredWing` | String (Optional) | Selected wing |
| `motivation` | String | Short answer |
| `paymentTxnId` | String (Optional) | Historical field from the retired fee-based flow |
| `status` | Enum: `PENDING` \| `APPROVED` \| `REJECTED` | Legacy Admin-controlled field |
| `reviewedBy` / `reviewNote` | String / String | Legacy Admin trail |
| `timestamps` | Date | `createdAt`, `updatedAt` |

### `DonationConfig` (Voluntary Donations — Separate from SiteContent)
Collection: `donationconfigs`. Singleton document keyed by `key: "singleton"`; every read/write targets `{ key: "singleton" }`.
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `donationsEnabled` | Boolean | Default `true`; when `false`, `POST /api/public/donations` returns `403 DONATIONS_DISABLED` |
| `pageTitle` | String | Default `"Support Career Club STEC"` |
| `pageIntro` | String | Default explains voluntary donations and free automatic club membership |
| `suggestedAmounts` | Number[] | Default `[100, 250, 500, 1000]`; max 12 whole BDT amounts; empty hides quick-select buttons |
| `paymentMethods` | Array | `{ _id, label, type: bkash\|nagad\|rocket\|bank\|other, accountName, accountNumber, branchOrRouting, instructions, isActive, order }`. **Empty by default — never seed fake numbers.** |
| `timestamps` | Date | `createdAt`, `updatedAt` |

### `DonationRecord` (Voluntary Donation Submissions)
Collection: `donationrecords`.
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `userId` | String (Nullable) | Auto-attached from Better Auth session if signed in; never trusted from request body |
| `donorName` | String | Required, trimmed, indexed via search |
| `keepPrivate` | Boolean | Default `true`; Admin-only reference showing the donor preferred privacy |
| `donorType` | Enum: `STUDENT` \| `ALUMNI` \| `FACULTY` \| `GUEST_SPONSOR` | Required |
| `email` / `phone` | String | Optional; email validated when non-empty |
| `amount` | Number | Required, positive BDT, `1–1,000,000` |
| `paymentMethodId` / `paymentMethodLabel` | String (Nullable) / String | Matched against active config when supplied; server copies label |
| `transactionId` | String | Required, trimmed and normalized uppercase; unique index prevents duplicate non-empty submissions (`409 DUPLICATE_TRANSACTION`) |
| `note` | String | Optional donor purpose/message |
| `status` | Enum: `PENDING` \| `VERIFIED` \| `REJECTED` | Always forced `PENDING` on create; Admin review marks `VERIFIED` (Confirmed) or `REJECTED` (Not Matched) |
| `adminNote` | String | Optional internal note from the reviewing Admin |
| `verifiedBy` / `verifiedAt` | String / Date (Nullable) | Set on Admin review |
| `timestamps` | Date | `createdAt`, `updatedAt` |

*Indexes:* unique `transactionId`; `(status, createdAt desc)` and `(createdAt desc)`. Public config endpoints return only title, intro, suggested amounts, and active payment methods sorted by `order`; no donor data, emails, phones, or Transaction IDs are ever public.

### Public CMS & Accountability Collections
Collection names follow Mongoose conventions (`sitecontents`, `mediaassets`, `committeemembers`, `blogposts`, `announcements`, `partnerorgs`, `contactmessages`, `auditlogs`).
- **`SiteContent` (collection `sitecontents`):** Singleton document keyed by `key: "singleton"`; every read/write targets `{ key: "singleton" }`. Fields: legacy homepage copy (`heroEyebrow`, `heroHeadline`, `heroSubheadline`, hero CTA labels/URLs, `announcementText`, `announcementLink`, `announcementIsActive`, `aboutTitle`/`aboutDescription`, `campusTitle`/`campusDescription`, `programmesTitle`/`programmesDescription`, `highlights: [{ label, value, order }]`, `contactEmail`, `contactPhone`, `contactAddress`, `socialLinks: [{ label, url }]`, `footerTagline`) plus editorial extensions (`hero` path labels, `pillarsTitle`/`pillarsIntro`, `pathways*`, `galleryTitle`/`galleryDescription`, `identityStrip`, `storyDeck`, `wings`, `pipeline`, `socials: { facebook, linkedin, instagram, whatsapp }`, `disambiguationLine`, `foundingDate`). Membership fee fields were retired; donation settings live in `DonationConfig`.
- **`MediaAsset` (collection `mediaassets`):** `section` (`banner` \| `campus` \| `gallery`), `title`, `description`, `altText`, `url` (raw Cloudinary secure URL), `publicId`, `order`, `isActive`, `timestamps`. Delivery variants (`banner` 1600, `card` 1000, `portrait` 800, `thumb` 400) are derived on read, never stored.
- **`CommitteeMember` (collection `committeemembers`):** `name`, `group` (`ADVISOR` \| `EXECUTIVE` \| `FOUNDER`), `roleTitle`, `wing`, `department`, `batchLabel`, `bio`, `photo` (Cloudinary image subdocument, nullable → renders `PHOTO PENDING · 4:5`), `linkedinUrl`, `email`, `displayOrder`, `tenureLabel`, `isActive`, `timestamps`.
- **`BlogPost` (collection `blogposts`):** `title`, `slug` (unique), `category` (`CAREER_TIPS` \| `EVENT_RECAP` \| `RESEARCH` \| `NOTICE`), `excerpt`, `contentMarkdown` (sanitized before storage/render), `coverImage` (Cloudinary image subdocument, nullable), `authorName`, `authorRole`, `publishedAt`, `status` (`DRAFT` \| `PUBLISHED`), `timestamps`.
- **`PartnerOrg` (collection `partnerorgs`):** `name`, `type` (`CLUB` \| `ASSOCIATION` \| `CORPORATE` \| `MOU`), `logo` (Cloudinary image subdocument, nullable), `websiteUrl`, `description`, `displayOrder`, `isActive`, `timestamps`.
- **`ContactMessage` (collection `contactmessages`):** `name`, `email`, `subject`, `message`, `isRead`, `isHandled`, `handledBy` (Nullable), `createdAt`, `updatedAt`. Indexed on `(createdAt desc)`.
- **`AuditLog` (collection `auditlogs`):** Append-only, immutable record of sensitive mutations: `actorId`, `actorRole`, `action` (e.g., `CR_HANDOVER`, `USER_UPDATED`, `DONATION_CONFIG_UPDATED`, `DONATION_VERIFIED`, `DONATION_REJECTED`, `OFF_DAY_MARKED`, `RESOURCE_DELETED`, `EVENT_PUBLISHED`, `MEDIA_UPLOADED`), `targetEntity`, `targetId`, `targetCohortId` (Nullable, indexed), `summary`, `createdAt`. Indexed on `(createdAt desc)` and `(targetCohortId, createdAt desc)`. No update/delete endpoints exist.

---

## 4. Data Integrity & Deletion Rules

- **No Silent Hard Deletes on Cohorts:** Cohorts are deactivated (`isActive = false`), never hard-deleted, so students, routines, overrides and study resources keep their scope. No `DELETE /api/admin/cohorts/:id` endpoint exists.
- **Atomic CR Handover:** Changing `cohort.crUserId` (or promoting/demoting a CR) runs in a MongoDB transaction when supported: the previous CR returns to `STUDENT`, the new approved user becomes `CR` bound to the cohort, and any stale CR pointer on another cohort is cleared. `cohortId`-keyed `RoutineSlot`, `ScheduleOverride`, `StudyResource` and approvals are preserved. `ADMIN` and non-`APPROVED` users are rejected as CR candidates.
- **Last-Admin Protection:** A `PATCH /api/admin/users/:id` that would demote, reject, or delete the only approved `ADMIN` fails with `409 LAST_ADMIN_PROTECTION`.
- **Single Spotlight Invariant:** At most one `CampusEvent` has `isFeaturedOnHome = true`; featuring one un-features all others. Public homepage consumes that single spotlight.
- **Off-Day Conflict Guard:** Only one `OFF_DAY` `ScheduleOverride` is allowed per `(cohortId, date)`; duplicates return `409 OFF_DAY_CONFLICT`. All 7 days (`SAT–FRI`) are equal.
- **Orphaned Override Cleanup:** Deleting a `RoutineSlot` detaches `targetSlotId` on referencing overrides (history preserved) and never deletes `OFF_DAY` records.
- **Idempotent Baseline Seed:** `POST /api/admin/seed/baseline` upserts 8 cohorts (4 departments × batches 1–2), 7 PRD-derived events (with no fabricated names/phones/images), and 3 verified partner organizations; re-running creates zero duplicates.
- **No Secrets in Responses/Logs:** Cloudinary credentials and other env secrets are never serialized; audit-log summaries never include secret values.
