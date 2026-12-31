import { z } from "zod";
import { AuditLog, INSTITUTE_TYPES, PARTNERSHIP, User, Doc, Booking, CandidateProfile, TrainingPlan, Placement } from "./models";
import { ELIGIBLE_MIN_SCORE } from "./options";
import { webLink, maybeDate } from "./links";

export const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/* Records an admin action. Never throws: an audit failure must not undo the change that was made. */
export async function audit(session, action, target = "", detail = "") {
  try {
    await AuditLog.create({ admin: session.id, adminName: session.name, action, target: String(target).slice(0, 200), detail: String(detail).slice(0, 500) });
  } catch (e) {
    console.error("[audit] failed:", e.message);
  }
}

/* CSV with protection against spreadsheet formula injection (cells starting with = + - @). */
export function toCSV(rows, columns) {
  const cell = (v) => {
    let s = v == null ? "" : v instanceof Date ? v.toISOString() : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [columns.map((c) => cell(c.label)).join(","), ...rows.map((r) => columns.map((c) => cell(c.get(r))).join(","))].join("\n");
}

export const csvResponse = (name, text) =>
  new Response("﻿" + text, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "private, no-store" } });

export const PAGE_SIZE = 25;

export const instituteSchema = z.object({
  name: z.string().trim().min(2, "Enter the institute's name.").max(160),
  type: z.enum(INSTITUTE_TYPES),
  city: z.string().trim().max(80).optional().default(""),
  country: z.string().trim().max(80).optional().default(""),
  disciplines: z.array(z.string().trim().max(60)).max(12).optional().default([]),
  contactName: z.string().trim().max(120).optional().default(""),
  contactEmail: z.union([z.literal(""), z.string().trim().email("Enter a valid contact email.")]).optional().default(""),
  contactPhone: z.string().trim().max(40).optional().default(""),
  website: webLink("website address").optional().default(""),
  partnership: z.enum(PARTNERSHIP).optional().default("Prospect"),
  agreementType: z.string().trim().max(80).optional().default(""),
  agreementRef: z.string().trim().max(300).optional().default(""),
  agreementStart: maybeDate,
  agreementEnd: maybeDate,
  notes: z.string().max(2000).optional().default(""),
  active: z.boolean().optional().default(true),
});

/*
 * Programme stages. The overview, the reports and the member filter all use these rules,
 * so a number on a card always equals the list it opens.
 */
export const STAGES = {
  documents: { label: "Uploaded documents", ids: () => Doc.distinct("user") },
  assessed: { label: "AI assessed", ids: () => CandidateProfile.distinct("user", { rawScore: { $ne: null } }) },
  booked: { label: "Session booked", ids: () => Booking.distinct("candidate", { status: { $ne: "Cancelled" } }) },
  verified: { label: "Verified score", ids: () => CandidateProfile.distinct("user", { verifiedScore: { $ne: null } }) },
  plan: { label: "Training plan", ids: () => TrainingPlan.distinct("user") },
  placed: { label: "Placed", ids: () => Placement.distinct("candidate", { stage: "Placed" }) },
};

/* Member filters shared by the register, the exports and the reports. Returns a User query. */
export async function memberFilter(sp) {
  const pf = {};
  if (sp.get("discipline")) pf.discipline = sp.get("discipline");
  if (sp.get("country")) pf.targetCountry = sp.get("country");
  if (["Clear", "Hold", "Flagged"].includes(sp.get("integrity"))) pf.integrity = sp.get("integrity");
  // Bands describe verified scores. A flagged member is always Red.
  const b = sp.get("band");
  if (b === "Green") Object.assign(pf, { verifiedScore: { $gte: 75 }, integrity: { $ne: "Flagged" } });
  if (b === "Amber") Object.assign(pf, { verifiedScore: { $gte: 50, $lt: 75 }, integrity: { $ne: "Flagged" } });
  if (b === "Red") Object.assign(pf, { verifiedScore: { $ne: null }, $or: [{ verifiedScore: { $lt: 50 } }, { integrity: "Flagged" }] });

  const and = [{ role: "candidate" }];
  if (Object.keys(pf).length) and.push({ _id: { $in: await CandidateProfile.distinct("user", pf) } });
  const stage = sp.get("stage");
  if (stage === "none") and.push({ _id: { $in: await CandidateProfile.distinct("user", { rawScore: null }) } });
  else if (Object.hasOwn(STAGES, stage || "")) and.push({ _id: { $in: await STAGES[stage].ids() } });
  const q = (sp.get("q") || "").trim().slice(0, 80);
  if (q) { const rx = new RegExp(esc(q), "i"); and.push({ $or: [{ name: rx }, { email: rx }, { memberId: rx }] }); }
  const range = dateRange(sp);
  if (range) and.push({ createdAt: range });
  if (sp.get("duplicates")) and.push({ _id: { $in: [...(await duplicates()).keys()] } });
  return { $and: and };
}

/* ?from and ?to are whole days (UTC), both included. */
export function dateRange(sp) {
  const day = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || "") ? new Date(v + "T00:00:00Z") : null);
  const from = day(sp.get("from")), to = day(sp.get("to"));
  if (!from && !to) return null;
  return { ...(from ? { $gte: from } : {}), ...(to ? { $lt: new Date(to.getTime() + 86400000) } : {}) };
}

/* Members who share a name or a phone number with someone else: a prompt for a person to check, not proof. */
export async function duplicates() {
  const [users, profiles] = await Promise.all([
    User.find({ role: "candidate" }).select("name memberId").lean(),
    CandidateProfile.find({ phone: { $nin: ["", null] } }).select("user phone").lean(),
  ]);
  const um = new Map(users.map((u) => [String(u._id), u]));
  const groups = new Map();
  const add = (key, id, why) => { if (!groups.has(key)) groups.set(key, { why, ids: new Set() }); groups.get(key).ids.add(id); };
  for (const u of users) add("n:" + u.name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim(), String(u._id), "same name");
  for (const p of profiles) { const n = p.phone.replace(/\D/g, "").slice(-10); if (n.length >= 7 && um.has(String(p.user))) add("p:" + n, String(p.user), "same phone"); }
  const out = new Map();
  for (const { why, ids } of groups.values()) if (ids.size > 1) for (const id of ids) {
    if (!out.has(id)) out.set(id, []);
    for (const o of ids) if (o !== id) out.get(id).push({ id: o, name: um.get(o).name, memberId: um.get(o).memberId, why });
  }
  return out;
}

export const PENDING_ENTRY = { academics: { $elemMatch: { status: "Pending", result: { $nin: ["", null] } } } };
export const ACTIVE_STAGES = ["Shortlisted", "Referred", "Interviewing", "Offer"];

/* Who can be put forward: score, integrity and consent are all in place, and they are not placed already. */
export async function eligibleProfiles() {
  const placed = await Placement.distinct("candidate", { stage: "Placed" });
  return CandidateProfile.find({ verifiedScore: { $gte: ELIGIBLE_MIN_SCORE }, integrity: "Clear", placementConsentAt: { $ne: null }, user: { $nin: placed } })
    .select("user discipline targetCountry verifiedScore integrity").sort({ verifiedScore: -1 }).lean();
}

/* Funnel rows [label, count, stage key]. `only` limits it to a set of member ids. */
export async function funnel(only) {
  const keep = only && new Set(only.map(String));
  const users = keep ? null : new Set((await User.distinct("_id", { role: "candidate" })).map(String));
  const base = keep || users;
  const rows = await Promise.all(Object.entries(STAGES).map(async ([key, s]) => [s.label, (await s.ids()).filter((id) => base.has(String(id))).length, key]));
  return [["Registered", base.size, ""], ...rows];
}

/* Filters for ?view. "due" = the session is over and the scorecard is missing. */
export const BOOKING_VIEWS = {
  upcoming: () => ({ status: "Confirmed", start: { $gt: new Date() } }),
  due: () => ({ status: "Confirmed", start: { $lte: new Date() } }),
  completed: () => ({ status: "Completed" }),
  cancelled: () => ({ status: "Cancelled" }),
};

export const opportunitySchema = z.object({
  institute: z.string().regex(/^[a-f0-9]{24}$/, "Choose an institute."),
  title: z.string().trim().min(2, "Enter the role.").max(160),
  description: z.string().trim().max(3000).optional().default(""),
  eligibility: z.string().trim().max(1500).optional().default(""),
  disciplines: z.array(z.string().trim().max(60)).max(12).optional().default([]),
  location: z.string().trim().max(120).optional().default(""),
  minScore: z.coerce.number().int().min(ELIGIBLE_MIN_SCORE, `The programme minimum is ${ELIGIBLE_MIN_SCORE}.`).max(100),
  positions: z.coerce.number().int().min(1).max(500),
  deadline: maybeDate,
  startDate: maybeDate,
  open: z.boolean().optional().default(true),
});

export function auditFilter(sp) {
  const f = {};
  if (sp.get("admin")) f.adminName = sp.get("admin");
  if (sp.get("action")) f.action = sp.get("action");
  else if (sp.get("module")) f.action = new RegExp(`^${esc(sp.get("module"))}\\.`);
  const range = dateRange(sp);
  if (range) f.createdAt = range;
  return f;
}
