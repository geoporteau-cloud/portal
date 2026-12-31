import { z } from "zod";
import mongoose from "mongoose";
import { route, bad } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { Enrolment, ENROL_STATUS } from "@/lib/models";
import { audit } from "@/lib/admin";
import { notify } from "@/lib/notify";

/* GIC confirms a place and records attendance. Progress comes from sessions attended. */
export const PATCH = route(async (req, { params }) => {
  const { session, error } = await requireRole("admin");
  if (error) return error;
  const id = (await params).id;
  const e = mongoose.isValidObjectId(id) && (await Enrolment.findById(id).populate("course", "title sessions").populate("user", "memberId"));
  if (!e || !e.course || !e.user) return bad("Enrolment not found.", 404);
  const d = z.object({ status: z.enum(ENROL_STATUS).optional(), sessionsDone: z.number().int().min(0).max(500).optional() }).parse(await req.json());
  if (d.sessionsDone !== undefined) {
    if (e.course.sessions && d.sessionsDone > e.course.sessions) return bad(`This course has ${e.course.sessions} sessions.`);
    e.sessionsDone = d.sessionsDone;
    if (d.sessionsDone > 0 && ["Requested", "Enrolled"].includes(e.status)) e.status = "In progress";
  }
  const moved = d.status && d.status !== e.status;
  if (d.status) e.status = d.status;
  e.completedAt = e.status === "Completed" ? e.completedAt || new Date() : undefined;
  await e.save();
  await audit(session, "course.enrolment", e.user.memberId, `${e.course.title}: ${e.status}, ${e.sessionsDone} sessions`);
  await notify(e.user._id, { type: "training", title: moved ? `Course: ${e.status}` : "Course progress updated", body: `${e.course.title}: ${moved ? e.status.toLowerCase() : `${e.sessionsDone} of ${e.course.sessions || "?"} sessions done`}.`, link: "/candidate/courses", email: !!moved });
  return Response.json({ ok: true });
});
