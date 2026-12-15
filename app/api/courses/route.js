import { route } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { Course } from "@/lib/models";

/* Course catalogue for signed-in members. Filters: category, field, level. */
export const GET = route(async (req) => {
  const { error } = await requireRole();
  if (error) return error;
  const q = new URL(req.url).searchParams;
  const filter = {};
  for (const k of ["category", "field", "level"]) {
    const v = q.get(k);
    if (v && !v.startsWith("All")) filter[k] = v;
  }
  const courses = await Course.find(filter).sort({ courseId: 1 }).select("-__v -createdAt -updatedAt").lean();
  const all = await Course.find({}).select("category field level").lean();
  const uniq = (k) => [...new Set(all.map((c) => c[k]).filter(Boolean))].sort();
  return Response.json({ courses, options: { category: uniq("category"), field: uniq("field"), level: ["Foundation", "Intermediate", "Advanced"] } });
});
