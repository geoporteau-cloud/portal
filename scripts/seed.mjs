/*
 * Creates an admin, sample consultants with open slots, and one sample candidate.
 * Run: npm run seed   (reads .env.local)
 * Safe to run again: existing accounts are left as they are.
 * Change the passwords below, or log in and reset them, before giving anyone access.
 */
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const uri = process.env.MONGODB_URI;
if (!uri) throw new Error("MONGODB_URI is not set");
await mongoose.connect(uri);

const db = mongoose.connection.db;
const users = db.collection("users");
const consultants = db.collection("consultantprofiles");
const candidates = db.collection("candidateprofiles");
const counters = db.collection("counters");

const PASSWORD = process.env.SEED_PASSWORD || "ChangeMe123!";
const hash = await bcrypt.hash(PASSWORD, 12);
const now = new Date();

async function upsertUser(doc) {
  const found = await users.findOne({ email: doc.email });
  if (found) return found._id;
  const { insertedId } = await users.insertOne({ ...doc, passwordHash: hash, emailVerified: true, createdAt: now, updatedAt: now });
  console.log("created", doc.role, doc.email);
  return insertedId;
}

/* Open slots over the next 3 weeks at 18:00 local time on weekdays (approximate UTC offsets for seeding). */
function makeSlots(utcHour, minutes) {
  const out = [];
  for (let d = 2; d <= 21; d++) {
    const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + d, utcHour, 0));
    if ([0, 6].includes(day.getUTCDay())) continue;
    if (d % 2) out.push({ _id: new mongoose.Types.ObjectId(), start: day, minutes, booked: false });
  }
  return out;
}

await upsertUser({ name: "Programme Operator", email: "admin@geoporteconnect.com", role: "admin" });

const panel = [
  { name: "Sana Ambil", email: "s.ambil@example.com", title: "Dr", credential: "CPEng", city: "Melbourne", country: "Australia", timeZone: "Australia/Melbourne", discipline: "Civil & structural", years: 12, rating: 4.8, sessions: 31, status: "Calibrated", utc: 7, bio: "Stormwater, culverts and retaining structures. Reviews submissions to Melbourne Water." },
  { name: "Nadia Khan", email: "n.khan@example.com", title: "", credential: "CEng", city: "London", country: "United Kingdom", timeZone: "Europe/London", discipline: "Geotechnical", years: 15, rating: 4.6, sessions: 24, status: "Calibrated", utc: 14, bio: "Ground investigation and foundation design on UK rail projects." },
  { name: "Alistair Oakes", email: "a.oakes@example.com", title: "", credential: "P.Eng", city: "Calgary", country: "Canada", timeZone: "America/Edmonton", discipline: "Transport", years: 9, rating: 4.9, sessions: 17, status: "Recalibrate", utc: 15, bio: "Highway and intersection design in Alberta." },
  { name: "James Whitford", email: "j.whitford@example.com", title: "", credential: "CPEng", city: "Auckland", country: "New Zealand", timeZone: "Pacific/Auckland", discipline: "Structural · seismic", years: 18, rating: 4.7, sessions: 9, status: "Watch", utc: 5, bio: "Seismic assessment and strengthening of existing buildings." },
];

for (const c of panel) {
  const id = await upsertUser({ name: c.name, email: c.email, role: "consultant" });
  if (!(await consultants.findOne({ user: id }))) {
    const { utc, name, email, ...p } = c;
    await consultants.insertOne({ user: id, ...p, fee60: 100, fee30: 50, listed: true, slots: [...makeSlots(utc, 60), ...makeSlots(utc + 1, 30)], createdAt: now, updatedAt: now });
  }
}

const cand = await users.findOne({ email: "ayesha.khan@example.com" });
if (!cand) {
  const c = await counters.findOneAndUpdate({ _id: "member-PK" }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: "after" });
  const seq = 10000 + ((c?.value ?? c)?.seq ?? 1);
  const id = await upsertUser({ name: "Ayesha Khan", email: "ayesha.khan@example.com", role: "candidate", memberId: `GIC-PK-${seq}` });
  await candidates.insertOne({
    user: id, discipline: "Civil", targetCountry: "Australia", university: "NUST Islamabad", graduationYear: 2022, experience: "2 to 5 years", phone: "",
    academics: [
      { _id: new mongoose.Types.ObjectId(), stage: "Year 10 / 12", institution: "Federal Board", result: "A grade", status: "Verified" },
      { _id: new mongoose.Types.ObjectId(), stage: "BE Civil", institution: "NUST · HEC recognised", result: "CGPA 3.41 / 4.00", status: "Verified" },
      { _id: new mongoose.Types.ObjectId(), stage: "IELTS Academic", institution: "British Council", result: "Band 7.0 · 2025", status: "Verified" },
      { _id: new mongoose.Types.ObjectId(), stage: "PEC registration", institution: "Pakistan Engineering Council", result: "CIVIL/48213", status: "Query raised" },
    ],
    integrity: "Clear", rawScore: null, verifiedScore: null, createdAt: now, updatedAt: now,
  });
}

console.log(`\nDone. Seed accounts use the password: ${PASSWORD}`);
await mongoose.disconnect();
