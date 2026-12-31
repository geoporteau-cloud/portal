import { z } from "zod";
import mongoose from "mongoose";
import { route, bad } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { Placement, PLACEMENT_STAGES, User } from "@/lib/models";
import { audit } from "@/lib/admin";
import { notify } from "@/lib/notify";

const schema = z.object({
  stage: z.enum(PLACEMENT_STAGES).optional(),
  role: z.string().trim().max(160).optional(),
  notes: z.string().max(3000).optional(),
  startDate: z.union([z.null(), z.string().date()]).optional(),
  note: z.string().trim().max(300).optional().default(""), // short reason shown in the history
});

// Stages the candidate hears about. "Shortlisted" is GIC's own working list.
const TELL = {
  Referred: "GIC has put your profile forward to",
  Interviewing: "You have reached the interview stage with",
  Offer: "Good news: there is an offer from",
  Placed: "Congratulations: your internship placement with the following is confirmed:",
  "Not placed": "The internship process with the following has closed without a placement:",
};

export const PATCH = route(async (req, { params }) => {
  const { session, error } = await requireRole("admin");
  if (error) return error;
  const id = (await params).id;
  if (!mongoose.isValidObjectId(id)) return bad("Placement not found.", 404);
  const d = schema.parse(await req.json());
  const p = await Placement.findById(id).populate("institute", "name");
  if (!p) return bad("Placement not found.", 404);

  if (d.role !== undefined) p.role = d.role;
  if (d.notes !== undefined) p.notes = d.notes;
  if (d.startDate !== undefined) p.startDate = d.startDate ? new Date(d.startDate) : undefined;
  const moved = d.stage && d.stage !== p.stage;
  if (moved && d.stage === "Not placed" && !d.note) return bad("Write a short reason. Only GIC sees it.");
  // A note on its own is a progress update, kept in the same history.
  if (!moved && d.note) p.history.push({ stage: p.stage, at: new Date(), by: session.name, note: d.note });
  if (moved) {
    p.stage = d.stage;
    p.history.push({ stage: d.stage, at: new Date(), by: session.name, note: d.note });
  }
  await p.save();
  if (moved) {
    const who = await User.findById(p.candidate).select("memberId").lean();
    await audit(session, "placement.stage", who?.memberId, `${p.institute?.name}: ${d.stage}`);
    if (TELL[d.stage]) await notify(p.candidate, { type: "internship", title: `Internship update: ${d.stage}`, body: `${TELL[d.stage]} ${p.institute?.name}${p.role ? " (" + p.role + ")" : ""}.`, link: "/candidate/internships", email: true });
  }
  return Response.json({ ok: true });
});
