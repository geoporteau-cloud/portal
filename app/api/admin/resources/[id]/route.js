import mongoose from "mongoose";
import { route, bad } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { Resource } from "@/lib/models";
import { audit } from "@/lib/admin";
import { resourceSchema } from "@/lib/library";

export const PUT = route(async (req, { params }) => {
  const { session, error } = await requireRole("admin");
  if (error) return error;
  const id = (await params).id;
  const d = resourceSchema.parse(await req.json());
  const r = mongoose.isValidObjectId(id) && (await Resource.findByIdAndUpdate(id, { $set: d }));
  if (!r) return bad("Resource not found.", 404);
  await audit(session, "library.update", d.title, d.url);
  return Response.json({ ok: true });
});

export const DELETE = route(async (_req, { params }) => {
  const { session, error } = await requireRole("admin");
  if (error) return error;
  const id = (await params).id;
  const r = mongoose.isValidObjectId(id) && (await Resource.findByIdAndDelete(id));
  if (!r) return bad("Resource not found.", 404);
  await audit(session, "library.delete", r.title, r.url);
  return Response.json({ ok: true });
});
