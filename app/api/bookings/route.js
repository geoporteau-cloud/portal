import { z } from "zod";
import mongoose from "mongoose";
import { route, bad } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { Booking, ConsultantProfile, CandidateProfile, User, Message } from "@/lib/models";
import { sendMail, mails } from "@/lib/mail";

/* Candidates see their bookings; consultants see their session queue. */
export const GET = route(async () => {
  const { session, error } = await requireRole("candidate", "consultant");
  if (error) return error;
  const mine = session.role === "candidate" ? { candidate: session.id } : { consultant: session.id };
  const list = await Booking.find(mine)
    .sort({ start: 1 })
    .populate("candidate", "name memberId")
    .populate("consultant", "name")
    .lean();

  let profiles = {};
  if (session.role === "consultant") {
    const ps = await CandidateProfile.find({ user: { $in: list.map((b) => b.candidate._id) } }).select("user discipline targetCountry rawScore").lean();
    profiles = Object.fromEntries(ps.map((p) => [String(p.user), p]));
  }
  return Response.json({
    bookings: list.map((b) => ({
      id: String(b._id),
      start: b.start,
      minutes: b.minutes,
      feeUSD: b.feeUSD,
      status: b.status,
      consultant: { id: String(b.consultant._id), name: b.consultant.name },
      candidate: {
        id: String(b.candidate._id),
        name: b.candidate.name,
        memberId: b.candidate.memberId,
        ...(profiles[String(b.candidate._id)] ? { discipline: profiles[String(b.candidate._id)].discipline, targetCountry: profiles[String(b.candidate._id)].targetCountry, rawScore: profiles[String(b.candidate._id)].rawScore } : {}),
      },
    })),
  });
});

/*
 * Book a slot. The slot is claimed atomically so two candidates can't take the same one.
 * PAYMENT: the gateway is not connected yet. When it is, create the booking as "Pending payment",
 * redirect to the gateway, and confirm it from the gateway's webhook.
 */
export const POST = route(async (req) => {
  const { session, error } = await requireRole("candidate");
  if (error) return error;
  const { consultantId, slotId } = z.object({ consultantId: z.string(), slotId: z.string() }).parse(await req.json());
  if (!mongoose.isValidObjectId(consultantId) || !mongoose.isValidObjectId(slotId)) return bad("Slot not found.", 404);

  const open = await Booking.countDocuments({ candidate: session.id, status: { $in: ["Confirmed", "Pending payment"] }, start: { $gt: new Date() } });
  if (open >= 2) return bad("You already have two upcoming sessions.");

  const p = await ConsultantProfile.findOneAndUpdate(
    { user: consultantId, listed: true, slots: { $elemMatch: { _id: slotId, booked: false, start: { $gt: new Date() } } } },
    { $set: { "slots.$.booked": true } },
    { new: true }
  );
  if (!p) return bad("Sorry, that slot was just taken. Please pick another.", 409);
  const slot = p.slots.id(slotId);
  const fee = slot.minutes === 30 ? p.fee30 : p.fee60;

  const booking = await Booking.create({ candidate: session.id, consultant: consultantId, slotId, start: slot.start, minutes: slot.minutes, feeUSD: fee, status: "Confirmed" });

  const [cand, cons] = await Promise.all([User.findById(session.id), User.findById(consultantId)]);
  const whenPK = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Karachi", dateStyle: "full", timeStyle: "short" }).format(slot.start);
  await Message.create([
    { to: consultantId, fromLabel: "GIC Assist", body: `New ${slot.minutes}-minute session booked by ${cand.name} (${cand.memberId}).` },
    { to: session.id, fromLabel: "GIC Assist", body: `Your session with ${cons.name} is booked for ${whenPK} (Pakistan time).` },
  ]);
  await sendMail({ to: cand.email, ...mails.booking(cand.name, cons.name, whenPK, fee) });

  return Response.json({ ok: true, id: String(booking._id) });
});
