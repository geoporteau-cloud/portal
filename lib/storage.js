import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";
import mongoose from "mongoose";
import { connectDB } from "./db";
import { MAX_UPLOAD_MB } from "./limits";

/*
 * File storage. Files are only served through an authenticated route.
 *   Vercel (or UPLOAD_STORE=mongo): in MongoDB (GridFS), because Vercel has no permanent disk.
 *   Any other server: on the disk, outside the public folder.
 * To move to S3 / Cloudflare R2 later, replace saveFile, readFile and deleteFile; nothing else touches stored files.
 */
const inMongo = !!process.env.VERCEL || process.env.UPLOAD_STORE === "mongo";
async function bucket() {
  await connectDB();
  return new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: "uploads" });
}
const ROOT = process.env.UPLOAD_DIR || path.join(process.cwd(), "storage", "uploads");

export const ALLOWED = {
  "application/pdf": "pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "image/jpeg": "jpg",
  "image/png": "png",
};
export const MAX_BYTES = MAX_UPLOAD_MB * 1024 * 1024;

const MAGIC = { pdf: "25504446", docx: "504b0304", jpg: "ffd8ff", png: "89504e47" };

/* The browser's declared type can be faked, so compare the first bytes too. */
export async function contentMatches(file) {
  const head = Buffer.from(await file.slice(0, 4).arrayBuffer()).toString("hex");
  return head.startsWith(MAGIC[ALLOWED[file.type]]);
}

export async function saveFile(userId, file) {
  const key = `${userId}/${crypto.randomUUID()}.${ALLOWED[file.type]}`;
  if (inMongo) {
    const data = Buffer.from(await file.arrayBuffer());
    const stream = (await bucket()).openUploadStream(key);
    await new Promise((ok, fail) => stream.once("finish", ok).once("error", fail).end(data));
    return key;
  }
  const full = path.join(ROOT, key);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, Buffer.from(await file.arrayBuffer()));
  return key;
}

export async function readFile(key) {
  if (inMongo) {
    const chunks = [];
    for await (const chunk of (await bucket()).openDownloadStreamByName(key)) chunks.push(chunk);
    return Buffer.concat(chunks);
  }
  const full = path.join(ROOT, key);
  if (!full.startsWith(ROOT)) throw new Error("Bad path");
  return fs.readFile(full);
}

export async function deleteFile(key) {
  if (inMongo) {
    const b = await bucket();
    for (const f of await b.find({ filename: key }).toArray()) await b.delete(f._id);
    return;
  }
  try { await fs.unlink(path.join(ROOT, key)); } catch {}
}
