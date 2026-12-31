import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { admin, book, card, close, consultant, db, form, inHours, member, oid, past, pdf, slot, upload } from "../helpers.mjs";

let a, c, m, n;
before(async () => { [a, c, m, n] = await Promise.all([admin(), consultant({ meetingUrl: "https://meet.example/room" }), member(), member()]); });
after(close);
const slots = async () => Object.fromEntries((await c.ok("GET", "/api/consultant/slots")).slots.map((s) => [s._id, s.booked]));
const mine = async (p, id) => (await p.ok("GET", "/api/bookings")).bookings.find((b) => b.id === id);

test("book, reschedule and cancel keep the slots right on every dashboard", async () => {
  const [s1, s2, s3] = [await slot(c, 48), await slot(c, 72), await slot(c, 96, 30)];
  const race = await Promise.all([m, n].map((p) => p.call("POST", "/api/bookings", { consultantId: c.id, slotId: s1 })));
  assert.deepEqual(race.map((r) => r.status).sort(), [200, 409], "only one person gets the slot");
  const won = race[0].status === 200 ? m : n, lost = won === m ? n : m;
  const id = race.find((r) => r.status === 200).data.id;
  assert.equal((await mine(won, id)).meetingUrl, "https://meet.example/room");
  assert.ok(await mine(c, id));
  assert.ok((await a.ok("GET", "/api/admin/bookings")).sessions.some((b) => b.id === id));
  assert.ok((await c.titles()).includes("Session booked"));

  await lost.no(404, "PATCH", `/api/bookings/${id}`, { action: "cancel" });
  await won.no(409, "PATCH", `/api/bookings/${id}`, { action: "move", slotId: s3 }); // different length
  assert.equal((await slots())[s3], false, "a refused move releases the slot");
  await won.ok("PATCH", `/api/bookings/${id}`, { action: "move", slotId: s2 });
  let s = await slots();
  assert.deepEqual([s[s1], s[s2]], [false, true]);
  assert.ok((await c.titles()).includes("Session rescheduled"));
  await won.ok("PATCH", `/api/bookings/${id}`, { action: "cancel", reason: "Ill" });
  assert.equal((await slots())[s2], false, "a member's cancellation opens the slot again");
  assert.equal((await mine(c, id)).cancelReason, "Ill");
  await won.no(400, "PATCH", `/api/bookings/${id}`, { action: "cancel" });

  const id2 = await book(lost, c, s2);
  await c.no(400, "PATCH", `/api/bookings/${id2}`, { action: "cancel" }); // needs a reason
  await c.ok("PATCH", `/api/bookings/${id2}`, { action: "cancel", reason: "Travelling" });
  assert.equal(s2 in (await slots()), false, "a consultant's cancellation removes the slot");
});

test("slots can be edited but not when booked", async () => {
  const s = await slot(c, 120), busy = await slot(c, 130);
  await c.ok("PUT", "/api/consultant/slots", { id: s, start: inHours(125).toISOString(), minutes: 30 });
  await c.no(400, "PUT", "/api/consultant/slots", { id: s, start: inHours(130).toISOString(), minutes: 30 });
  const x = await member();
  await book(x, c, busy);
  await c.no(409, "PUT", "/api/consultant/slots", { id: busy, start: inHours(140).toISOString(), minutes: 60 });
});

test("scorecard draft, submission, feedback and payment", async () => {
  const x = await member();
  const id = await book(x, c, await slot(c, 150));
  await x.no(403, "PATCH", `/api/bookings/${id}`, { action: "link", meetingUrl: "https://evil.example" });
  await c.no(400, "PATCH", `/api/bookings/${id}`, { action: "link", meetingUrl: "javascript:alert(1)" });
  await c.ok("PATCH", `/api/bookings/${id}`, { action: "link", meetingUrl: "https://meet.example/new" });
  assert.equal((await mine(x, id)).meetingUrl, "https://meet.example/new");

  await c.ok("PUT", "/api/consultant/scorecard", { ...card(id, 2), strengths: "x" });
  assert.equal((await c.ok("GET", `/api/consultant/prep/${id}`)).draft.scores.technical, 2);
  assert.equal((await a.ok("GET", `/api/admin/members/${x.id}`)).scorecards.length, 0, "a draft is not a score");
  await c.no(400, "POST", "/api/consultant/scorecard", card(id)); // not started
  await past(id);
  assert.ok((await a.ok("GET", "/api/admin/bookings?view=due")).sessions.some((b) => b.id === id));
  await c.ok("POST", "/api/consultant/scorecard", card(id));
  assert.equal((await c.ok("GET", `/api/consultant/prep/${id}`)).draft, null);
  const seen = await x.ok("GET", "/api/assessment");
  assert.equal(seen.scorecard.recommendations, "Study AS 3600.");
  assert.equal(JSON.stringify(seen).includes("PRIVATE-NOTE"), false);

  await x.ok("PATCH", `/api/bookings/${id}`, { action: "feedback", rating: 4, comment: "Helpful" });
  await c.no(403, "PATCH", `/api/bookings/${id}`, { action: "feedback", rating: 5 });
  await x.no(403, "PATCH", `/api/admin/bookings/${id}`, { payout: "Paid" });
  await a.ok("PATCH", `/api/admin/bookings/${id}`, { payment: "Received", ref: "TX1" });
  await a.ok("PATCH", `/api/admin/bookings/${id}`, { payout: "Paid", ref: "TX2" });
  const h = await c.ok("GET", "/api/consultant/history");
  const row = h.sessions.find((s) => s.id === id);
  assert.deepEqual([row.total, row.feedback.rating, row.payout, row.payoutRef, h.totals.paid], [80, 4, "Paid", "TX2", 80]);
  assert.equal((await mine(x, id)).payment, "Received");
});

test("reminders go out once, to the right people", async () => {
  const x = await member(), y = await member();
  const soon = await book(x, c, await slot(c, 200)), over = await book(y, c, await slot(c, 210));
  await db.collection("bookings").updateOne({ _id: oid(soon) }, { $set: { start: inHours(5) } });
  await past(over, 3);
  const has = async (p, t) => (await p.titles()).filter((q) => q === t).length;
  for (let i = 0; i < 40 && !((await has(x, "Your session is within 24 hours")) && (await db.collection("notifications").countDocuments({ link: `/consultant/scorecard/${over}` }))); i++) await new Promise((r) => setTimeout(r, 500));
  await new Promise((r) => setTimeout(r, 4500)); // two more rounds
  assert.equal(await has(x, "Your session is within 24 hours"), 1);
  assert.equal(await has(y, "Your session is within 24 hours"), 0);
  assert.equal(await db.collection("notifications").countDocuments({ link: `/consultant/scorecard/${over}`, title: "A scorecard is due" }), 1);
});

test("messages with attachments, and access after a booking", async () => {
  const x = await member(), out = await member();
  await x.no(403, "POST", "/api/messages", form({ to: c.id, body: "Hi" }));
  await book(x, c, await slot(c, 220));
  await x.no(400, "POST", "/api/messages", form({ to: c.id, body: "" }));
  await x.ok("POST", "/api/messages", form({ to: c.id, body: "Hi", file: pdf("plan") }));
  await x.ok("POST", "/api/messages", form({ to: c.id, body: "Second" }));
  assert.equal((await c.titles()).filter((t) => t === `New message from ${x.name}`).length, 1);
  const msg = (await c.ok("GET", `/api/messages?with=${x.id}`)).chats.find((q) => q.key === x.id).messages[0];
  assert.equal(msg.file.name, "plan.pdf");
  assert.equal((await c.call("GET", `/api/messages/${msg.id}`, null, { raw: true })).status, 200);
  await out.no(404, "GET", `/api/messages/${msg.id}`);
  const doc = await upload(x, "CV");
  assert.equal((await c.call("GET", `/api/documents/${doc}`, null, { raw: true })).status, 200);
});
