import { route, bad } from "@/lib/http";
import { runReminders } from "@/lib/reminders";

/* Called daily by Vercel (vercel.json), which sends CRON_SECRET. Without that secret set, this stays closed. */
export const GET = route(async (req) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return bad("Not allowed.", 401);
  if (process.env.REMINDERS_OFF === "1") return Response.json({ sent: 0 });
  return Response.json({ sent: await runReminders() });
});
