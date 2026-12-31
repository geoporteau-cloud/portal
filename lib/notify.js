import { Notification, User } from "./models";
import { sendMail, mails } from "./mail";

/*
 * The central notification system. Every important event calls notify(); the person sees it under Notifications,
 * and also by email when `email` is true. Never throws: the action that triggered it has already been saved.
 */
export async function notify(users, { type, title, body = "", link = "", email = false }) {
  const ids = [...new Set((Array.isArray(users) ? users : [users]).filter(Boolean).map(String))];
  if (!ids.length) return;
  try {
    await Notification.insertMany(ids.map((user) => ({ user, type, title: title.slice(0, 200), body: body.slice(0, 1000), link })));
    if (email) {
      const people = await User.find({ _id: { $in: ids } }).select("name email").lean();
      await Promise.all(people.map((u) => sendMail({ to: u.email, ...mails.notice(u.name, title, body, link) })));
    }
  } catch (e) {
    console.error("[notify] failed:", e.message);
  }
}

export async function notifyAdmins(note) {
  const admins = await User.find({ role: "admin" }).select("_id").lean();
  await notify(admins.map((a) => a._id), note);
}
