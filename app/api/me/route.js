import { after } from "next/server";
import { route } from "@/lib/http";
import { remindersOnRequest } from "@/lib/reminders";
import { requireRole } from "@/lib/auth";
import { DEFAULT_ZONE } from "@/lib/time";
import { User, Message, Notification, CandidateProfile, ConsultantProfile } from "@/lib/models";

export const GET = route(async () => {
  const { session, error } = await requireRole();
  if (error) return error;
  const user = await User.findById(session.id).select("name email role memberId emailVerified").lean();
  if (!user) return Response.json({ error: "Account not found." }, { status: 404 });
  after(remindersOnRequest);
  const unread = await Message.countDocuments({ to: session.id, read: false });
  const notes = await Notification.countDocuments({ user: session.id, read: false });
  const Profile = { candidate: CandidateProfile, consultant: ConsultantProfile }[session.role];
  const profile = Profile && (await Profile.findOne({ user: session.id }).select("timeZone").lean());
  return Response.json({ user: { ...user, _id: String(user._id) }, unread, notes, timeZone: profile?.timeZone || DEFAULT_ZONE });
});
