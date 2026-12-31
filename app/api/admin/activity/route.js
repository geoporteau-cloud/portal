import { route } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { AuditLog } from "@/lib/models";
import { auditFilter } from "@/lib/admin";

const SIZE = 50;

/* The activity log. Filters: admin, module (the part of the action before the dot), action, from, to, page. */
export const GET = route(async (req) => {
  const { error } = await requireRole("admin");
  if (error) return error;
  const sp = new URL(req.url).searchParams;
  const page = Math.max(1, Number(sp.get("page")) || 1);
  const f = auditFilter(sp);
  const [total, list, admins, actions] = await Promise.all([
    AuditLog.countDocuments(f),
    AuditLog.find(f).sort({ createdAt: -1 }).skip((page - 1) * SIZE).limit(SIZE).lean(),
    AuditLog.distinct("adminName"),
    AuditLog.distinct("action"),
  ]);
  return Response.json({
    total, page, pages: Math.max(1, Math.ceil(total / SIZE)), admins: admins.sort(), actions: actions.sort(), modules: [...new Set(actions.map((a) => a.split(".")[0]))].sort(),
    log: list.map((a) => ({ id: String(a._id), at: a.createdAt, admin: a.adminName, action: a.action, target: a.target, detail: a.detail })),
  });
});
