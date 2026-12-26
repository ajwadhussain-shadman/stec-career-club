#!/usr/bin/env node
/**
 * Idempotent, read-checked sync of verified Career Club STEC (CCS) facts into
 * live MongoDB. Dry-run by default; pass --apply to write.
 *
 * Safety:
 * - Only updates SiteContent fields whose current value is one of the known
 *   placeholder defaults (or already the target value). Custom admin text is
 *   never overwritten.
 * - Upserts missing partners and verified events by stable keys; never writes
 *   fake phone numbers, emails, photos, venues, or registration links.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { MongoClient } from "mongodb";

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: path.join(backendRoot, ".env"), quiet: true });

const apply = process.argv.includes("--apply");
if (!process.env.MONGODB_URI) {
  console.error("MONGODB_URI is missing in backend/.env");
  process.exit(1);
}

const CLUB_NAME = "Career Club STEC (CCS)";
const COLLEGE_NAME = "Sylhet Textile Engineering College";
const CAMPUS_ADDRESS = "Sylhet Textile Engineering College, South Surma, Sylhet";
const FACEBOOK_URL = "https://www.facebook.com/share/1FhXLPkBur/";
const SEMINAR_SPEAKER = "Dr. Pratim Sikdar, PhD";
const SEMINAR_BIO = "University of Georgia / PPG Aerospace";
const SEMINAR_VENUE = "Online (virtual session)";

const OLD_SITE_COPY = {
  heroEyebrow: ["Sylhet Textile Engineering College", ""],
  heroHeadline: ["Shaping Sylhet's Next Textile Leaders.", ""],
  heroSubheadline: [
    "A student-led career community at Sylhet Textile Engineering College connecting classrooms to industry through workshops, CV clinics, and real exposure.",
    "",
  ],
  aboutTitle: ["Why Join Now", ""],
  aboutDescription: [
    "A founding chapter built to connect STEC students with the textile industry from day one. We are starting small, thinking long-term, and opening every door we can for our first members.",
    "",
  ],
  campusDescription: [
    "Classrooms, labs and shared spaces at Sylhet Textile Engineering College where the founding chapter meets, learns and builds.",
    "",
  ],
  programmesDescription: [
    "Workshops, career clinics, factory visits and campus sessions — published here as they are announced.",
    "",
  ],
  galleryTitle: ["From the First Chapter", ""],
  galleryDescription: [
    "Workshops, campus moments and student-led events as they happen.",
    "",
  ],
  identityStrip: [
    "Yarn Engineering, Fabric Engineering, Wet Process Engineering, Apparel Engineering, Affiliated with BUTEX, Founding Cohort",
    "",
  ],
  footerTagline: ["Building confident textile professionals together.", ""],
  disambiguationLine: [
    "Sylhet Textile Engineering College (STEC) — a founding chapter affiliated with BUTEX.",
    "",
  ],
  contactAddress: ["", "Sylhet Textile Engineering College, Sylhet"],
};

const NEW_SITE_COPY = {
  heroEyebrow: CLUB_NAME,
  heroHeadline: "Connecting Students with Opportunities, Knowledge & Careers.",
  heroSubheadline:
    "A student-led career community at Career Club STEC (CCS), Sylhet Textile Engineering College, South Surma, Sylhet.",
  aboutTitle: "Dream → Plan → Achieve",
  aboutDescription:
    "Career Club STEC (CCS) is a student-led club founded on 5 March 2026 at Sylhet Textile Engineering College, South Surma, Sylhet. Since launch we have hosted seminars, workshops, and inter-college collaborations, and welcomed the college's 2nd batch at Orientation & Fresher Reception 2026.",
  campusDescription:
    "Classrooms, labs and shared spaces at Sylhet Textile Engineering College, South Surma, Sylhet, where Career Club STEC (CCS) meets, learns and builds.",
  programmesDescription:
    "Workshops, seminars, career sessions and campus events — published here as they are announced.",
  galleryTitle: "Moments at Career Club STEC (CCS)",
  galleryDescription:
    "Seminars, workshops, campus moments and student-led events from Career Club STEC (CCS).",
  identityStrip:
    "Yarn Engineering, Fabric Engineering, Wet Process Engineering, Apparel Engineering, Affiliated with BUTEX, Open to All Batches",
  footerTagline: "Learn. Explore. Connect. Grow.",
  disambiguationLine: `${CLUB_NAME} · ${CAMPUS_ADDRESS}.`,
  contactAddress: CAMPUS_ADDRESS,
};

const OLD_ROADMAP_TITLES = [
  "Founding Semester",
  "Skill Building",
  "Industry Exposure",
];
const NEW_ROADMAP = [
  {
    stage: "STEP 01",
    title: "Club Founded",
    description:
      "Founded on 5 March 2026 to connect students with opportunities, knowledge and careers.",
    order: 0,
  },
  {
    stage: "STEP 02",
    title: "Skill Building",
    description: "Workshops, seminars, CV clinics, and peer practice circles.",
    order: 1,
  },
  {
    stage: "STEP 03",
    title: "Industry Exposure",
    description: "Mill visits, guest talks, and industry connections.",
    order: 2,
  },
];

const VERIFIED_PARTNERS = [
  {
    name: "JTEC Career Club",
    type: "CLUB",
    description: "Official club partner for Textile Olympiad 5.0.",
    displayOrder: 0,
  },
  {
    name: "JTEC Debate Club",
    type: "CLUB",
    description: "Collaboration on the Personal Branding Masterclass.",
    displayOrder: 1,
  },
  {
    name: "Textile Engineers Association (TEA)",
    type: "ASSOCIATION",
    description: "Partnership supporting Orientation & Fresher Reception 2026.",
    displayOrder: 2,
  },
];

const VERIFIED_EVENTS = [
  {
    matchSlugs: ["linkedin-profile-building-workshop-session-01"],
    title: "LinkedIn Profile Building Workshop — Session 01",
    slug: "linkedin-profile-building-workshop-session-01",
    category: "WORKSHOP",
    date: "2026-07-17",
    endDate: null,
    startTime: "",
    endTime: null,
    venue: "",
    collaborators: [],
    speakerName: "",
    speakerBio: "",
    shortSummary: "Session 01 of the LinkedIn Profile Building Workshop.",
    description:
      "LinkedIn Profile Building Workshop — Session 01, completed on 17 July 2026.",
    order: 0,
  },
  {
    matchSlugs: ["personal-branding-masterclass"],
    title: "Personal Branding Masterclass",
    slug: "personal-branding-masterclass",
    category: "WORKSHOP",
    date: "2026-07-31",
    endDate: null,
    startTime: "",
    endTime: null,
    venue: "",
    collaborators: ["JTEC Debate Club"],
    speakerName: "",
    speakerBio: "",
    shortSummary: "Collaboration with JTEC Debate Club on personal branding.",
    description:
      "Career Club STEC (CCS) collaborated with JTEC Debate Club for a Personal Branding Masterclass. The date 31 July 2026 is noted as the announcement date; the exact event date was not stated.",
    order: 1,
  },
  {
    matchSlugs: ["freshers-seminar-career-opportunities-textile-sector"],
    title: "Freshers' Seminar: Career Opportunities in the Textile Sector",
    slug: "freshers-seminar-career-opportunities-textile-sector",
    category: "SEMINAR",
    date: "2026-09-03",
    endDate: null,
    startTime: "",
    endTime: null,
    venue: "",
    collaborators: [],
    speakerName: "",
    speakerBio: "",
    shortSummary:
      "Career discussion, documentary screening and CCS key ring distribution for freshers.",
    description:
      "Freshers' Seminar: Career Opportunities in the Textile Sector — posted 3 September 2026. Included a career discussion, documentary screening, and CCS key ring distribution for freshers.",
    order: 5,
  },
  {
    matchSlugs: [
      "higher-study-research-series-2026",
      "seminar-fully-funded-ms-phd-usa-2026",
    ],
    title: "Seminar: How to Secure a Fully Funded MS or PhD in the USA",
    slug: "seminar-fully-funded-ms-phd-usa-2026",
    category: "SEMINAR",
    date: "2026-09-04",
    endDate: null,
    startTime: "22:00",
    endTime: "23:30",
    venue: SEMINAR_VENUE,
    collaborators: [],
    speakerName: SEMINAR_SPEAKER,
    speakerBio: SEMINAR_BIO,
    shortSummary:
      "Virtual seminar on securing a fully funded MS or PhD in the USA.",
    description:
      "Virtual seminar on how to secure a fully funded MS or PhD in the USA, held on 4 September 2026 from 10:00 to 11:30 PM BST (22:00–23:30 Asia/Dhaka). Speaker: Dr. Pratim Sikdar, PhD — University of Georgia / PPG Aerospace.",
    order: 6,
  },
  {
    matchSlugs: ["seminar-building-research-journey-undergraduate-2026"],
    title: "Seminar: Building Your Research Journey as an Undergraduate",
    slug: "seminar-building-research-journey-undergraduate-2026",
    category: "SEMINAR",
    date: "2026-09-05",
    endDate: null,
    startTime: "22:00",
    endTime: "23:30",
    venue: SEMINAR_VENUE,
    collaborators: [],
    speakerName: SEMINAR_SPEAKER,
    speakerBio: SEMINAR_BIO,
    shortSummary:
      "Virtual seminar on building a research journey as an undergraduate.",
    description:
      "Virtual seminar on building your research journey as an undergraduate, held on 5 September 2026 from 10:00 to 11:30 PM BST (22:00–23:30 Asia/Dhaka). Speaker: Dr. Pratim Sikdar, PhD — University of Georgia / PPG Aerospace.",
    order: 7,
  },
];

const OTHER_EVENT_ORDER = [
  { slug: "textile-olympiad-5-0", order: 2 },
  { slug: "orientation-fresher-reception-2026", order: 3 },
  { slug: "academic-highlight-level-1-term-1-top-performers", order: 4 },
];

function normalize(value) {
  return typeof value === "string" ? value.trim() : value;
}

function sameValue(a, b) {
  const left = normalize(a);
  const right = normalize(b);
  if (Array.isArray(left) && Array.isArray(right)) {
    return JSON.stringify(left) === JSON.stringify(right);
  }
  return left === right;
}

async function main() {
  const client = new MongoClient(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 15000,
  });
  await client.connect();
  const db = client.db(process.env.MONGODB_DB_NAME || "ccs_stec");
  const summary = {
    mode: apply ? "applied" : "dry-run",
    db: db.databaseName,
    siteContentUpdatedFields: [],
    siteContentSkippedFields: [],
    siteContentAlreadyCurrentFields: [],
    roadmapUpdated: false,
    roadmapSkipped: false,
    socialsFacebookUpdated: false,
    socialsFacebookSkipped: false,
    events: [],
    partners: [],
  };

  const contentCol = db.collection("sitecontents");
  const content = await contentCol.findOne({ key: "singleton" });
  if (!content) throw new Error("SiteContent singleton not found");
  const contentSet = {};

  for (const [field, next] of Object.entries(NEW_SITE_COPY)) {
    const current = content[field];
    if (sameValue(current, next)) {
      summary.siteContentAlreadyCurrentFields.push(field);
    } else if ((OLD_SITE_COPY[field] ?? []).some((old) => sameValue(current, old))) {
      contentSet[field] = next;
      summary.siteContentUpdatedFields.push(field);
    } else {
      summary.siteContentSkippedFields.push({
        field,
        reason: "Current value is custom or unexpected; left untouched.",
      });
    }
  }

  const currentPipeline = Array.isArray(content.pipeline)
    ? content.pipeline.map((item, index) => ({
        stage: item.stage,
        title: item.title,
        description: item.description,
        order: Number.isFinite(item.order) ? item.order : index,
      }))
    : [];
  if (sameValue(currentPipeline, NEW_ROADMAP)) {
    summary.roadmapUpdated = false;
  } else if (
    currentPipeline.length === 0 ||
    (currentPipeline.length === OLD_ROADMAP_TITLES.length &&
      currentPipeline.every(
        (item, index) =>
          item.title === OLD_ROADMAP_TITLES[index] &&
          (item.stage === `STEP 0${index + 1}` || item.stage === ""),
      ))
  ) {
    contentSet.pipeline = NEW_ROADMAP;
    summary.roadmapUpdated = true;
  } else {
    summary.roadmapSkipped = true;
  }

  const currentFacebook = content.socials?.facebook ?? "";
  if (sameValue(currentFacebook, FACEBOOK_URL)) {
    // already set
  } else if (sameValue(currentFacebook, "") || sameValue(currentFacebook, "https://facebook.com/yourclub")) {
    contentSet["socials.facebook"] = FACEBOOK_URL;
    summary.socialsFacebookUpdated = true;
  } else {
    summary.socialsFacebookSkipped = true;
  }

  if (apply && Object.keys(contentSet).length > 0) {
    await contentCol.updateOne(
      { key: "singleton" },
      { $set: { ...contentSet, updatedAt: new Date() } },
    );
  }

  const partnerCol = db.collection("partnerorgs");
  for (const partner of VERIFIED_PARTNERS) {
    const existing = await partnerCol.findOne({ name: partner.name });
    if (existing) {
      summary.partners.push({ name: partner.name, action: "exists" });
      continue;
    }
    summary.partners.push({ name: partner.name, action: "insert" });
    if (apply) {
      const now = new Date();
      await partnerCol.insertOne({
        name: partner.name,
        type: partner.type,
        logo: null,
        websiteUrl: "",
        description: partner.description,
        displayOrder: partner.displayOrder,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  const eventCol = db.collection("campusevents");
  for (const event of VERIFIED_EVENTS) {
    const existing = await eventCol.findOne({ slug: { $in: event.matchSlugs } });
    const fields = {
      title: event.title,
      slug: event.slug,
      type: "event",
      category: event.category,
      status: "PUBLISHED",
      visibility: "PUBLIC",
      date: event.date,
      endDate: event.endDate,
      startTime: event.startTime,
      endTime: event.endTime,
      venue: event.venue,
      shortSummary: event.shortSummary,
      description: event.description,
      speakerName: event.speakerName,
      speakerBio: event.speakerBio,
      collaborators: event.collaborators,
      order: event.order,
      isFeaturedOnHome: false,
      featuredBadge: "",
    };
    if (existing) {
      const changedFields = Object.entries(fields).filter(
        ([key, value]) => !sameValue(existing[key], value),
      );
      if (changedFields.length === 0) {
        summary.events.push({ title: event.title, action: "exists" });
      } else {
        summary.events.push({
          title: event.title,
          action:
            existing.slug === event.slug
              ? `update:${changedFields.map(([key]) => key).join(",")}`
              : `rename:${existing.slug}`,
        });
        if (apply) {
          await eventCol.updateOne(
            { _id: existing._id },
            { $set: { ...fields, updatedAt: new Date() } },
          );
        }
      }
    } else {
      summary.events.push({ title: event.title, action: "insert" });
      if (apply) {
        const now = new Date();
        await eventCol.insertOne({
          ...fields,
          registrationUrl: "",
          registrationDeadline: null,
          coverImage: null,
          gallery: [],
          submittedBy: null,
          approvedBy: null,
          createdAt: now,
          updatedAt: now,
        });
      }
    }
  }

  for (const item of OTHER_EVENT_ORDER) {
    const existing = await eventCol.findOne({ slug: item.slug });
    if (!existing || existing.order === item.order) continue;
    summary.events.push({ title: existing.title, action: `order:${existing.order}->${item.order}` });
    if (apply) {
      await eventCol.updateOne(
        { _id: existing._id },
        { $set: { order: item.order, updatedAt: new Date() } },
      );
    }
  }

  console.log(JSON.stringify(summary, null, 2));
  await client.close();
}

await main();
