/*
 * Backs up every collection and the uploaded documents to backups/<timestamp>/.
 * Run: npm run backup   (BACKUP_DIR changes the destination)
 * The output holds personal data: keep it private and copy it off the server.
 */
import mongoose from "mongoose";
import { promises as fs } from "fs";
import path from "path";

if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is not set");
process.umask(0o077);
const out = path.resolve(process.env.BACKUP_DIR || "backups", new Date().toISOString().replace(/[:.]/g, "-"));
await fs.mkdir(path.join(out, "db"), { recursive: true });

await mongoose.connect(process.env.MONGODB_URI);
const db = mongoose.connection.db;
const { EJSON } = mongoose.mongo.BSON;
for (const { name } of await db.listCollections({ type: "collection" }).toArray()) {
  const docs = await db.collection(name).find().toArray();
  await fs.writeFile(path.join(out, "db", `${name}.json`), EJSON.stringify(docs, { relaxed: false }));
  console.log(name, docs.length);
}
await mongoose.disconnect();

const uploads = process.env.UPLOAD_DIR || path.join("storage", "uploads");
try {
  await fs.cp(uploads, path.join(out, "uploads"), { recursive: true });
} catch (e) {
  if (e.code !== "ENOENT") throw e;
}
console.log("Backup saved to", out);
