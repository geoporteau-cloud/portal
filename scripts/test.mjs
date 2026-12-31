/*
 * Runs every test: npm test
 * Uses a throwaway database in memory and fake AI results. It never touches the database in .env.
 */
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { readdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import net from "node:net";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

const freePort = () => new Promise((ok) => { const s = net.createServer().listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => ok(port)); }); });
const files = (dir) => readdirSync(dir).filter((f) => f.endsWith(".test.mjs")).map((f) => path.join(dir, f));
const run = (args, env) => new Promise((ok) => spawn(process.execPath, args, { stdio: "inherit", env }).on("exit", ok));

const uploads = await mkdtemp(path.join(os.tmpdir(), "gic-test-"));
const [mongo, port] = await Promise.all([MongoMemoryServer.create(), freePort()]);
const env = {
  ...process.env, MONGODB_URI: mongo.getUri("gic_test"), JWT_SECRET: "test-only-secret-test-only-secret-1234", APP_URL: `http://127.0.0.1:${port}`, BASE: `http://127.0.0.1:${port}`,
  UPLOAD_DIR: uploads, UPLOAD_STORE: process.env.UPLOAD_STORE || "", CRON_SECRET: "", SMTP_HOST: "", ANTHROPIC_API_KEY: "", ANTHROPIC_AUTH_TOKEN: "", AI_MOCK: "1", NODE_ENV: "development", NEXT_DIST_DIR: process.env.NEXT_DIST_DIR || ".next-test", REMINDERS_EVERY_SECONDS: "2", NEXT_TELEMETRY_DISABLED: "1",
};

let server, code = 1, log = "";
try {
  await mongoose.connect(env.MONGODB_URI);
  const db = mongoose.connection.db, now = new Date();
  const passwordHash = await bcrypt.hash("Password1!", 4);
  await db.collection("users").insertOne({ name: "Test Admin", email: "admin@test.local", role: "admin", emailVerified: true, passwordHash, createdAt: now, updatedAt: now });
  await db.collection("courses").insertMany([
    { courseId: "T-1", category: "Engineering technical", field: "Civil Engineering", topic: "Roads", title: "Road design", level: "Intermediate", targetMarket: "All", sessions: 4, sessionMinutes: 60, feeUsd: 50, status: "Proposed" },
    { courseId: "T-2", category: "Soft skills", field: "All fields", topic: "English", title: "Technical report writing", level: "Intermediate", targetMarket: "All", sessions: 2, sessionMinutes: 60, feeUsd: 30, status: "Proposed" },
  ]);
  await mongoose.disconnect();

  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-H", "127.0.0.1", "-p", String(port)], { env });
  server.stdout.on("data", (d) => (log += d));
  server.stderr.on("data", (d) => (log += d));
  const until = Date.now() + 60000;
  while (!(await fetch(env.BASE + "/api/me").then(() => true, () => false))) {
    if (Date.now() > until) throw new Error("The test server did not start.\n" + log.slice(-3000));
    await new Promise((r) => setTimeout(r, 300));
  }
  // The files are independent and run side by side. The count check runs last, when nothing changes any more.
  // Name files to run only those: npm test -- tests/e2e/documents.test.mjs
  const only = process.argv.slice(2);
  const a = await run(["--test", ...(only.length ? only : [...files("tests"), ...files("tests/e2e")])], env);
  const b = only.length ? 0 : await run(["--test", "tests/last/consistency.test.mjs"], env);
  code = a || b;
  const errors = log.split("\n").filter((l) => /⨯|\[notify\] failed|\[audit\] failed|\[reminders\]|ValidationError/.test(l));
  if (errors.length) { console.log("Server errors:\n" + errors.join("\n")); code ||= 1; }
  if (code) console.log("\nServer log (end):\n" + log.slice(-5000));
} catch (e) {
  console.error(e);
} finally {
  server?.kill();
  await mongo.stop();
  await rm(uploads, { recursive: true, force: true });
}
process.exit(code);
