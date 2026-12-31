import { route, bad } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { Opportunity, Institute, Placement } from "@/lib/models";
import { audit, opportunitySchema } from "@/lib/admin";

export const GET = route(async () => {
  const { error } = await requireRole("admin");
  if (error) return error;
  const [list, counts] = await Promise.all([
    Opportunity.find({}).sort({ open: -1, deadline: 1 }).populate("institute", "name").lean(),
    Placement.aggregate([{ $match: { opportunity: { $ne: null } } }, { $group: { _id: { o: "$opportunity", s: "$stage" }, n: { $sum: 1 } } }]),
  ]);
  return Response.json({
    opportunities: list.map((o) => {
      const mine = counts.filter((c) => String(c._id.o) === String(o._id));
      return { ...o, id: String(o._id), _id: undefined, institute: String(o.institute?._id || ""), instituteName: o.institute?.name || "—", candidates: mine.reduce((n, c) => n + c.n, 0), placed: mine.find((c) => c._id.s === "Placed")?.n || 0 };
    }),
  });
});

export const POST = route(async (req) => {
  const { session, error } = await requireRole("admin");
  if (error) return error;
  const d = opportunitySchema.parse(await req.json());
  const inst = await Institute.findById(d.institute).select("name active").lean();
  if (!inst?.active) return bad("Choose an active institute.");
  await Opportunity.create(d);
  await audit(session, "opportunity.create", d.title, `${inst.name}, ${d.positions} positions`);
  return Response.json({ ok: true });
});
