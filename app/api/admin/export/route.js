import { route, bad } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { User, CandidateProfile, Placement } from "@/lib/models";
import { band } from "@/lib/scoring";
import { toCSV, csvResponse, audit } from "@/lib/admin";

/* CSV exports for GIC reporting: ?type=members or ?type=placements. Every export is recorded in the audit log. */
export const GET = route(async (req) => {
  const { session, error } = await requireRole("admin");
  if (error) return error;
  const type = new URL(req.url).searchParams.get("type");
  const day = new Date().toISOString().slice(0, 10);

  if (type === "members") {
    const users = await User.find({ role: "candidate" }).sort({ createdAt: -1 }).select("name email memberId emailVerified createdAt").lean();
    const ps = await CandidateProfile.find({}).select("user discipline targetCountry university graduationYear experience rawScore consultantScore verifiedScore integrity").lean();
    const pm = Object.fromEntries(ps.map((p) => [String(p.user), p]));
    await audit(session, "export.members", "", `${users.length} rows`);
    return csvResponse(`gic-members-${day}.csv`, toCSV(users, [
      { label: "Member ID", get: (u) => u.memberId }, { label: "Name", get: (u) => u.name }, { label: "Email", get: (u) => u.email },
      { label: "Email verified", get: (u) => (u.emailVerified ? "Yes" : "No") }, { label: "Joined", get: (u) => u.createdAt },
      { label: "Discipline", get: (u) => pm[String(u._id)]?.discipline }, { label: "Target country", get: (u) => pm[String(u._id)]?.targetCountry },
      { label: "University", get: (u) => pm[String(u._id)]?.university }, { label: "Graduation year", get: (u) => pm[String(u._id)]?.graduationYear },
      { label: "Experience", get: (u) => pm[String(u._id)]?.experience }, { label: "AI score", get: (u) => pm[String(u._id)]?.rawScore },
      { label: "Consultant score", get: (u) => pm[String(u._id)]?.consultantScore }, { label: "Verified score", get: (u) => pm[String(u._id)]?.verifiedScore },
      { label: "Band", get: (u) => band(pm[String(u._id)]?.verifiedScore ?? null, pm[String(u._id)]?.integrity) }, { label: "Integrity", get: (u) => pm[String(u._id)]?.integrity },
    ]));
  }
  if (type === "placements") {
    const list = await Placement.find({}).sort({ updatedAt: -1 }).populate("candidate", "name memberId").populate("institute", "name country").lean();
    await audit(session, "export.placements", "", `${list.length} rows`);
    return csvResponse(`gic-placements-${day}.csv`, toCSV(list, [
      { label: "Member ID", get: (p) => p.candidate?.memberId }, { label: "Candidate", get: (p) => p.candidate?.name },
      { label: "Institute", get: (p) => p.institute?.name }, { label: "Country", get: (p) => p.institute?.country },
      { label: "Role", get: (p) => p.role }, { label: "Stage", get: (p) => p.stage }, { label: "Start date", get: (p) => p.startDate },
      { label: "Updated", get: (p) => p.updatedAt },
    ]));
  }
  return bad("Unknown export.");
});
