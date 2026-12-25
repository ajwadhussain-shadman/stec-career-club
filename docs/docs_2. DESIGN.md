# 2. Design System & Visual Direction

**Aesthetic Direction:** Monochrome Textile Editorial  
**Typography (LOCKED):** **Instrument Sans** (Headings / Display) + **Inter** (Body / UI / Tables)  
**Blurred Backdrop Style (LOCKED):** **Higher Cinema Contrast** (deep translucent charcoal scrim + frosted backdrop blur)  
**Core Motif:** Crisp 1 px hairline rules and subtle woven-grid discipline paired with sharp directional arrows inside solid black buttons.

---

## 1. Design Philosophy

The site must feel calm, architectural, properly spaced, and unmistakably human-crafted—never like generic AI-generated SaaS templates. It draws inspiration from print journals and textile precision (warp-and-weft alignment, measured whitespace, restrained contrast, real photography) while switching smoothly into a fast, zero-distraction utility mode inside the Student, CR, and Admin portals.

---

## 2. Color System

Never use pure `#000000` on pure `#FFFFFF` everywhere—use slightly softened architectural charcoal and alternating warm alabaster surfaces for zero eye strain and quiet depth without heavy drop shadows.

| Token Name | Hex / Value | Usage |
| :--- | :--- | :--- |
| Canvas Primary | `#FFFFFF` | Main content bands, cards, portal timetable cells |
| Canvas Alternate | `#FAFAF9` | Hero band and alternating editorial sections (creates separation without borders/shadows) |
| Surface Subtle | `#F4F4F2` | Inputs, inactive tabs, table header tints, placeholder photo frames |
| Border Hairline | `#E6E6E2` | 1 px dividers between nav bar, event rows, index items, and routine slots |
| Border Strong | `#D4D4CE` | Focused borders, outline buttons, active table highlights |
| Ink Primary / Button Fill | `#111110` | Headlines, primary solid buttons, active day tabs, key dark badges |
| Button Hover Fill | `#272725` | Crisp darken/lift hover feedback without glow effects |
| Ink Secondary | `#52524E` | Body paragraphs, descriptions, venues, speaker bios |
| Ink Muted | `#73736E` | Timestamps, uppercase micro-labels, helper hints (maintains clear readability) |
| Inverse Ink | `#FFFFFF` / `#FAFAF9` | Text and icons on `#111110` buttons and dark modal controls |
| Brand Accent (Reserved) | *Unassigned* | Reserved solely if founder requests 1 subtle accent for active underlines/markers after sending official CCS logo |

### Semantic Status Tints (PORTAL ONLY — Never Decorative)

Reserved strictly for functional state clarity inside `/portal`, `/cr`, `/admin`, and Drive link health notices:

| State | Tone Family | Use Case |
| :--- | :--- | :--- |
| Approved / Scheduled / Live | Muted Forest Green | Approved student status, live event, active routine confirmation |
| Pending / Room Swap / Needs Check | Slate Amber | Pending verification, room swap override, Drive link flagged for review |
| Off-Day / Cancelled / Rejected / Error | Brick Red | Explicit Off-Day banner, cancelled class slot, rejected application, invalid URL |
| Lab / Extra Class / Notice | Cool Slate Gray / Charcoal | Distinguishes Lab vs Theory, Extra Class additions, and cohort notices |

---

## 3. Typography Rules (LOCKED)

| Role | Font Family | Characteristics |
| :--- | :--- | :--- |
| Display, Hero, Page Titles, Section Headings | **Instrument Sans** (Google Fonts variable font, weights `400–700`, width axis `75–100`, italic supported) | Refined neo-grotesque warmth with sharp architectural precision |
| Body Copy, Navigation, Buttons, Forms, Routine Tables | **Inter** (Google Fonts) | Effortless legibility at small mobile sizes and dense timetable layouts |

### Typographic Discipline
- **Skip Intermediate Weights:** Rely primarily on **Regular (400)** for prose/metadata and **SemiBold/Bold (600–700)** for titles, buttons, and table headers. Avoid mixing 400/500/600/700 randomly in the same block.
- **Scale Jump:** Pair generously large, tight-tracked display headlines with calm, open-leading body text.
- **Uppercase Micro-Labels:** Small section tags (e.g., `ABOUT CCS`, `LEVEL 1 · TERM 1`, `UPCOMING`) use generous letter-spacing and muted ink—never oversized colorful pill badges.
- **Tabular Numerals:** Enable OpenType tabular lining figures (`tnum`) on both fonts for live `Asia/Dhaka` clocks, class times, dates, seat counts, and slideshow counters (`01 / 12`) so columns align vertically.
- **Reading Measure:** Cap body paragraphs at roughly **60–65 characters per line**.
- **Single-Line Discipline:** Never color-highlight or italicize one random word inside the hero headline.

---

## 4. Spacing, Radii & Elevation

- **Layout Rhythm:** Generous desktop vertical section padding and wide outer gutters so whitespace does the visual lifting. Alternate full-width white (`#FFFFFF`) and warm alabaster (`#FAFAF9`) bands instead of boxing every section.
- **Border Radius Hierarchy:**
  - Editorial photos & slideshow frames: subtle crisp corners (or sharp editorial edges)
  - Inputs, routine rows, portal cards: modest crisp rounding
  - Primary/secondary buttons: crisp slightly rounded or subtle pill (consistent across the entire site—never mixed randomly)
  - Cinema-blur modals & slide-over drawers: smooth medium-large corner radius with clean inner framing
- **Elevation:** Prefer **1 px `#E6E6E2` hairline borders** and surface tone shifts over heavy box shadows. Shadows belong only on floating modals, drawers, and dropdown menus.
- **Signature Leitmotif:** Clean 1 px horizontal/vertical hairline index dividers paired with a crisp right-pointing arrow inside primary `#111110` buttons (shifting subtly forward on hover).

---

## 5. Section-by-Section Visual Blueprint

### Public Website (Editorial Mode)
- **Top Navbar:** Sticky crisp white bar with subtle translucent backing on scroll and 1 px bottom hairline. Left: CCS logo mark + wordmark. Center/Right: clean concise links (`Home`, `About`, `Events`, `Leadership`, `Blog`, `Contact`, `Portal`), solid `#111110` **Join CCS** button. Mobile: collapsible crisp full-height drawer.
- **Homepage Hero:** Asymmetric split layout on `#FAFAF9`—left column with tight `Instrument Sans` headline, concise one-line tagline, solid `#111110` **Join CCS** button + hairline-outlined **Student Portal** button; right column with tall **transparent-crossfade photo slideshow** (`1 / N` minimal counter). Compact hairline-divided stats strip immediately below (`4 Departments` · `Active Batches` · `Events Held` · `Partner Clubs`).
- **About Section ("Who We Are" + One-by-One Story Deck):** Split composition—sticky numbered list on the left (`01 Mission`, `02 Vision`, `03 Values`, `04 STEC & BUTEX Identity`) paired with a **transparent crossfading panel** on the right advancing cleanly one after another on click, keyboard arrows, or gentle auto-advance (paused on hover/focus).
- **Wings & 4-Stage Membership Pipeline:** Horizontal numbered index rows separated solely by 1 px hairlines (click/hover smoothly reveals wing scope or stage description—no repetitive boxed cards).
- **Events & Campus Functions:** One large horizontal feature card for the next upcoming seminar/function (including Fri/Sat events), followed by a clean 2- or 3-column poster grid with hairline filter tabs (`All`, `Upcoming`, `Past` + type). Opening any event launches the **higher-contrast cinema blur modal**.
- **Leaders (Advisors, EC & Founders):** Minimal tabs with a **sliding underline indicator**, smooth portrait carousel/strip using consistent **4:5 portrait ratio** frames. Clicking any leader opens a cinema-blur profile modal with bio, role, wing, dept, batch, and LinkedIn.
- **Photo Gallery:** Asymmetric editorial filmstrip / slideshow with minimal counter and prev/next controls. Clicking any photo opens a **cinema-contrast dark-blur lightbox** supporting arrow keys, swipe, caption, and Escape close.
- **Partners & Blog Strip:** Calm monochrome-friendly logo row (`JTEC Career Club`, `JTEC Debate Club`, `TEA`, future MoUs) and clean hairline-ruled latest article list.
- **Footer:** Quiet `#FAFAF9` or inverted `#111110` footer with concise club summary, explicit **Sylhet Textile Engineering College (BUTEX-affiliated)** line, quick links, social icons, and South Surma campus location.

### Student, CR & Admin Portals (Utility-First Mode)
- Dial decorative motion down so students check tomorrow's classes in under 2 seconds on hostel Wi-Fi.
- Persistent **7-Day Tab Bar** (`SAT`, `SUN`, `MON`, `TUE`, `WED`, `THU`, `FRI`) — active day rendered in solid `#111110` with white text; **never gray out or hide Friday or Saturday**.
- Clean **Today / Tomorrow** hero cards showing live `Asia/Dhaka` date, tabular start–end times, Theory/Lab badge, room, teacher, and crisp semantic banner for explicit Off-Days or empty/free days.
- Inline Google Drive preview modal reuses the **higher-contrast cinema blur backdrop** so PDFs, Docs, Slides, and Folder views stand out sharply without distracting page clutter.

---

## 6. Motion & Cinema-Blur Choreography

### Approved Lightweight Libraries
- **Motion for React** (`motion` package, imported from `motion/react`) for spring tabs, stagger reveals, card-to-modal expansion, and enter/exit choreography.
- **Embla Carousel** (`embla-carousel-react` + `embla-carousel-fade` + `embla-carousel-autoplay`) for Hero, Leaders, and Photo Gallery slideshows—unstyled, lightweight, fluid touch swipe, clean keyboard/ARIA control.

### Timing, Easing & Behavior Rules
| Interaction | Motion Style | Timing & Feel |
| :--- | :--- | :--- |
| Slideshows (Hero, About Deck, Leaders, Gallery) | Transparent crossfade (`opacity` 0 → 1) + subtle drift (8–14 px travel) | ~0.45–0.6 s transition; calm ~5–6 s autoplay pausing on hover/focus; 1 px progress hairline |
| One-After-One Section Reveals | Subtle upward settle + fade on viewport entry, played **once** | 50–70 ms stagger per sibling; entire group finishes under ~0.5 s |
| Tab Underline Indicators | Shared layout glide under active tab | Taut, crisp, zero rubbery bounce |
| **Card → Modal & Lightbox (Higher Cinema Contrast)** | Backdrop scrim: deep translucent charcoal (`~65–75%` opacity) with **12–16 px frosted backdrop blur**; foreground card expands smoothly with gentle scale (`0.96 → 1`) + opacity fade | Enter ~0.28–0.32 s; Exit slightly faster ~0.18–0.22 s via exit orchestration; closes on Escape, X button, or scrim click; locks body scroll |
| Button Micro-Feedback | Directional arrow shifts ~3 px right; slight surface tone darken | ~0.15 s instant response |

### Mobile Performance & Accessibility Guardrails
- **Never animate blur radius frame-by-frame** (e.g., transitioning `0px` → `14px`). Keep the backdrop blur value fixed and **animate the opacity of the blurred scrim layer**—critical for smooth 60 fps on budget Android phones.
- Honor **`prefers-reduced-motion`**: soften drifts/slides to near-instant opacity fades and disable autoplay.
- Trap keyboard focus inside open modals/lightboxes and restore focus to the triggering card on close.
- Do not overload pages with continuous scroll-hijacking or decorative parallax.

---

## 7. Anti-Slop Ban List (Strict Enforcement)

OpenCode and any designer/developer MUST NOT introduce:
1. Purple, indigo, violet, or rainbow gradients anywhere.
2. Neon glows, blurred colored orbs, floating decorative blobs, or mesh backgrounds.
3. Symmetrical repetitive 3-column "rounded icon + bold heading + 1-line text" card grids stacked down the page.
4. Pure `#000000` ink on `#FFFFFF` with harsh heavy drop shadows on every container.
5. Decorative emojis, sparkle/rocket/lightbulb icons, or random colorful status pills on public marketing pages.
6. Default unstyled library aesthetics (generic blue links, default carousel arrows, default browser alert dialogs).
7. Bouncing cartoon springs or every paragraph slowly flying in on scroll.
8. Fake placeholder stock portraits, cartoon avatars, or invented committee member names.

### Asset Fallback Rule (While Waiting for Founder Assets)
Where real photos or logos are not yet supplied, render crisp **`#F4F4F2` aspect-ratio frames** with subtle hairline borders and minimal uppercase monospace/tabular labels (e.g., `PHOTO PENDING · 4:5`, `CCS LOGO SLOT`, `EVENT POSTER · 16:9`). When real images arrive, swap them into the centralized data config without touching layout code.
