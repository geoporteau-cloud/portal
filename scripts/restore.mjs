/*
 * Restores a backup into the database named in MONGODB_URI.
 * Run: npm run restore -- backups/<timestamp>
 * Only fills empty collections, so existing data is never overwritten.
 */
import mongoose from "mongoose";
import { promises as fs } from "fs";
import path from "path";

const dir = process.argv[2];
if (!dir) throw new Error("Usage: npm run restore -- backups/<timestamp>");
if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is not set");

await mongoose.connect(process.env.MONGODB_URI);
const db = mongoose.connection.db;
const { EJSON } = mongoose.mongo.BSON;
for (const file of await fs.readdir(path.join(dir, "db"))) {
  const name = path.basename(file, ".json");
  const col = db.collection(name);
  if (await col.countDocuments()) {
    console.log(name, "skipped: not empty");
    continue;
  }
  const docs = EJSON.parse(await fs.readFile(path.join(dir, "db", file), "utf8"), { relaxed: false });
  if (docs.length) await col.insertMany(docs);
  console.log(name, "restored", docs.length);
}
await mongoose.disconnect();

try {
  await fs.cp(path.join(dir, "uploads"), process.env.UPLOAD_DIR || path.join("storage", "uploads"), { recursive: true, force: false });
} catch (e) {
  if (e.code !== "ENOENT") throw e;
}
console.log("Done. Indexes are recreated by the app on start.");
