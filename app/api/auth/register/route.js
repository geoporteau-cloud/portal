import bcrypt from "bcryptjs";
import { z } from "zod";
import { route, bad } from "@/lib/http";
import { User, CandidateProfile, nextMemberId } from "@/lib/models";
import { makeToken, setSessionCookie } from "@/lib/auth";
import { sendMail, mails } from "@/lib/mail";
import { DEFAULT_ACADEMICS } from "@/lib/options";
import { notify, notifyAdmins } from "@/lib/notify";

const schema = z.object({
  name: z.string().trim().min(2, "Enter your full name."),
  email: z.string().trim().email("Enter a valid email."),
  password: z.string().min(8, "Password must be at least 8 characters."),
  discipline: z.string().optional(),
  targetCountry: z.string().optional(),
});

// Public sign-up is for candidates only. Consultants and admins are created by GIC (see scripts/seed.mjs).
export const POST = route(async (req) => {
  const data = schema.parse(await req.json());
  const email = data.email.toLowerCase();
  if (await User.exists({ email })) return bad("An account with this email already exists.", 409);

  const { token, hash } = makeToken();
  const user = await User.create({
    name: data.name,
    email,
    passwordHash: await bcrypt.hash(data.password, 12),
    role: "candidate",
    memberId: await nextMemberId("PK"),
    verifyTokenHash: hash,
  });
  await CandidateProfile.create({
    user: user._id,
    discipline: data.discipline,
    targetCountry: data.targetCountry,
    academics: DEFAULT_ACADEMICS,
  });
  await notify(user._id, { type: "account", title: "Welcome to Geoporte International Connect", body: "Complete your profile and upload your documents to get started.", link: "/candidate/profile" });
  await notifyAdmins({ type: "account", title: "New member registered", body: `${user.name} (${user.memberId})`, link: `/admin/members/${user._id}` });

  const m = mails.verify(user.name, token);
  await sendMail({ to: email, ...m });
  await setSessionCookie(user);
  return Response.json({ ok: true, role: user.role });
});
