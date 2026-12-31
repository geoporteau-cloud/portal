import test from "node:test";
import assert from "node:assert/strict";
import { zonedToUtc, utcToZoned } from "../lib/time.js";
import { rawScore, consultantScore, finalScore, band, DOMAINS } from "../lib/scoring.js";
import { recommend, progressOf } from "../lib/courses.js";
import { profileItems, percent } from "../lib/profile.js";

test("time zones, including daylight-saving changes", () => {
  assert.equal(zonedToUtc("2026-01-15", "18:00", "Asia/Karachi"), "2026-01-15T13:00:00.000Z");
  assert.equal(zonedToUtc("2026-01-15", "18:00", "Australia/Melbourne"), "2026-01-15T07:00:00.000Z"); // summer, +11
  assert.equal(zonedToUtc("2026-07-15", "18:00", "Australia/Melbourne"), "2026-07-15T08:00:00.000Z"); // winter, +10
  // Melbourne goes from +11 to +10 on 5 April 2026 at 03:00
  assert.equal(zonedToUtc("2026-04-05", "01:00", "Australia/Melbourne"), "2026-04-04T14:00:00.000Z");
  assert.equal(zonedToUtc("2026-04-05", "09:00", "Australia/Melbourne"), "2026-04-04T23:00:00.000Z");
  assert.equal(zonedToUtc("2026-03-08", "09:00", "America/New_York"), "2026-03-08T13:00:00.000Z");
  for (const tz of ["Asia/Karachi", "Australia/Melbourne", "America/New_York", "Europe/London"])
    assert.deepEqual(utcToZoned(zonedToUtc("2026-10-25", "18:30", tz), tz), { date: "2026-10-25", time: "18:30" });
});

test("40% AI + 60% consultant, weighted by domain", () => {
  assert.equal(DOMAINS.reduce((n, d) => n + d.weight, 0), 100);
  const ai = { technical: { score: 4 }, english: { score: 3 }, experience: { score: 3 }, credentials: { score: 5 } };
  assert.equal(rawScore(ai), 76); // (24 + 9 + 9 + 15) / 75
  assert.equal(rawScore({ ...ai, english: undefined }), null);
  const c = consultantScore({ technical: 4, english: 3, communication: 4, experience: 3, credentials: 5, readiness: 2 });
  assert.equal(c, 73); // 24 + 9 + 12 + 9 + 15 + 4
  assert.equal(finalScore(76, 73), 74);
  assert.equal(finalScore(76, null), null);
  assert.deepEqual([band(75), band(74), band(50), band(49), band(90, "Flagged"), band(90, "Hold")], ["Green", "Amber", "Amber", "Red", "Red", "Green"]);
});

test("course suggestions follow the gaps", () => {
  const c = (courseId, category, field, topic, level = "Intermediate") => ({ courseId, category, field, topic, title: topic, level, targetMarket: "All" });
  const all = [c("1", "Engineering technical", "Civil Engineering", "Roads"), c("2", "Engineering technical", "Mechanical Engineering", "Pumps"), c("3", "Soft skills", "All fields", "Presenting"), c("4", "Engineering technical", "Civil Engineering", "Structural steel")];
  const ids = (d, o) => recommend(all, d, o).map((r) => r.course.courseId);
  assert.deepEqual(ids([{ key: "technical", label: "T", score: 3 }], { discipline: "Structural" }), ["4", "1"]);
  assert.deepEqual(ids([{ key: "technical", label: "T", score: 3 }, { key: "communication", label: "C", score: 2 }], { discipline: "Civil" }).slice(0, 2), ["3", "1"]);
  assert.deepEqual(ids([{ key: "technical", label: "T", score: 4.5 }, { key: "english", label: "E", score: null }], { discipline: "Civil" }), []);
  assert.equal(progressOf({ status: "In progress", sessionsDone: 1 }, { sessions: 4 }), 25);
});

test("a rejected document does not count towards the profile", () => {
  const docs = [{ label: "CV", status: "Rejected" }];
  assert.equal(profileItems({ name: "A" }, {}, docs).find((i) => i.label === "CV").done, false);
  assert.equal(percent(profileItems({ name: "A" }, {}, [{ label: "CV", status: "Uploaded" }])), 20);
});
