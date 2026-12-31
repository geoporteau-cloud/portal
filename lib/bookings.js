import { Booking, ConsultantProfile, CandidateProfile } from "./models";
import { notify, notifyAdmins } from "./notify";
import { inZone, DEFAULT_ZONE } from "./time";

/* Each person's own time zone, used in every message about a session. */
export async function zonesFor(b) {
  const [c, k] = await Promise.all([
    CandidateProfile.findOne({ user: b.candidate }).select("timeZone").lean(),
    ConsultantProfile.findOne({ user: b.consultant }).select("timeZone").lean(),
  ]);
  return { candidate: c?.timeZone || DEFAULT_ZONE, consultant: k?.timeZone || "Australia/Melbourne" };
}

/* Tells both sides, each in their own time zone. `text` gets the formatted time and the side it is for. */
export async function tellBoth(b, title, text, { email = true } = {}) {
  const z = await zonesFor(b);
  await Promise.all([
    notify(b.candidate, { type: "booking", title, body: text(inZone(b.start, z.candidate), "candidate"), link: "/candidate/sessions", email }),
    notify(b.consultant, { type: "booking", title, body: text(inZone(b.start, z.consultant), "consultant"), link: "/consultant", email }),
  ]);
}

/* Claims an open slot in one step, so two people can never take the same one. */
export const claimSlot = (consultant, slotId, { listedOnly = false } = {}) =>
  ConsultantProfile.findOneAndUpdate(
    { user: consultant, ...(listedOnly ? { listed: true } : {}), slots: { $elemMatch: { _id: slotId, booked: false, start: { $gt: new Date() } } } },
    { $set: { "slots.$.booked": true } },
    { new: true }
  );
export const releaseSlot = (consultant, slotId) => ConsultantProfile.updateOne({ user: consultant, "slots._id": slotId }, { $set: { "slots.$.booked": false } });

/* Only sessions that are still ahead can be cancelled or moved. */
const active = (id) => ({ _id: id, status: { $in: ["Confirmed", "Pending payment"] }, start: { $gt: new Date() } });

export async function cancelBooking(b, session, reason) {
  const now = new Date();
  const done = await Booking.findOneAndUpdate(
    active(b._id),
    { $set: { status: "Cancelled", cancelledAt: now, cancelledBy: session.name, cancelReason: reason }, $push: { history: { at: now, by: session.name, role: session.role, action: "Cancelled", note: reason } } },
    { new: true }
  );
  if (!done) return null;
  // The consultant cancelling means they are not free then, so the slot goes. Otherwise it opens again.
  if (session.role === "consultant") await ConsultantProfile.updateOne({ user: done.consultant }, { $pull: { slots: { _id: done.slotId } } });
  else await releaseSlot(done.consultant, done.slotId);
  await tellBoth(done, "Session cancelled", (when) => `The session on ${when} was cancelled by ${session.role === "admin" ? "GIC" : session.name}.${reason ? " Reason: " + reason : ""}`);
  if (session.role !== "admin") await notifyAdmins({ type: "booking", title: "Session cancelled", body: `${session.name} cancelled a session.${reason ? " Reason: " + reason : ""}`, link: "/admin/sessions" });
  return done;
}

export async function moveBooking(b, session, slotId) {
  const p = await claimSlot(b.consultant, slotId);
  const slot = p?.slots.id(slotId);
  if (!slot) return { error: "Sorry, that slot was just taken. Please pick another." };
  if (slot.minutes !== b.minutes) {
    await releaseSlot(b.consultant, slotId);
    return { error: `Pick a ${b.minutes}-minute slot.` };
  }
  const now = new Date();
  const from = inZone(b.start, "UTC");
  const done = await Booking.findOneAndUpdate(
    { ...active(b._id), slotId: b.slotId },
    { $set: { slotId, start: slot.start }, $unset: { remindedDay: 1, remindedHour: 1 }, $push: { history: { at: now, by: session.name, role: session.role, action: "Rescheduled", note: `From ${from}` } } },
    { new: true }
  );
  if (!done) {
    await releaseSlot(b.consultant, slotId);
    return { error: "This session can no longer be moved." };
  }
  await releaseSlot(b.consultant, b.slotId);
  await tellBoth(done, "Session rescheduled", (when) => `Your session was moved by ${session.role === "admin" ? "GIC" : session.name}. New time: ${when}.`);
  return { booking: done };
}
