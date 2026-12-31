import test, { after } from "node:test";
import assert from "node:assert/strict";
import { admin, close } from "../helpers.mjs";
after(close);

test("every number on the overview equals the list behind it", async () => {
  const a = await admin();
  const o = await a.ok("GET", "/api/admin/overview");
  const total = async (q) => (await a.ok("GET", "/api/admin/members?" + q)).total;
  for (const [label, n, key] of o.funnel) assert.equal(await total(key ? `stage=${key}` : ""), n, label);
  assert.ok(o.funnel[0][1] > 5 && o.funnel.at(-1)[1] > 0, "there is data to compare");
  for (const b of ["Green", "Amber", "Red"]) assert.equal(await total(`band=${b}`), o.bands[b], b);

  const docs = await a.ok("GET", "/api/admin/review?tab=documents");
  assert.equal(docs.items.reduce((n, i) => n + i.docs.length, 0), o.queues.documents);
  assert.equal((await a.ok("GET", "/api/admin/review?tab=academics")).items.length, o.queues.pendingAcademics);
  assert.equal((await a.ok("GET", "/api/admin/eligible")).candidates.length, o.queues.eligible);
  assert.equal((await a.ok("GET", "/api/admin/placements?stage=active")).placements.length, o.queues.openPlacements);
  assert.equal((await a.ok("GET", "/api/admin/bookings?view=upcoming")).sessions.length, o.queues.upcoming);
  assert.equal((await a.ok("GET", "/api/admin/bookings?view=due")).sessions.length, o.queues.scorecardsDue);
  assert.equal((await a.ok("GET", "/api/admin/enrolments?status=Requested")).enrolments.length, o.queues.courseRequests);

  const r = await a.ok("GET", "/api/admin/reports");
  assert.deepEqual(r.funnel, o.funnel);
  assert.equal((await a.ok("GET", "/api/admin/reports?discipline=Mechanical")).members, 0);
  assert.equal((await a.ok("GET", "/api/admin/reports?to=2020-01-01")).members, 0);
  const csv = (await a.call("GET", "/api/admin/export?type=members&stage=verified", null, { raw: true })).data;
  assert.equal(csv.trim().split("\n").length - 1, await total("stage=verified"));
  for (const t of ["placements", "sessions", "courses", "activity"]) assert.equal((await a.call("GET", `/api/admin/export?type=${t}`, null, { raw: true })).status, 200, t);
});
