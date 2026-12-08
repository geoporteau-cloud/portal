import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";

/*
 * File storage. Phase 1 stores files on the server disk, outside the public folder,
 * so they are only served through an authenticated route. To move to S3 / Cloudflare R2
 * later, replace these three functions; nothing else in the app touches the disk.
 */
const ROOT = process.env.UPLOAD_DIR || path.join(process.cwd(), "storage", "uploads");

export const ALLOWED = {
  "application/pdf": "pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "image/jpeg": "jpg",
  "image/png": "png",
};
export const MAX_BYTES = 20 * 1024 * 1024;

const MAGIC = { pdf: "25504446", docx: "504b0304", jpg: "ffd8ff", png: "89504e47" };

/* The browser's declared type can be faked, so compare the first bytes too. */
export async function contentMatches(file) {
  const head = Buffer.from(await file.slice(0, 4).arrayBuffer()).toString("hex");
  return head.startsWith(MAGIC[ALLOWED[file.type]]);
}

export async function saveFile(userId, file) {
  const ext = ALLOWED[file.type];
  const key = path.join(String(userId), `${crypto.randomUUID()}.${ext}`);
  const full = path.join(ROOT, key);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, Buffer.from(await file.arrayBuffer()));
  return key;
}

export async function readFile(key) {
  const full = path.join(ROOT, key);
  if (!full.startsWith(ROOT)) throw new Error("Bad path");
  return fs.readFile(full);
}

export async function deleteFile(key) {
  try { await fs.unlink(path.join(ROOT, key)); } catch {}
}
