/*
 * Loads the course catalogue from scripts/data/courses.csv into the database.
 * Run: node --env-file=.env scripts/import-courses.mjs
 * Safe to run again: courses are matched on Course ID and updated.
 */
import fs from "node:fs";
import mongoose from "mongoose";

const uri = process.env.MONGODB_URI;
if (!uri) throw new Error("MONGODB_URI is not set");

/* Minimal CSV parser with quoted fields. */
function parse(text) {
  const rows = [];
  let row = [], f = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { f += '"'; i++; }
      else if (c === '"') q = false;
      else f += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(f); f = ""; }
    else if (c === "\n") { row.push(f); rows.push(row); row = []; f = ""; }
    else if (c !== "\r") f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows;
}

const rows = parse(fs.readFileSync(new URL("./data/courses.csv", import.meta.url), "utf8"));
const head = rows.findIndex((r) => r[0] === "Course ID");
const cols = rows[head];
const col = (name) => cols.indexOf(name);
const num = (v) => { const n = parseFloat(String(v).replace(/[^0-9.]/g, "")); return Number.isFinite(n) ? n : null; };

const docs = rows.slice(head + 1).filter((r) => /^GIC-CR-\d+$/.test(r[0])).map((r) => {
  const g = (n) => (r[col(n)] || "").trim();
  return {
    courseId: g("Course ID"), category: g("Category"), field: g("Field"), topic: g("Subfield or topic"), title: g("Course title"),
    syllabus: g("Scope and syllabus"), level: g("Level"), targetMarket: g("Target market"), mode: g("Mode"),
    sessions: num(g("Number of sessions")), sessionMinutes: num(g("Session length (minutes)")), weeks: num(g("Duration (weeks)")),
    totalHours: num(g("Total hours")), feeUsd: num(g("Fee (USD)")), prerequisites: g("Prerequisites"),
    certificate: g("Certificate of completion issued").toLowerCase() === "yes", status: g("Course status") || "Proposed",
  };
});

await mongoose.connect(uri);
const col2 = mongoose.connection.db.collection("courses");
const now = new Date();
for (const d of docs) await col2.updateOne({ courseId: d.courseId }, { $set: { ...d, updatedAt: now }, $setOnInsert: { createdAt: now } }, { upsert: true });
console.log(`Imported ${docs.length} courses.`);
await mongoose.disconnect();
