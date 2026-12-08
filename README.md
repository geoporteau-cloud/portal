# GIC Platform — Phase 1 (Core platform)

Geoporte International Connect. Next.js 15 (App Router) + MongoDB (Mongoose), Tailwind CSS v4, JavaScript.
The design follows the approved prototype (`GIC_Platform_Prototype.html`).

## What Phase 1 includes

| Area | What works |
|---|---|
| Accounts | Sign up (candidates), log in, log out, email verification, forgot / reset password, 7-day session cookie (httpOnly JWT) |
| Roles | Candidate, Consultant, GIC Admin. Each area (`/candidate`, `/consultant`, `/admin`) is guarded by `middleware.js` and every API checks the role again |
| Member ID | Sequential `GIC-PK-10001`, `GIC-PK-10002` … created at sign-up |
| Candidate profile | About you, academic record with verification status (only GIC can set status; editing an entry resets it to Pending), completeness % |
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
  candidate/     dashboard, profile, find, sessions, messages, library
  consultant/    queue, availability, profile, messages
  admin/         members
  login, register, forgot, reset, verify, terms, privacy
components/      AppShell (nav per role), Inbox, SessionsTable, AuthForm, Brand, LegalPage
lib/             db, models, auth, mail, storage, options (dropdown lists), http, client
scripts/seed.mjs
middleware.js    role guard
```

## Backups

```bash
npm run backup                          # database + uploads -> backups/<timestamp>/
npm run restore -- backups/<timestamp>  # fills empty collections only
```

Schedule `npm run backup` daily (cron or cPanel "Cron Jobs") and copy the folder off the server.

## Things to replace with the client's material
- `lib/options.js` — final discipline, country and experience lists
- `app/terms`, `app/privacy` — final legal text (currently placeholders)
- `app/candidate/library/page.js` — final resource links
- Seed consultants → real consultant profiles
