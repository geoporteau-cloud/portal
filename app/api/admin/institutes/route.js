import { route } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { Institute, Placement } from "@/lib/models";
import { audit, instituteSchema } from "@/lib/admin";

export const GET = route(async () => {
  const { error } = await requireRole("admin");
  if (error) return error;
  const list = await Institute.find({}).sort({ active: -1, name: 1 }).lean();
  const counts = await Placement.aggregate([{ $group: { _id: { i: "$institute", s: "$stage" }, n: { $sum: 1 } } }]);
  return Response.json({
    institutes: list.map((i) => {
      const mine = counts.filter((c) => String(c._id.i) === String(i._id));
      return { ...i, id: String(i._id), _id: undefined, placements: mine.reduce((s, c) => s + c.n, 0), placed: mine.find((c) => c._id.s === "Placed")?.n || 0 };
    }),
  });
});

export const POST = route(async (req) => {
  const { session, error } = await requireRole("admin");
  if (error) return error;
  const d = instituteSchema.parse(await req.json());
  const doc = await Institute.create(d);
  await audit(session, "institute.create", d.name);
  return Response.json({ ok: true, id: String(doc._id) });
});
