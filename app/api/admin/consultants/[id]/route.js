import { z } from "zod";
import mongoose from "mongoose";
import { route, bad } from "@/lib/http";
import { requireRole, makeToken } from "@/lib/auth";
import { User, ConsultantProfile } from "@/lib/models";
import { sendMail, mails } from "@/lib/mail";
import { audit } from "@/lib/admin";

const schema = z.object({
  status: z.enum(["Verifying", "Calibrated", "Watch", "Recalibrate"]).optional(),
  listed: z.boolean().optional(),
  fee60: z.coerce.number().min(0).max(2000).optional(),
  fee30: z.coerce.number().min(0).max(2000).optional(),
  credential: z.string().trim().max(30).optional(),
  discipline: z.string().trim().max(80).optional(),
  resendInvite: z.boolean().optional(),
});

export const PATCH = route(async (req, { params }) => {
  const { session, error } = await requireRole("admin");
  if (error) return error;
  const id = (await params).id;
  if (!mongoose.isValidObjectId(id)) return bad("Consultant not found.", 404);
  const user = await User.findOne({ _id: id, role: "consultant" });
  const profile = user && (await ConsultantProfile.findOne({ user: id }));
  if (!profile) return bad("Consultant not found.", 404);
  const { resendInvite, ...d } = schema.parse(await req.json());

  if (resendInvite) {
    const { token, hash } = makeToken();
    user.resetTokenHash = hash;
    user.resetExpires = new Date(Date.now() + 7 * 86400000);
    await user.save();
    await sendMail({ to: user.email, ...mails.invite(user.name, token) });
    await audit(session, "consultant.invite", user.email);
  }
  if (Object.keys(d).length) {
    // A consultant can only be listed once calibrated enough to take candidates: Verifying consultants stay hidden.
    if ((d.listed !== undefined || d.status !== undefined) && (d.listed ?? profile.listed) && (d.status ?? profile.status) === "Verifying") return bad("Set the status to Calibrated (or Watch) before listing this consultant.");
    profile.set(d);
    await profile.save();
    await audit(session, "consultant.update", user.email, Object.entries(d).map(([k, v]) => `${k}=${v}`).join(", "));
  }
  return Response.json({ ok: true });
});
