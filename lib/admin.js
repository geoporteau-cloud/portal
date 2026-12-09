import { z } from "zod";
import { AuditLog, INSTITUTE_TYPES, User, Doc, Booking, CandidateProfile, TrainingPlan, Placement } from "./models";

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
  notes: z.string().max(2000).optional().default(""),
  active: z.boolean().optional().default(true),
});

/* Funnel stages, each counted from real records. */
export async function funnel() {
  const [registered, withDocs, assessed, booked, verified, plans, placed] = await Promise.all([
    User.countDocuments({ role: "candidate" }),
    Doc.distinct("user").then((a) => a.length),
    CandidateProfile.countDocuments({ rawScore: { $ne: null } }),
    Booking.distinct("candidate", { status: { $ne: "Cancelled" } }).then((a) => a.length),
    CandidateProfile.countDocuments({ verifiedScore: { $ne: null } }),
    TrainingPlan.distinct("user").then((a) => a.length),
    Placement.distinct("candidate", { stage: "Placed" }).then((a) => a.length),
  ]);
  return [
    ["Registered", registered], ["Uploaded documents", withDocs], ["AI assessed", assessed],
    ["Session booked", booked], ["Verified score", verified], ["Training plan", plans], ["Placed", placed],
  ];
}

