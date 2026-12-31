# GIC Platform — Phases 1 to 3 (Core platform, AI assessment and training, Admin console)

Geoporte International Connect. Next.js 15 (App Router) + MongoDB (Mongoose), Tailwind CSS v4, JavaScript.
The design follows the approved prototype (`GIC_Platform_Prototype.html`).

## What Phase 1 includes

| Area | What works |
|---|---|
| Accounts | Sign up (candidates), log in, log out, email verification, forgot / reset password, 7-day session cookie (httpOnly JWT) |
| Roles | Candidate, Consultant, GIC Admin. Each area (`/candidate`, `/consultant`, `/admin`) is guarded by `middleware.js` and every API checks the role again |
| Member ID | Sequential `GIC-PK-10001`, `GIC-PK-10002` … created at sign-up |
| Candidate profile | About you, academic record with verification status (only GIC can set status; editing an entry resets it to Pending), completeness % with a list of what is missing |
| Document vault | Upload PDF / DOCX / JPG / PNG up to 20 MB, stored outside the public folder and served only to the owner or an admin |
| Dashboard | 7-step journey, score cards and domain table (placeholders until Phase 2), band ladder, next session or recommended consultants |
| Consultants | Directory with filters (country, discipline, 30/60 min, this week / 30 days), slots shown in Pakistan time |
| Booking | Pick a slot → confirm. Slot is claimed atomically (no double booking), max 2 upcoming sessions per candidate, confirmation message + email |
| Consultant side | Profile editor, availability (enter in own time zone), session queue |
| Messages | Inbox; candidates and consultants can message each other once they have a booking; system messages from GIC |
| Library | Resource library with official links |
| Admin | Basic member register with search and counts (full console is Phase 3) |

### Not in Phase 1 (by design)
- **Payment gateway.** Bookings are confirmed without payment for now. See the comment in `app/api/bookings/route.js` for where the gateway plugs in (create as "Pending payment" → gateway → webhook confirms).
- **AI assessment, consultant scorecard, training plan** → Phase 2. The data fields (`rawScore`, `verifiedScore`) already exist.
- **Full admin console** → Phase 3.

## Phase 2: AI assessment and training

| Area | What works |
|---|---|
| Consent | Candidates agree to AI processing before any AI step runs (`/candidate/assessment`) |
| AI document checks | Claude reads each uploaded PDF / image / DOCX, extracts key facts, compares them with the profile and raises flags. Clean documents become Checked; anything unreadable, of the wrong type, mismatched or flagged goes to GIC's review queue. The AI never rejects a document. Max 3 checks per document |
| Profile review | Scores **Experience** and **Credentials** (1–5) from the CV, academic record and document checks |
| English writing | One timed-style writing task per discipline, scored on task, coherence, vocabulary and grammar, with an indicative band and corrections. One attempt per 7 days |
| Adaptive technical test | 10 multiple-choice questions generated for the candidate's discipline. Correct answers raise the next difficulty, wrong ones lower it. The answer key never leaves the server. One test per 30 days |
| Consultant prep pack and scorecard | After a booking the consultant sees the AI findings and documents, then scores all six domains 1–5 (editable for 72 hours). The booking becomes Completed |
| Scores | AI score = the four AI domains rescaled to 100. Consultant score = six domains weighted to 100. **Verified = 0.40 × AI + 0.60 × consultant.** Bands: Green 75+, Amber 50–74, Red below 50. An integrity flag set by GIC forces Red |
| Training plan | Claude builds a prioritised plan (actions, weeks, milestones, pathway notes) from the scores and feedback. Provisional until the verified score exists, then refresh |
| Admin review queue | `/admin/review`: GIC clears or rejects flagged documents, sets each academic entry's verification status, and sets integrity. The AI only raises leads; people decide |

### Turning the AI on

Set `ANTHROPIC_API_KEY` (an account in GIC's name) in the environment. `AI_MODEL` defaults to `claude-opus-5-5`; pick a cheaper model to lower cost per candidate. For development without a key, set `AI_MOCK=1` and run `npm run dev`: you get clearly labelled fake results (mock mode is disabled when `NODE_ENV=production`).

All AI calls go through `lib/ai.js`; prompts and rubrics are in `lib/engine.js`; weights and the score formula are in `lib/scoring.js`. Uploaded documents and answers are wrapped as untrusted data in every prompt, and outputs are schema-validated and clamped before they touch a score.

**Design notes**
- The AI cannot assess communication/presence or professional readiness from documents, so those two domains are scored by the consultant only.
- Rate limits are in memory (single Node server). Per-document, per-week and per-month attempt limits are stored in the database.
- Not in Phase 2: payment (still none), full admin console (Phase 3), online payment.

## Phase 3: Admin console

All pages are under `/admin` and every API checks the admin role again.

| Page | What works |
|---|---|
| Overview | Queues needing attention (flagged documents, entries to verify, eligible candidates, placements in progress), candidate journey funnel, band counts, recent admin activity |
| Members | Search and filter by discipline, country, stage, band; paging (25 per page); CSV export. Member page shows scores by domain, profile, documents with AI flags, sessions, assessment and plan status, internships; admin can add a private note and set integrity |
| Review queue | (Phase 2) flagged documents, academic verification, integrity |
| Consultant panel | Add a consultant (they get an email link, valid 7 days, to set a password), set status (Verifying, Calibrated, Watch, Recalibrate), listing and fees, resend invite. Shows each consultant's average gap versus the AI score and suggests a review when it stays above 12 points over at least 3 candidates. A Verifying consultant can't be listed |
| Institutes | Partner universities, training institutes and employers: contacts, disciplines, active flag, placement counts. An institute with placements can only be deactivated |
| Internship pipeline | Stages: Shortlisted, Referred, Interviewing, Offer, Placed, Not placed, with history and private notes. Candidate is messaged at each stage after Shortlisted. CSV export |
| Reports | Filters and "Save as PDF" (browser print). Funnel, averages by domain, breakdown by discipline and country, sessions booked per week, pipeline by stage, AI usage by feature (tokens, calls, optional cost estimate) |

**Internship eligibility.** A candidate can be put forward only if the verified score is at least 50 (`ELIGIBLE_MIN_SCORE`), integrity is Clear, and the candidate agreed (dashboard button) to share their profile with partner institutes. The candidate can withdraw agreement at any time; this stops new referrals.

**AI cost report.** Every AI call logs its token use. To show an estimated cost, set `AI_PRICE_IN_PER_MTOK` and `AI_PRICE_OUT_PER_MTOK` (USD per million tokens for the model you use). The real bill is on the Anthropic console.

**Notes.** Private GIC notes (`adminNote`) are never returned by candidate APIs. CSV exports guard against spreadsheet formula injection, and every export and admin change is written to the activity log. Not built: suspending or deleting accounts (needs session invalidation), a separate admin-user manager (admins are created with `npm run seed` or in the database).

## Client feedback round

| Area | What works |
|---|---|
| Document workflow | Every upload reaches the admin review queue, with or without AI. GIC verifies, rejects or raises a query with a reason; the member replies or uploads a new version. Old versions and the full history are kept |
| Sessions | Cancel, reschedule (the old slot reopens), meeting link, member feedback, repeat and edit slots, consultant history. Admin sees all of them at `/admin/sessions` |
| Payments | Recorded by hand by GIC (member payment and consultant payout). No online gateway |
| Notifications | One system for all three dashboards (`lib/notify.js`), also sent by email when SMTP is set |
| Reminders | `instrumentation.js` checks every 5 minutes for upcoming sessions and overdue scorecards while the server runs. `REMINDERS_OFF=1` turns it off |
| Courses | Recommendations, enrolment and progress; managed at `/admin/courses` |
| Library | Search and filters; links managed at `/admin/library` |
| Internships | Opportunities with minimum score, positions and deadline; members see them and give or withdraw consent |
| Scorecards | Drafts, recommendations and scoring criteria |
| Admin | Duplicate check, activity log with filters, counts that open the matching list |

## On Vercel

Uploads are stored in MongoDB (4 MB per file) because Vercel has no permanent disk. Reminders run while someone has a dashboard open, plus once a day through `vercel.json` when `CRON_SECRET` is set.

## Tests

```bash
npm test                                    # everything
npm test -- tests/e2e/documents.test.mjs    # one file
```

Tests use a throwaway in-memory database, fake AI results and no email. They never touch the database in `.env`. The first run downloads a MongoDB binary.

## Run it locally


```bash
npm install
cp .env.example .env.local      # then fill in MONGODB_URI and JWT_SECRET
npm run seed                    # admin, 4 sample consultants with slots, 1 sample candidate
npm run dev                     # http://localhost:3000
```

Seed logins (password `ChangeMe123!` unless you set `SEED_PASSWORD`):

| Role | Email |
|---|---|
| Admin | admin@geoporteconnect.com |
| Consultant | s.ambil@example.com |
| Candidate | ayesha.khan@example.com |

With `SMTP_HOST` empty, emails (verification, reset, booking) are printed in the terminal, so you can copy the links.

## Deploy (client's hosting)

The build uses `output: "standalone"`, which runs on any Node 20+ host (GoDaddy cPanel "Setup Node.js App", a VPS, etc.).

```bash
npm run build
# upload: .next/standalone/*  +  .next/static → .next/standalone/.next/static  +  public (if any)
# start file: server.js     env vars: same as .env.example
```

- Set `UPLOAD_DIR` to a folder that survives redeploys (outside the app folder), or move storage to S3 / Cloudflare R2 by replacing the three functions in `lib/storage.js`.
- MongoDB Atlas cluster, SMTP account and hosting must be in **GIC's name** (contract clause 4).
- Use HTTPS in production; the session cookie is `secure` when `NODE_ENV=production`.

## Project map

```
app/
  api/           auth/*, me, profile, documents, consultants, consultant/*, bookings, messages, admin/members
  candidate/     member pages
  consultant/    consultant pages
  admin/         GIC admin pages
  login, register, forgot, reset, verify, terms, privacy
components/      AppShell (nav per role), Inbox, SessionsTable, AuthForm, Brand, LegalPage
lib/             db, models, auth, mail, storage, options (dropdown lists), http, client
scripts/         seed, backup, restore, test
tests/           unit and end-to-end tests
instrumentation.js  starts the reminders
middleware.js    role guard
```

## Backups

```bash
npm run backup                          # database + uploads -> backups/<timestamp>/
npm run restore -- backups/<timestamp>  # fills empty collections only
```

Backups are not scheduled by the app. Schedule `npm run backup` daily (cron or cPanel "Cron Jobs") and copy the folder off the server.

## Things to replace with the client's material
- `lib/options.js` — final discipline, country and experience lists
- `app/terms`, `app/privacy` — final legal text (currently placeholders)
- `/admin/library` — final resource links (starter list in `lib/library.js`)
- Seed consultants → real consultant profiles
