import { z } from "zod";
import { route, bad } from "@/lib/http";
import { User } from "@/lib/models";
import { hashToken, makeToken, requireRole } from "@/lib/auth";
import { sendMail, mails } from "@/lib/mail";

// POST { token } verifies the email.
export const POST = route(async (req) => {
  const { token } = z.object({ token: z.string().min(10) }).parse(await req.json());
  const user = await User.findOne({ verifyTokenHash: hashToken(token) });
  if (!user) return bad("This link is invalid or already used.");
  user.emailVerified = true;
  user.verifyTokenHash = undefined;
  await user.save();
  return Response.json({ ok: true });
});

// PUT resends the verification email to the logged-in user.
export const PUT = route(async () => {
  const { session, error } = await requireRole();
  if (error) return error;
  const user = await User.findById(session.id);
  if (user.emailVerified) return Response.json({ ok: true, already: true });
  const { token, hash } = makeToken();
  user.verifyTokenHash = hash;
  await user.save();
  await sendMail({ to: user.email, ...mails.verify(user.name, token) });
  return Response.json({ ok: true });
});
