import bcrypt from "bcryptjs";
import { z } from "zod";
import { route, bad } from "@/lib/http";
import { User } from "@/lib/models";
import { setSessionCookie } from "@/lib/auth";
import { tooMany, hit, clear } from "@/lib/rateLimit";

const schema = z.object({ email: z.string().trim().email("Enter a valid email."), password: z.string().min(1, "Enter your password.") });

export const POST = route(async (req) => {
  const { email, password } = schema.parse(await req.json());
  const key = `login:${email.toLowerCase()}`;
  if (tooMany(key)) return bad("Too many attempts. Wait 15 minutes or reset your password.", 429);
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    hit(key);
    return bad("Email or password is incorrect.", 401);
  }
  clear(key);
  await setSessionCookie(user);
  return Response.json({ ok: true, role: user.role });
});
