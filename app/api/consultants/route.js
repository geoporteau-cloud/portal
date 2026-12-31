import { route } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { ConsultantProfile } from "@/lib/models";

/* Directory for candidates. Filters: country, discipline, minutes (30|60), within (7|30 days). */
export const GET = route(async (req) => {
  const { error } = await requireRole();
  if (error) return error;
  const q = new URL(req.url).searchParams;
  const country = q.get("country");
  const discipline = q.get("discipline");
  const minutes = Number(q.get("minutes")) || 60;
  const within = Number(q.get("within")) || 30;

  const filter = { listed: true };
  if (country && country !== "All countries") filter.country = country;
  if (discipline && discipline !== "Any") filter.discipline = new RegExp(discipline.replace(/[^a-z ]/gi, ""), "i");

  const now = new Date();
  const until = new Date(now.getTime() + within * 86400000);
  const list = await ConsultantProfile.find(filter).populate("user", "name").lean();

  const consultants = list
    .map((c) => {
      const open = (c.slots || [])
        .filter((s) => !s.booked && s.minutes === minutes && s.start > now && s.start < until)
        .sort((a, b) => a.start - b.start);
      return {
        id: String(c.user._id),
        name: c.user.name,
        title: c.title,
        credential: c.credential,
        city: c.city,
        country: c.country,
        timeZone: c.timeZone,
        discipline: c.discipline,
        years: c.years,
        bio: c.bio,
        qualifications: c.qualifications,
        specialisations: c.specialisations,
        rating: c.rating,
        sessions: c.sessions,
        fee: minutes === 30 ? c.fee30 : c.fee60,
        minutes,
        slots: open.slice(0, 6).map((s) => ({ id: String(s._id), start: s.start })),
      };
    })
    .filter((c) => c.slots.length > 0)
    .sort((a, b) => a.slots[0].start - b.slots[0].start);

  return Response.json({ consultants });
});
