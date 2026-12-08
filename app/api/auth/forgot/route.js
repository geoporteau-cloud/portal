import { z } from "zod";
import { route } from "@/lib/http";
import { User } from "@/lib/models";
import { makeToken } from "@/lib/auth";
import { sendMail, mails } from "@/lib/mail";

// Always answers the same way, so nobody can test which emails have accounts.
export const POST = route(async (req) => {
  const { email } = z.object({ email: z.string().trim().email("Enter a valid email.") }).parse(await req.json());
  const user = await User.findOne({ email: email.toLowerCase() });
  if (user) {
    const { token, hash } = makeToken();
    user.resetTokenHash = hash;
    user.resetExpires = new Date(Date.now() + 60 * 60 * 1000);
    await user.save();
    await sendMail({ to: user.email, ...mails.reset(user.name, token) });
  }
  return Response.json({ ok: true });
});
