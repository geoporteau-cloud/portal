import crypto from "crypto";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";

/*
 * File storage in MongoDB (GridFS), because Vercel has no permanent disk. Files are only
 * served through an authenticated route. To move to S3 / Cloudflare R2 later, replace
 * saveFile, readFile and deleteFile; nothing else in the app touches stored files.
 */
async function bucket() {
  await connectDB();
  return new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: "uploads" });
}

export const ALLOWED = {
  "application/pdf": "pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "image/jpeg": "jpg",
  "image/png": "png",
};
// Vercel rejects request bodies over 4.5 MB.
export const MAX_BYTES = 4 * 1024 * 1024;

const MAGIC = { pdf: "25504446", docx: "504b0304", jpg: "ffd8ff", png: "89504e47" };

/* The browser's declared type can be faked, so compare the first bytes too. */
export async function contentMatches(file) {
  const head = Buffer.from(await file.slice(0, 4).arrayBuffer()).toString("hex");
  return head.startsWith(MAGIC[ALLOWED[file.type]]);
}

export async function saveFile(userId, file) {
  const key = `${userId}/${crypto.randomUUID()}.${ALLOWED[file.type]}`;
  const data = Buffer.from(await file.arrayBuffer());
  const stream = (await bucket()).openUploadStream(key);
  await new Promise((resolve, reject) => stream.once("finish", resolve).once("error", reject).end(data));
  return key;
}

export async function readFile(key) {
  const chunks = [];
  for await (const chunk of (await bucket()).openDownloadStreamByName(key)) chunks.push(chunk);
  return Buffer.concat(chunks);
}

export async function deleteFile(key) {
  const b = await bucket();
  for (const f of await b.find({ filename: key }).toArray()) await b.delete(f._id);
}
