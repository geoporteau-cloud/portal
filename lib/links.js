import { z } from "zod";

/* Links typed by people are shown as clickable, so only web addresses are allowed (never javascript: and the like). */
export const isWeb = (v) => { try { return ["https:", "http:"].includes(new URL(v).protocol); } catch { return false; } };
export const webLink = (what) => z.union([z.literal(""), z.string().trim().max(500).refine(isWeb, `Enter the full ${what}, starting with https://`)]);
export const maybeDate = z.union([z.literal(""), z.null(), z.string().date()]).optional().transform((v) => (v ? new Date(v) : null));
