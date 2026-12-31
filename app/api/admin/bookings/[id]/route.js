import { z } from "zod";
import mongoose from "mongoose";
import { route, bad } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { Booking } from "@/lib/models";
import { audit } from "@/lib/admin";
import { notify } from "@/lib/notify";

const ref = z.string().trim().max(120).optional().default("");
const schema = z.union([
  z.object({ payment: z.enum(["Due", "Received", "Waived", "Refunded"]), ref }),
  z.object({ payout: z.enum(["Pending", "Paid"]), ref }),
]);

/* Records money by hand until a payment gateway is connected: `payment` from the member, `payout` to the consultant. */
export const PATCH = route(async (req, { params }) => {
  const { session, error } = await requireRole("admin");
  if (error) return error;
  const id = (await params).id;
  const b = mongoose.isValidObjectId(id) && (await Booking.findById(id));
  if (!b) return bad("Session not found.", 404);
  const d = schema.parse(await req.json());
  const kind = d.payment ? "payment" : "payout";
  if (d.payout === "Paid" && b.status !== "Completed") return bad("The consultant is paid once the session is completed.");
  b[kind] = { status: d[kind], at: new Date(), by: session.name, ref: d.ref };
  b.history.push({ by: session.name, role: "admin", action: `${kind === "payment" ? "Member payment" : "Consultant payment"}: ${d[kind]}`, note: d.ref });
  await b.save();
  await audit(session, `session.${kind}`, id, `USD ${b.feeUSD}: ${d[kind]}${d.ref ? " · " + d.ref : ""}`);
  if (d.payment && d.payment !== "Due") await notify(b.candidate, { type: "booking", title: `Payment ${d.payment.toLowerCase()}`, body: `Your session fee of USD ${b.feeUSD} is marked as ${d.payment.toLowerCase()}.`, link: "/candidate/sessions" });
  if (d.payout === "Paid") await notify(b.consultant, { type: "booking", title: "Session payment sent", body: `USD ${b.feeUSD} is marked as paid.`, link: "/consultant/history" });
  return Response.json({ ok: true });
});
