import { z } from "zod";
import mongoose from "mongoose";
import { route, bad } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { Course, Enrolment } from "@/lib/models";
import { notifyAdmins } from "@/lib/notify";

/* The member asks for a place on a course ("join") or gives it up ("leave"). GIC confirms places in /admin/courses. */
export const POST = route(async (req) => {
  const { session, error } = await requireRole("candidate");
  if (error) return error;
  const { courseId, action } = z.object({ courseId: z.string(), action: z.enum(["join", "leave"]) }).parse(await req.json());
  const course = mongoose.isValidObjectId(courseId) && (await Course.findById(courseId).lean());
  if (!course) return bad("Course not found.", 404);
  const cur = await Enrolment.findOne({ user: session.id, course: courseId });
  if (action === "leave") {
    if (!cur || !["Requested", "Enrolled", "In progress"].includes(cur.status)) return bad("You are not on this course.");
    cur.status = "Withdrawn";
    await cur.save();
  } else {
    if (cur && cur.status !== "Withdrawn") return bad("You have already asked for this course.");
    if (cur) { cur.set({ status: "Requested", sessionsDone: 0 }); await cur.save(); } else await Enrolment.create({ user: session.id, course: courseId });
  }
  await notifyAdmins({ type: "training", title: action === "join" ? "New course request" : "Member left a course", body: `${session.name}: ${course.title}`, link: "/admin/courses" });
  return Response.json({ ok: true });
});
