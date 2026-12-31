import test, { after } from "node:test";
import assert from "node:assert/strict";
import { admin, assess, book, card, close, consultant, db, member, oid, past, slot, upload } from "../helpers.mjs";
after(close);

test("from registration to placement", async () => {
  const [a, c, m] = await Promise.all([admin(), consultant(), member()]);
  await Promise.all(["CV", "Degree transcript", "IELTS TRF"].map((l) => upload(m, l)));
  await assess(m);
  assert.ok((await m.titles()).includes("Your AI assessment is complete"));
  const id = await book(m, c, await slot(c, 48));
  await past(id);
  const r = await c.ok("POST", "/api/consultant/scorecard", card(id, 4));
  const s = (await m.ok("GET", "/api/assessment")).scores;
  assert.equal(s.verified, Math.round(0.4 * s.raw + 0.6 * 80));
  assert.equal(r.verified, s.verified);
  assert.equal((await a.ok("GET", `/api/admin/members/${m.id}`)).profile.verifiedScore, s.verified);

  await m.ok("POST", "/api/plan");
  assert.equal((await m.ok("GET", "/api/plan")).plan.provisional, false);

  // Courses
  const cat = await m.ok("GET", "/api/courses");
  assert.equal(cat.advice, "Study AS 3600.");
  const course = cat.courses.find((x) => x.courseId === "T-1");
  await m.ok("POST", "/api/enrolments", { courseId: course._id, action: "join" });
  await m.no(400, "POST", "/api/enrolments", { courseId: course._id, action: "join" });
  const e = (await a.ok("GET", "/api/admin/enrolments?status=Requested")).enrolments.find((x) => x.user.id === m.id);
  await m.no(403, "PATCH", `/api/admin/enrolments/${e.id}`, { status: "Completed" });
  await a.ok("PATCH", `/api/admin/enrolments/${e.id}`, { status: "Enrolled" });
  await a.no(400, "PATCH", `/api/admin/enrolments/${e.id}`, { sessionsDone: 9 });
  await a.ok("PATCH", `/api/admin/enrolments/${e.id}`, { sessionsDone: 1 });
  const mine = (await m.ok("GET", "/api/courses")).enrolments[0];
  assert.deepEqual([mine.status, mine.progress], ["In progress", 25]);

  // Internship
  const inst = (await a.ok("POST", "/api/admin/institutes", { name: "Test Partner", type: "Employer", website: "https://partner.example", partnership: "Partner", agreementType: "MoU", agreementEnd: "2030-01-31" })).id;
  await a.no(400, "POST", "/api/admin/institutes", { name: "Bad", type: "Employer", website: "javascript:alert(1)" });
  const role = { institute: inst, title: "Civil intern", minScore: 50, positions: 1, disciplines: ["Civil"], deadline: "2030-01-31" };
  await a.ok("POST", "/api/admin/opportunities", role);
  await a.ok("POST", "/api/admin/opportunities", { ...role, title: "Old role", deadline: "2020-01-31" });
  const opp = (await a.ok("GET", "/api/admin/opportunities")).opportunities.find((o) => o.title === "Civil intern").id;
  const seen = (await m.ok("GET", "/api/placement")).roles.map((x) => x.title);
  assert.ok(seen.includes("Civil intern") && !seen.includes("Old role"));
  await a.no(400, "POST", "/api/admin/placements", { candidateId: m.id, opportunityId: opp }); // no consent yet
  await m.ok("POST", "/api/placement/consent", { agree: true });
  const p = (await a.ok("POST", "/api/admin/placements", { candidateId: m.id, opportunityId: opp })).id;
  await a.no(400, "PATCH", `/api/admin/placements/${p}`, { stage: "Not placed" }); // needs a reason
  for (const stage of ["Referred", "Interviewing", "Offer", "Placed"]) await a.ok("PATCH", `/api/admin/placements/${p}`, { stage, note: "SECRET" });
  const pl = await m.ok("GET", "/api/placement");
  assert.deepEqual(pl.placements[0].steps.map((x) => x.stage), ["Referred", "Interviewing", "Offer", "Placed"]);
  assert.equal(JSON.stringify(pl).includes("SECRET"), false);
  assert.ok((await m.titles()).includes("Internship update: Placed"));
  assert.ok(!(await a.ok("GET", "/api/admin/eligible")).candidates.some((x) => x.id === m.id));

  const h = (await a.ok("GET", `/api/admin/members/${m.id}`)).activity.map((x) => x.text).join("|");
  for (const t of ["Registered", "CV: Submitted", "Booked", "Completed", "placement.stage", "course.enrolment", "Training plan built"]) assert.ok(h.includes(t), t);
});

test("a test interrupted by an AI outage can be continued", async () => {
  const m = await member();
  await m.ok("POST", "/api/assessment/consent");
  await m.ok("POST", "/api/assessment/technical", { action: "start" });
  // What the database looks like when the answer was saved but the next question failed
  await db.collection("technicaltests").updateOne({ user: oid(m.id) }, { $set: { "items.0.answeredIndex": 1, "items.0.correct": false, "items.0.answeredAt": new Date() } });
  assert.equal((await m.ok("GET", "/api/assessment/technical")).question, null);
  assert.equal((await m.ok("POST", "/api/assessment/technical", { action: "start" })).question.number, 2);
});

test("library: starter links, then GIC's own", async () => {
  const [a, m] = await Promise.all([admin(), member()]);
  assert.ok((await m.ok("GET", "/api/resources")).starter);
  await m.no(403, "POST", "/api/admin/resources?starter=1");
  await a.ok("POST", "/api/admin/resources?starter=1");
  await a.no(400, "POST", "/api/admin/resources", { title: "Bad", url: "javascript:1", section: "Technical library" });
  await a.ok("POST", "/api/admin/resources", { title: "AS 3600", url: "https://example.com", section: "Technical library", disciplines: ["Structural"], countries: ["Australia"] });
  assert.ok((await m.ok("GET", "/api/resources")).resources.some((r) => r.title === "AS 3600" && r.updatedAt));
});

test("every page opens for its own role", async () => {
  const [a, c, m] = await Promise.all([admin(), consultant(), member()]);
  const pages = [
    [m, "/candidate", ["", "/profile", "/assessment", "/find", "/sessions", "/plan", "/courses", "/library", "/internships", "/notifications", "/messages"]],
    [c, "/consultant", ["", "/availability", "/history", "/profile", "/notifications", "/messages"]],
    [a, "/admin", ["", "/members", `/members/${m.id}`, "/review", "/sessions", "/courses", "/consultants", "/institutes", "/opportunities", "/internships", "/library", "/reports", "/activity", "/notifications", "/messages"]],
  ];
  await Promise.all(pages.map(async ([p, base, list]) => { for (const x of list) assert.equal((await p.call("GET", base + x, null, { raw: true })).status, 200, base + x); }));
});
