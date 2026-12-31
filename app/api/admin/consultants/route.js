import { z } from "zod";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { route, bad } from "@/lib/http";
import { requireRole, makeToken } from "@/lib/auth";
import { User, ConsultantProfile, Scorecard, CandidateProfile, Booking } from "@/lib/models";
import { sendMail, mails } from "@/lib/mail";
import { audit, BOOKING_VIEWS } from "@/lib/admin";
import { CALIBRATION_WARN } from "@/lib/options";

/* Consultant panel with calibration stats: how far each consultant's scores sit from the AI score. */
export const GET = route(async () => {
  const { error } = await requireRole("admin");
  if (error) return error;
  const profiles = await ConsultantProfile.find({}).populate("user", "name email").lean();
  const cards = await Scorecard.find({}).select("consultant candidate total").lean();
  const raws = await CandidateProfile.find({ user: { $in: cards.map((c) => c.candidate) } }).select("user rawScore").lean();
  const rawBy = Object.fromEntries(raws.map((r) => [String(r.user), r.rawScore]));
  const upcoming = await Booking.aggregate([{ $match: { status: "Confirmed", start: { $gt: new Date() } } }, { $group: { _id: "$consultant", n: { $sum: 1 } } }]);
  const upBy = Object.fromEntries(upcoming.map((u) => [String(u._id), u.n]));

  const due = await Booking.aggregate([{ $match: BOOKING_VIEWS.due() }, { $group: { _id: "$consultant", n: { $sum: 1 } } }]);
  const dueBy = Object.fromEntries(due.map((u) => [String(u._id), u.n]));
  const names = await User.find({ _id: { $in: cards.map((c) => c.candidate) } }).select("name memberId").lean();
  const nameBy = Object.fromEntries(names.map((u) => [String(u._id), u]));

  const list = profiles.filter((p) => p.user).map((p) => {
    const mine = cards.filter((c) => String(c.consultant) === String(p.user._id));
    const paired = mine.filter((c) => rawBy[String(c.candidate)] != null);
    const avg = mine.length ? Math.round(mine.reduce((s, c) => s + c.total, 0) / mine.length) : null;
    const gap = paired.length ? Math.round((paired.reduce((s, c) => s + (c.total - rawBy[String(c.candidate)]), 0) / paired.length) * 10) / 10 : null;
    return {
      id: String(p.user._id), name: p.user.name, email: p.user.email, title: p.title, credential: p.credential, city: p.city, country: p.country,
      timeZone: p.timeZone, discipline: p.discipline, years: p.years, fee60: p.fee60, fee30: p.fee30, status: p.status, listed: p.listed,
      openSlots: (p.slots || []).filter((s) => !s.booked && s.start > new Date()).length, upcoming: upBy[String(p.user._id)] || 0,
      due: dueBy[String(p.user._id)] || 0, nextSlot: (p.slots || []).filter((s) => !s.booked && s.start > new Date()).map((s) => s.start).sort((a, b) => a - b)[0] || null, rating: p.rating,
      pairs: paired.map((c) => ({ id: String(c.candidate), name: nameBy[String(c.candidate)]?.name, ai: rawBy[String(c.candidate)], consultant: c.total, gap: c.total - rawBy[String(c.candidate)] })).sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap)),
      sessions: p.sessions, scorecards: mine.length, avgScore: avg, gapVsAI: gap,
      suggestReview: gap != null && paired.length >= 3 && Math.abs(gap) > CALIBRATION_WARN,
    };
  });
  return Response.json({ consultants: list, warnAt: CALIBRATION_WARN });
});

const schema = z.object({
  name: z.string().trim().min(2, "Enter the consultant's name.").max(120),
  email: z.string().trim().email("Enter a valid email."),
  title: z.string().trim().max(20).optional().default(""),
  credential: z.string().trim().max(30).optional().default(""),
  city: z.string().trim().max(60).optional().default(""),
  country: z.string().trim().max(60),
  timeZone: z.string().trim().max(60),
  discipline: z.string().trim().max(80),
  years: z.coerce.number().int().min(0).max(60).optional().default(0),
  fee60: z.coerce.number().min(0).max(2000).default(100),
  fee30: z.coerce.number().min(0).max(2000).default(50),
});

/* GIC adds a consultant: creates the account and emails a link to set a password (valid 7 days). */
export const POST = route(async (req) => {
  const { session, error } = await requireRole("admin");
  if (error) return error;
  const d = schema.parse(await req.json());
  try { new Intl.DateTimeFormat("en", { timeZone: d.timeZone }); } catch { return bad("Unknown time zone."); }
  if (await User.exists({ email: d.email.toLowerCase() })) return bad("An account with this email already exists.", 409);

  const { token, hash } = makeToken();
  const user = await User.create({
    name: d.name, email: d.email, role: "consultant", emailVerified: true,
    passwordHash: await bcrypt.hash(crypto.randomBytes(24).toString("hex"), 12),
    resetTokenHash: hash, resetExpires: new Date(Date.now() + 7 * 86400000),
  });
  const { name, email, ...rest } = d;
  await ConsultantProfile.create({ user: user._id, ...rest, status: "Verifying", listed: false });
  await sendMail({ to: user.email, ...mails.invite(user.name, token) });
  await audit(session, "consultant.create", user.email, d.name);
  return Response.json({ ok: true, id: String(user._id) });
});

