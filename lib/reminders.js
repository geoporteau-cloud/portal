import { Booking } from "./models";
import { connectDB } from "./db";
import { notify } from "./notify";
import { tellBoth } from "./bookings";

const HOUR = 3600000;

/*
 * Sends session reminders (a day and an hour before) and scorecard-due reminders.
 * Each booking is claimed before its message goes out, so running this twice never sends twice.
 */
export async function runReminders(now = new Date()) {
  await connectDB();
  let sent = 0;
  const claim = async (filter, field, send) => {
    for (;;) {
      const b = await Booking.findOneAndUpdate({ ...filter, status: "Confirmed", [field]: null }, { $set: { [field]: now } }, { new: true });
      if (!b) return;
      await send(b);
      sent++;
    }
  };
  const at = (h) => new Date(now.getTime() + h * HOUR);
  const link = (b) => (b.meetingUrl ? ` Join: ${b.meetingUrl}` : " The meeting link is not added yet.");
  await claim({ start: { $gt: now, $lte: at(1) } }, "remindedHour", (b) => tellBoth(b, "Your session starts within the hour", (when) => `${when}.${link(b)}`));
  await claim({ start: { $gt: at(1), $lte: at(24) } }, "remindedDay", (b) => tellBoth(b, "Your session is within 24 hours", (when) => `${when}.${link(b)}`));
  // Two hours after the start, and only for sessions of the last 30 days.
  await claim({ start: { $gt: at(-720), $lte: at(-2) } }, "scorecardReminded", (b) =>
    notify(b.consultant, { type: "scorecard", title: "A scorecard is due", body: "Your session has finished. Please submit the scorecard so the member gets a verified score.", link: `/consultant/scorecard/${b._id}`, email: true }));
  return sent;
}

/*
 * Vercel keeps no process running, so a timer can't be used there. Instead /api/me (called often by every open
 * dashboard) checks at most every 5 minutes, and a daily cron (vercel.json) covers quiet days.
 */
let last = 0;
export async function remindersOnRequest() {
  if (!process.env.VERCEL || process.env.REMINDERS_OFF === "1" || Date.now() - last < 300000) return;
  last = Date.now();
  await runReminders().catch((e) => console.error("[reminders]", e.message));
}

export function startReminders() {
  if (process.env.VERCEL || process.env.REMINDERS_OFF === "1" || globalThis._gicReminders) return;
  const tick = () => runReminders().catch((e) => console.error("[reminders]", e.message));
  globalThis._gicReminders = setInterval(tick, (Number(process.env.REMINDERS_EVERY_SECONDS) || 300) * 1000);
  globalThis._gicReminders.unref?.();
}
