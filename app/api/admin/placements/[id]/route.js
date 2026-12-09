import { z } from "zod";
import mongoose from "mongoose";
import { route, bad } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { Placement, PLACEMENT_STAGES, Message } from "@/lib/models";
import { audit } from "@/lib/admin";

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
  if (moved) {
    p.stage = d.stage;
    p.history.push({ stage: d.stage, at: new Date(), by: session.name, note: d.note });
  }
  await p.save();
  if (moved) {
    await audit(session, "placement.stage", String(p.candidate), `${p.institute?.name}: ${d.stage}`);
    if (TELL[d.stage]) await Message.create({ to: p.candidate, fromLabel: "GIC Assist", body: `${TELL[d.stage]} ${p.institute?.name}${p.role ? " (" + p.role + ")" : ""}.` });
  }
  return Response.json({ ok: true });
});
