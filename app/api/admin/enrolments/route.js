import { route } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { Enrolment, ENROL_STATUS } from "@/lib/models";
import { progressOf } from "@/lib/courses";

export const GET = route(async (req) => {
  const { error } = await requireRole("admin");
  if (error) return error;
  const s = new URL(req.url).searchParams.get("status");
  const [list, groups] = await Promise.all([
    Enrolment.find(ENROL_STATUS.includes(s) ? { status: s } : {}).sort({ updatedAt: -1 }).limit(500).populate("user", "name memberId").populate("course", "courseId title sessions feeUsd").lean(),
    Enrolment.aggregate([{ $group: { _id: "$status", n: { $sum: 1 } } }]),
  ]);
  return Response.json({
    statuses: ENROL_STATUS,
    counts: Object.fromEntries(groups.map((g) => [g._id, g.n])),
    enrolments: list.filter((e) => e.user && e.course).map((e) => ({
      id: String(e._id), status: e.status, sessionsDone: e.sessionsDone, progress: progressOf(e, e.course), updatedAt: e.updatedAt,
      user: { id: String(e.user._id), name: e.user.name, memberId: e.user.memberId }, course: { code: e.course.courseId, title: e.course.title, sessions: e.course.sessions, fee: e.course.feeUsd },
    })),
  });
});
