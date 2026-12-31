import { z } from "zod";
import { route } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { User, ConsultantProfile } from "@/lib/models";
import { webLink } from "@/lib/links";

export const GET = route(async () => {
  const { session, error } = await requireRole("consultant");
  if (error) return error;
  const user = await User.findById(session.id).select("name email").lean();
  const profile = await ConsultantProfile.findOne({ user: session.id }).lean();
  return Response.json({ user, profile });
});

const schema = z.object({
  name: z.string().trim().min(2),
  title: z.string().trim().max(20).optional().default(""),
  credential: z.string().trim().max(30).optional().default(""),
  city: z.string().trim().max(60),
  country: z.string().trim().max(60),
  timeZone: z.string().trim().max(60),
  discipline: z.string().trim().max(80),
  years: z.coerce.number().int().min(0).max(60),
  bio: z.string().trim().max(1500).optional().default(""),
  qualifications: z.string().trim().max(1000).optional().default(""),
  specialisations: z.string().trim().max(500).optional().default(""),
  meetingUrl: webLink("meeting link").optional().default(""),
});

// Consultants edit their own details. Fees, rating and calibration status are set by GIC only.
export const PUT = route(async (req) => {
  const { session, error } = await requireRole("consultant");
  if (error) return error;
  const d = schema.parse(await req.json());
  try { new Intl.DateTimeFormat("en", { timeZone: d.timeZone }); } catch { return Response.json({ error: "Unknown time zone." }, { status: 400 }); }
  await User.updateOne({ _id: session.id }, { name: d.name });
  const { name, ...rest } = d;
  await ConsultantProfile.updateOne({ user: session.id }, rest, { upsert: true });
  return Response.json({ ok: true });
});
