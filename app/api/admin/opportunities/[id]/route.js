import mongoose from "mongoose";
import { route, bad } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { Opportunity, Placement } from "@/lib/models";
import { audit, opportunitySchema } from "@/lib/admin";

export const PUT = route(async (req, { params }) => {
  const { session, error } = await requireRole("admin");
  if (error) return error;
  const id = (await params).id;
  const d = opportunitySchema.parse(await req.json());
  const o = mongoose.isValidObjectId(id) && (await Opportunity.findById(id));
  if (!o) return bad("Opportunity not found.", 404);
  if (String(o.institute) !== d.institute && (await Placement.exists({ opportunity: id }))) return bad("Candidates are already linked to this role, so its institute can't change.");
  o.set(d);
  await o.save();
  await audit(session, "opportunity.update", d.title, d.open ? "Open" : "Closed");
  return Response.json({ ok: true });
});

export const DELETE = route(async (_req, { params }) => {
  const { session, error } = await requireRole("admin");
  if (error) return error;
  const id = (await params).id;
  if (!mongoose.isValidObjectId(id)) return bad("Opportunity not found.", 404);
  if (await Placement.exists({ opportunity: id })) return bad("Candidates are linked to this role. Close it instead of deleting it.");
  const o = await Opportunity.findByIdAndDelete(id);
  if (!o) return bad("Opportunity not found.", 404);
  await audit(session, "opportunity.delete", o.title);
  return Response.json({ ok: true });
});
