import { route, bad } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { Doc } from "@/lib/models";
import { saveFile, contentMatches, ALLOWED, MAX_BYTES } from "@/lib/storage";
import { TOO_BIG } from "@/lib/limits";
import { DOC_LABELS } from "@/lib/options";
import { notifyAdmins } from "@/lib/notify";

export const GET = route(async () => {
  const { session, error } = await requireRole("candidate");
  if (error) return error;
  const docs = await Doc.find({ user: session.id }).sort({ createdAt: -1 }).select("-storageKey -versions.storageKey").lean();
  return Response.json({ docs });
});

export const POST = route(async (req) => {
  const { session, error } = await requireRole("candidate");
  if (error) return error;
  const form = await req.formData();
  const file = form.get("file");
  const label = String(form.get("label") || "");
  if (!file || typeof file === "string") return bad("Choose a file to upload.");
  if (!DOC_LABELS.includes(label)) return bad("Choose what kind of document this is.");
  if (!ALLOWED[file.type]) return bad("Only PDF, DOCX, JPG or PNG files are accepted.");
  if (file.size > MAX_BYTES) return bad(TOO_BIG);
  if (!(await contentMatches(file))) return bad("This file does not look like a valid PDF, DOCX, JPG or PNG.");
  if ((await Doc.countDocuments({ user: session.id })) >= 30) return bad("You can keep up to 30 documents.");

  const storageKey = await saveFile(session.id, file);
  const doc = await Doc.create({ user: session.id, label, fileName: file.name.slice(0, 200), mimeType: file.type, size: file.size, storageKey, history: [{ by: session.name, role: "candidate", action: "Submitted" }] });
  await notifyAdmins({ type: "document", title: "New document to review", body: `${session.name}: ${label}`, link: "/admin/review" });
  const { storageKey: _, ...safe } = doc.toObject();
  return Response.json({ doc: safe });
});
