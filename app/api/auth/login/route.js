import bcrypt from "bcryptjs";
import { z } from "zod";
import { route, bad } from "@/lib/http";
import { User } from "@/lib/models";
import { setSessionCookie } from "@/lib/auth";

const schema = z.object({ email: z.string().trim().email("Enter a valid email."), password: z.string().min(1, "Enter your password.") });

export const POST = route(async (req) => {
  const { email, password } = schema.parse(await req.json());
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) return bad("Email or password is incorrect.", 401);
  await setSessionCookie(user);
  return Response.json({ ok: true, role: user.role });
});
