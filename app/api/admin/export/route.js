import { route, bad } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { User, CandidateProfile, Placement, Booking, Enrolment, AuditLog } from "@/lib/models";
import { band } from "@/lib/scoring";
import { toCSV, csvResponse, audit, memberFilter, auditFilter } from "@/lib/admin";

/* CSV exports for GIC reporting: ?type=members | placements | sessions | courses | activity. The members and activity files follow the filters on their pages. Every export is recorded in the audit log. */
export const GET = route(async (req) => {
  const { session, error } = await requireRole("admin");
  if (error) return error;
  const sp = new URL(req.url).searchParams;
  const type = sp.get("type");
  const day = new Date().toISOString().slice(0, 10);

  if (type === "members") {
    const users = await User.find(await memberFilter(sp)).sort({ createdAt: -1 }).select("name email memberId emailVerified createdAt").lean();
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
  if (type === "sessions") {
    const list = await Booking.find({}).sort({ start: -1 }).populate("candidate", "name memberId").populate("consultant", "name").lean();
    await audit(session, "export.sessions", "", `${list.length} rows`);
    return csvResponse(`gic-sessions-${day}.csv`, toCSV(list, [
      { label: "Start (UTC)", get: (b) => b.start }, { label: "Minutes", get: (b) => b.minutes }, { label: "Member ID", get: (b) => b.candidate?.memberId }, { label: "Member", get: (b) => b.candidate?.name },
      { label: "Consultant", get: (b) => b.consultant?.name }, { label: "Status", get: (b) => b.status }, { label: "Fee (USD)", get: (b) => b.feeUSD },
      { label: "Member payment", get: (b) => b.payment?.status || "Due" }, { label: "Consultant payment", get: (b) => b.payout?.status || "Pending" }, { label: "Rating", get: (b) => b.feedback?.rating },
    ]));
  }
  if (type === "courses") {
    const list = await Enrolment.find({}).sort({ updatedAt: -1 }).populate("user", "name memberId").populate("course", "courseId title sessions").lean();
    await audit(session, "export.courses", "", `${list.length} rows`);
    return csvResponse(`gic-courses-${day}.csv`, toCSV(list, [
      { label: "Member ID", get: (e) => e.user?.memberId }, { label: "Member", get: (e) => e.user?.name }, { label: "Course ID", get: (e) => e.course?.courseId }, { label: "Course", get: (e) => e.course?.title },
      { label: "Status", get: (e) => e.status }, { label: "Sessions done", get: (e) => e.sessionsDone }, { label: "Sessions", get: (e) => e.course?.sessions }, { label: "Completed", get: (e) => e.completedAt },
    ]));
  }
  if (type === "activity") {
    const list = await AuditLog.find(auditFilter(sp)).sort({ createdAt: -1 }).limit(20000).lean();
    await audit(session, "export.activity", "", `${list.length} rows`);
    return csvResponse(`gic-activity-${day}.csv`, toCSV(list, [
      { label: "Time (UTC)", get: (a) => a.createdAt }, { label: "Admin", get: (a) => a.adminName }, { label: "Action", get: (a) => a.action }, { label: "Record", get: (a) => a.target }, { label: "Details", get: (a) => a.detail },
    ]));
  }
  return bad("Unknown export.");
});
