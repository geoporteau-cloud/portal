import { route, bad } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { Resource } from "@/lib/models";
import { audit } from "@/lib/admin";
import { resourceSchema, STARTER } from "@/lib/library";

/* Adds one resource, or with ?starter=1 copies the built-in links in so GIC can edit them. */
export const POST = route(async (req) => {
  const { session, error } = await requireRole("admin");
  if (error) return error;
  if (new URL(req.url).searchParams.get("starter")) {
    if (await Resource.exists({})) return bad("The library already has resources.");
    await Resource.insertMany(STARTER);
    await audit(session, "library.create", "Starter links", `${STARTER.length} added`);
    return Response.json({ ok: true });
  }
  const d = resourceSchema.parse(await req.json());
  await Resource.create(d);
  await audit(session, "library.create", d.title, d.url);
  return Response.json({ ok: true });
});
