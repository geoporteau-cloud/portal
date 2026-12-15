/*
 * Creates an admin, the real consultant panel, and one sample candidate.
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

/* Not used for the real panel (no availability supplied). Kept for creating test slots on demand. */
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

/*
 * Real consultant panel, from GIC_Master_Workbook_Rev0 (Consultants sheet).
 * Only consultants approved by Qaiser Hayat with an email on file are created. Nothing is guessed:
 * availability is not supplied yet, so no slots are created (consultants enter their own).
 * Status is "Verifying" and listed is false until GIC calibrates them; set both in /admin/consultants.
 * Not created yet (no email or details supplied, status "Details pending"):
 *   GIC-C-003 Dr Rehan Yousaf (Germany, aerodynamics for tunnels), GIC-C-004 Dr Bilal Farooq (Canada, transport),
 *   GIC-C-005 Dr Salwa Yassin (UAE, geotechnical), GIC-C-006 Mansoor (software and IT), GIC-C-007 Asif (software and IT).
 * Add each from /admin/consultants once Qaiser Hayat sends their details.
 */
const panel = [
  {
    name: "Qaiser Hayat", email: "qaiser.hayat@geoporte.com.au", title: "Mr", credential: "CPEng", city: "Melbourne", country: "Australia",
    timeZone: "Australia/Melbourne", discipline: "Geotechnical", years: 25, fee30: 40, fee60: 80,
    bio: "Managing Director and Principal Engineer, Geoporte. Chartered geotechnical engineer on major infrastructure in Australia, New Zealand, the UK and the Middle East, including West Gate Tunnel, Dubai Metro, Crossrail, London Underground and the Manawatu Highway. Founder and lead mentor of GIC; author of A Practical Guide for Migrant Engineers in Australia.",
  },
  {
    name: "Mazin Alhamrany", email: "mazin.alhamrany@geoporte.com.au", title: "Dr", credential: "CPEng", city: "Melbourne", country: "Australia",
    timeZone: "Australia/Melbourne", discipline: "Geotechnical", years: 35, fee30: 40, fee60: 80,
    bio: "Technical Director, Geotechnical Engineering, Geoporte. PhD (Sheffield). Led geotechnical and tunnelling design in the UK, Europe, the Middle East and Australia, including Crossrail, Amsterdam Metro North South Line, Doha Metro and Riyadh Metro. Specialises in numerical modelling, soil structure interaction and tunnelling.",
  },
];

for (const c of panel) {
  const id = await upsertUser({ name: c.name, email: c.email, role: "consultant" });
  if (!(await consultants.findOne({ user: id }))) {
    const { name, email, ...p } = c;
    await consultants.insertOne({ user: id, ...p, rating: null, sessions: 0, status: "Verifying", listed: false, slots: [], createdAt: now, updatedAt: now });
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
