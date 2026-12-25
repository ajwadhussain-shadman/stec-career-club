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
| `cohortId` | String (Ref: `Cohort`, Nullable) | **LOCKED (No)** | Set exclusively via validated `/api/onboarding` route or Admin update |
| `studentId` | String (Nullable) | **LOCKED (No)** | Set via `/api/onboarding` (trimmed & uppercase normalized) |
| `isClubMember` | Boolean | **LOCKED (No)** | Default `false`; flipped `true` when Admin approves Membership Application |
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
| `createdAt` / `updatedAt` | Date | Timestamps |

*Unique Index:* Compound unique on `(department, batchNumber)`.

### `RoutineSlot` (Recurring 7-Day Weekly Schedule)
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

*Indexes:* Compound on `(cohortId, dayOfWeek, startTime)`.

### `ScheduleOverride` (Date-Specific Off-Days, Cancellations, Swaps & Extra Classes)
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

### `CampusEvent` (Public Club Events & Internal Campus Functions)
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `title` / `slug` | String | `slug` unique |
| `category` | Enum: `SEMINAR` \| `WORKSHOP` \| `COMPETITION` \| `CAMPUS_FUNCTION` \| `ORIENTATION` \| `INDUSTRIAL_TOUR` | Required |
| `status` | Enum: `DRAFT` \| `PENDING_ADMIN` \| `PUBLISHED` \| `ARCHIVED` | CR submissions enter as `PENDING_ADMIN` |
| `visibility` | Enum: `PUBLIC` \| `STUDENTS_ONLY` | Controls appearance on public `/events` vs `/portal` |
| `date` | String | `YYYY-MM-DD` in `Asia/Dhaka` (supports Sat–Fri) |
| `endDate` | String (Optional) | Multi-day series (e.g., Sept 4–5 research series) |
| `startTime` / `endTime` | String (Optional) | `HH:mm` in `Asia/Dhaka` |
| `venue` | String | Room/auditorium or platform (`Zoom`, `Google Meet`) |
| `summary` / `description` | String | Plain text / sanitized Markdown |
| `speakerName` / `speakerBio` | String (Optional) | Speaker spotlight data |
| `collaborators` | Array of Strings | e.g., `JTEC Career Club`, `TEA` |
| `posterUrl` / `galleryUrls` | String / Array | Static path or validated external HTTPS/Drive URL |
| `registrationUrl` | String (Optional) | External RSVP link if applicable |
| `isFeatured` | Boolean | Hero/featured carousel toggle |
| `submittedBy` / `approvedBy` | String | User IDs |
| `timestamps` | Date | `createdAt`, `updatedAt` |

### `Announcement` (Cohort-Scoped Notices & Public Alerts)
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `title` / `body` | String | Short notice copy |
| `scope` | Enum: `COHORT` \| `ALL_STUDENTS` \| `PUBLIC` | CRs restricted to `COHORT`; Admin can pick any |
| `cohortId` | ObjectId (Nullable) | Required when `scope = COHORT` |
| `priority` | Enum: `NORMAL` \| `URGENT` | Urgent surfaces top banner inside portal |
| `expiresAt` | Date (Optional) | Auto-hides outdated notices |
| `createdBy` | String | User ID |

### `MembershipApplication` (Join CCS Queue)
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `userId` | String (Optional) | Linked if applicant signed in |
| `name`, `email`, `phone` | String | Required |
| `studentId` | String | Required |
| `department` / `batchLabel` | String | Required |
| `preferredWing` | String (Optional) | Selected wing |
| `motivation` | String | Short answer |
| `paymentTxnId` | String (Optional) | Only enabled if club sets a membership fee |
| `status` | Enum: `PENDING` \| `APPROVED` \| `REJECTED` | Admin-controlled |
| `reviewedBy` / `reviewNote` | String (Optional) | Admin trail |

### Public CMS & Accountability Collections
- **`CommitteeMember`:** `name`, `group` (`ADVISOR` | `EXECUTIVE` | `FOUNDER`), `roleTitle`, `wing`, `department`, `batchLabel`, `bio`, `photoUrl` (nullable → renders `PHOTO PENDING · 4:5`), `linkedinUrl`, `email`, `displayOrder`, `tenureLabel`, `isActive`.
- **`BlogPost`:** `title`, `slug` (unique), `category` (`CAREER_TIPS` | `EVENT_RECAP` | `RESEARCH` | `NOTICE`), `excerpt`, `contentMarkdown` (sanitized before render), `coverUrl`, `authorName`, `authorRole`, `publishedAt`, `status` (`DRAFT` | `PUBLISHED`).
- **`PartnerOrg`:** `name`, `type` (`CLUB` | `ASSOCIATION` | `CORPORATE` | `MOU`), `logoUrl` (nullable), `websiteUrl`, `description`, `displayOrder`, `isActive`.
- **`ContactMessage`:** `name`, `email`, `subject`, `message`, `isRead`, `handledBy`, `createdAt`.
- **`SiteSettings`:** Singleton document storing editable club metadata (primary tagline, hero headlines, stat overrides, founding date, social links, public email, membership-fee toggle, gallery items array with captions & display order).
- **`AuditLog`:** Immutable append-only record of sensitive mutations: `actorId`, `actorRole`, `action` (e.g., `CR_PROMOTED`, `STUDENT_APPROVED`, `OFF_DAY_MARKED`, `RESOURCE_DELETED`, `EVENT_PUBLISHED`), `targetEntity`, `targetId`, `targetCohortId`, `summary`, `createdAt`. Indexed on `(createdAt desc)` and `(targetCohortId, createdAt desc)`.

---

## 4. Data Integrity & Deletion Rules

- **No Silent Hard Deletes on Cohorts:** Deactivate (`isActive = false`) instead of deleting any Cohort that holds students, routines, or study resources.
- **CR Revocation Safety:** Demoting a CR updates `user.role = STUDENT` and clears `cohort.crUserId`; all `RoutineSlot`, `ScheduleOverride`, and `StudyResource` documents remain intact for the next CR.
- **Orphaned Override Cleanup:** Deleting a `RoutineSlot` should check for referencing `ScheduleOverride` docs and either mark them detached with a warning or remove future slot-specific overrides (never deleting `OFF_DAY` records).
