import { route } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { User, Message } from "@/lib/models";

export const GET = route(async () => {
  const { session, error } = await requireRole();
  if (error) return error;
  const user = await User.findById(session.id).select("name email role memberId emailVerified").lean();
  if (!user) return Response.json({ error: "Account not found." }, { status: 404 });
  const unread = await Message.countDocuments({ to: session.id, read: false });
  return Response.json({ user: { ...user, _id: String(user._id) }, unread });
});
