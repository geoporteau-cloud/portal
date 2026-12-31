import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";

const BASE = process.env.BASE;
assert.match(process.env.MONGODB_URI || "", /^mongodb:\/\/127\.0\.0\.1/, "Run these with npm test");
export const oid = (s) => new mongoose.Types.ObjectId(String(s));
await mongoose.connect(process.env.MONGODB_URI);
export const db = mongoose.connection.db;
export const close = () => mongoose.disconnect();
const tag = Math.random().toString(36).slice(2, 8);
let n = 0;

/* A signed-in person. call(method, url, body) returns { status, data }. */
export class Person {
  async call(method, url, body, { raw } = {}) {
    const form = body instanceof FormData;
    const res = await fetch(BASE + url, { method, redirect: "manual", headers: { ...(this.cookie ? { cookie: this.cookie } : {}), ...(body && !form ? { "Content-Type": "application/json" } : {}) }, body: form ? body : body ? JSON.stringify(body) : undefined });
    const set = res.headers.get("set-cookie");
    if (set) this.cookie = set.split(";")[0];
    return { status: res.status, headers: res.headers, data: raw ? await res.text() : await res.json().catch(() => null) };
  }
  async ok(...a) { const r = await this.call(...a); assert.equal(r.status, 200, `${a[0]} ${a[1]}: ${r.status} ${JSON.stringify(r.data)}`); return r.data; }
  async no(status, ...a) { const r = await this.call(...a); assert.equal(r.status, status, `${a[0]} ${a[1]} should be ${status}: ${JSON.stringify(r.data)}`); return r.data?.error; }
  async titles() { return (await this.ok("GET", "/api/notifications")).notifications.map((x) => x.title); }
}
export async function login(email) { const p = new Person(); await p.ok("POST", "/api/auth/login", { email, password: "Password1!" }); p.id = (await p.ok("GET", "/api/me")).user._id; return p; }
export const admin = () => login("admin@test.local");
export async function member(name = `Member ${tag} ${++n}`) {
  const email = `m${++n}-${tag}@test.local`;
  const p = new Person();
  await p.ok("POST", "/api/auth/register", { name, email, password: "Password1!", discipline: "Civil", targetCountry: "Australia" });
  const me = await p.ok("GET", "/api/me");
  return Object.assign(p, { id: me.user._id, memberId: me.user.memberId, name, email });
}
export async function consultant(extra = {}) {
  const name = `Consultant ${tag} ${++n}`, email = `c${n}-${tag}@test.local`, now = new Date();
  const { insertedId } = await db.collection("users").insertOne({ name, email, role: "consultant", emailVerified: true, passwordHash: await bcrypt.hash("Password1!", 4), createdAt: now, updatedAt: now });
  await db.collection("consultantprofiles").insertOne({ user: insertedId, country: "Australia", discipline: "Civil", timeZone: "Australia/Melbourne", fee60: 80, fee30: 40, status: "Calibrated", listed: true, sessions: 0, slots: [], createdAt: now, updatedAt: now, ...extra });
  return Object.assign(await login(email), { name });
}
export const pdf = (text = "x") => new File([`%PDF-1.4\n${text}`], `${text}.pdf`, { type: "application/pdf" });
export function form(o) { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.append(k, v); return f; }
export const upload = async (p, label, text = label) => (await p.ok("POST", "/api/documents", form({ file: pdf(text), label }))).doc._id;
export const inHours = (h) => new Date(Math.ceil(Date.now() / 60000) * 60000 + h * 3600000);
export async function slot(c, hours, minutes = 60) {
  const start = inHours(hours).toISOString();
  await c.ok("POST", "/api/consultant/slots", { start, minutes });
  return (await c.ok("GET", "/api/consultant/slots")).slots.find((s) => s.start === start)._id;
}
export const book = async (m, c, slotId) => (await m.ok("POST", "/api/bookings", { consultantId: c.id, slotId })).id;
/* Moves a booking into the past, so its scorecard can be submitted. */
export const past = (id, hours = 1) => db.collection("bookings").updateOne({ _id: oid(id) }, { $set: { start: new Date(Date.now() - hours * 3600000) } });
export const card = (bookingId, s = 4, extra = {}) => ({ bookingId, scores: Object.fromEntries(["technical", "english", "communication", "experience", "credentials", "readiness"].map((k) => [k, s])), strengths: "Clear and well prepared.", gaps: "Needs local standards.", recommendations: "Study AS 3600.", notes: "PRIVATE-NOTE", ...extra });
export async function assess(m) {
  await m.ok("POST", "/api/assessment/consent");
  await m.ok("POST", "/api/assessment/review");
  await m.ok("POST", "/api/assessment/english", { text: "word ".repeat(200) });
  await m.ok("POST", "/api/assessment/technical", { action: "start" });
  let r;
  do r = await m.ok("POST", "/api/assessment/technical", { action: "answer", index: 0 }); while (!r.done);
}
