import { route } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { Resource } from "@/lib/models";
import { STARTER } from "@/lib/library";

/* The library is small, so the page filters it in the browser. */
export const GET = route(async () => {
  const { error } = await requireRole();
  if (error) return error;
  const list = await Resource.find({}).sort({ section: 1, title: 1 }).lean();
  return Response.json({ starter: !list.length, resources: (list.length ? list : STARTER).map((r) => ({ id: r._id ? String(r._id) : r.url, title: r.title, description: r.description, url: r.url, section: r.section, disciplines: r.disciplines, countries: r.countries, updatedAt: r.updatedAt || null })) });
});
