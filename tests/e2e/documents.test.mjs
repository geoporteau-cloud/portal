import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { admin, close, consultant, form, member, pdf, upload } from "../helpers.mjs";

let a, m, other;
before(async () => { [a, m, other] = await Promise.all([admin(), member(), member()]); });
after(close);
const queued = async (tab, p) => (await a.ok("GET", `/api/admin/review?tab=${tab}`)).items.find((i) => i.userId === p.id);
const mine = async (id) => (await m.ok("GET", "/api/documents")).docs.find((d) => d._id === id);

test("upload, query, answer, reject, resubmit, verify", async () => {
  const id = await upload(m, "CV", "first");
  assert.ok((await queued("documents", m)).docs.some((d) => d.id === id), "a new upload reaches GIC without the AI");
  assert.ok((await a.titles()).includes("New document to review"));

  const say = (status, version, note = "") => ({ kind: "document", docId: id, version, status, note });
  assert.match(await a.no(400, "PATCH", "/api/admin/review", say("Rejected", 0)), /reason/);
  await a.ok("PATCH", "/api/admin/review", say("Query raised", 0, "Which years does this cover?"));
  let d = await mine(id);
  assert.deepEqual([d.status, d.reviewNote, d.reviewedBy], ["Query raised", "Which years does this cover?", "Test Admin"]);
  assert.ok((await m.titles()).includes("CV: GIC has a question"));
  assert.equal(await queued("documents", m), undefined);
  assert.ok(await queued("waiting", m));

  await other.no(404, "POST", `/api/documents/${id}`, form({ reply: "not mine" }));
  await m.ok("POST", `/api/documents/${id}`, form({ reply: "2019 to 2024" }));
  assert.ok(await queued("documents", m));

  await a.ok("PATCH", "/api/admin/review", say("Rejected", 0, "Page two is missing."));
  await m.no(400, "POST", `/api/documents/${id}`, form({ reply: "but" }));
  await m.no(400, "POST", `/api/documents/${id}`, form({ file: new File(["not a pdf"], "x.pdf", { type: "application/pdf" }) }));
  await m.ok("POST", `/api/documents/${id}`, form({ file: pdf("second"), reply: "Full copy" }));
  await a.no(409, "PATCH", "/api/admin/review", say("Verified", 0)); // the admin was looking at the old file
  await a.ok("PATCH", "/api/admin/review", say("Verified", 1));

  d = await mine(id);
  assert.equal(d.status, "Verified");
  assert.deepEqual(d.history.map((h) => h.action), ["Submitted", "Query raised", "Answered the query", "Rejected", "Resubmitted", "Verified"]);
  assert.ok(d.history.every((h) => h.at && h.by));
  assert.equal(JSON.stringify(d).includes("storageKey"), false);
  assert.match((await a.call("GET", `/api/documents/${id}`, null, { raw: true })).data, /second/);
  assert.match((await a.call("GET", `/api/documents/${id}?v=0`, null, { raw: true })).data, /first/);
  await m.no(400, "DELETE", `/api/documents/${id}`);
  const log = await a.ok("GET", "/api/admin/activity?module=document");
  assert.equal(log.log.filter((l) => l.target === m.memberId).length, 3);
});

test("the AI flags but never rejects, and never overrides a person", async () => {
  await m.ok("POST", "/api/assessment/consent");
  const id = await upload(m, "Other"); // the fake AI raises a flag for this type
  assert.equal((await m.ok("POST", `/api/documents/${id}/check`)).status, "Flagged");
  await a.ok("PATCH", "/api/admin/review", { kind: "document", docId: id, version: 0, status: "Verified" });
  assert.equal((await m.ok("POST", `/api/documents/${id}/check`)).status, "Verified");
});

test("academic entries: query, answer, verify, and an edit starts again", async () => {
  const p = (await m.ok("GET", "/api/profile")).profile;
  const save = (academics) => m.ok("PUT", "/api/profile", { name: m.name, phone: "0300 1112223", discipline: "Civil", targetCountry: "Australia", university: "NUST", experience: "2 to 5 years", linkedin: "https://www.linkedin.com/in/x", timeZone: "Europe/London", academics });
  const rows = p.academics.map((x, i) => ({ _id: x._id, stage: x.stage, institution: "NUST", result: `R${i}` }));
  await save(rows);
  assert.equal((await m.ok("GET", "/api/me")).timeZone, "Europe/London");
  await m.no(400, "PUT", "/api/profile", { name: m.name, discipline: "Civil", targetCountry: "Australia", experience: "", linkedin: "javascript:alert(1)", academics: [] });
  const item = await queued("academics", m);
  const say = (status, note = "") => a.ok("PATCH", "/api/admin/review", { kind: "academic", profileId: item.profileId, academicId: rows[1]._id, status, note });
  await say("Query raised", "Which campus?");
  await m.ok("PATCH", "/api/profile", { academicId: rows[1]._id, reply: "Islamabad" });
  await say("Verified");
  await save(rows); // nothing changed: the decision stays
  const entry = async () => (await m.ok("GET", "/api/profile")).profile.academics.find((x) => x._id === rows[1]._id);
  assert.deepEqual([(await entry()).status, (await entry()).history.length], ["Verified", 3]);
  rows[1].result = "Changed";
  await save(rows);
  assert.equal((await entry()).status, "Pending");
  assert.match((await entry()).history.at(-1).note, /R1/);
});

test("who can open a document", async () => {
  const id = await upload(m, "Portfolio");
  const c = await consultant();
  await other.no(404, "GET", `/api/documents/${id}`);
  await c.no(404, "GET", `/api/documents/${id}`);
  for (const p of [m, c]) for (const url of ["/api/admin/review", "/api/admin/activity", "/api/admin/export?type=members", "/api/admin/bookings", "/api/admin/reports"]) await p.no(403, "GET", url);
  assert.equal((await m.call("GET", "/admin/reports", null, { raw: true })).status, 307);
});

test("possible duplicates are pointed out", async () => {
  const x = await member("Same Person"), y = await member("same  person");
  const d = await a.ok("GET", `/api/admin/members/${x.id}`);
  assert.deepEqual(d.duplicates.map((q) => [q.id, q.why]), [[y.id, "same name"]]);
  assert.ok((await a.ok("GET", "/api/admin/members?duplicates=1")).members.some((q) => q.id === y.id));
});
