import mongoose from "mongoose";
import { route, bad } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { Institute, Placement } from "@/lib/models";
import { audit, instituteSchema } from "@/lib/admin";

export const PUT = route(async (req, { params }) => {
  const { session, error } = await requireRole("admin");
  if (error) return error;
  const id = (await params).id;
  if (!mongoose.isValidObjectId(id)) return bad("Institute not found.", 404);
  const d = instituteSchema.parse(await req.json());
  const r = await Institute.updateOne({ _id: id }, { $set: d });
  if (!r.matchedCount) return bad("Institute not found.", 404);
  await audit(session, "institute.update", d.name);
  return Response.json({ ok: true });
});

/* An institute with placement history is kept (deactivate it instead) so records stay intact. */
export const DELETE = route(async (_req, { params }) => {
  const { session, error } = await requireRole("admin");
  if (error) return error;
  const id = (await params).id;
  if (!mongoose.isValidObjectId(id)) return bad("Institute not found.", 404);
  if (await Placement.exists({ institute: id })) return bad("This institute has placements. Mark it inactive instead of deleting it.");
  const inst = await Institute.findByIdAndDelete(id);
  if (!inst) return bad("Institute not found.", 404);
  await audit(session, "institute.delete", inst.name);
  return Response.json({ ok: true });
});
