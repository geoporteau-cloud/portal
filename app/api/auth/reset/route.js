import bcrypt from "bcryptjs";
import { z } from "zod";
import { route, bad } from "@/lib/http";
import { User } from "@/lib/models";
import { hashToken } from "@/lib/auth";

const schema = z.object({ token: z.string().min(10), password: z.string().min(8, "Password must be at least 8 characters.") });

export const POST = route(async (req) => {
  const { token, password } = schema.parse(await req.json());
  const user = await User.findOne({ resetTokenHash: hashToken(token), resetExpires: { $gt: new Date() } });
  if (!user) return bad("This link is invalid or has expired. Ask for a new one.");
  user.passwordHash = await bcrypt.hash(password, 12);
  user.resetTokenHash = undefined;
  user.resetExpires = undefined;
  await user.save();
  return Response.json({ ok: true });
});
