import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import crypto from "crypto";

export const COOKIE = "gic_session";
const secret = () => {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 32) throw new Error("JWT_SECRET must be set and at least 32 characters.");
  return new TextEncoder().encode(s);
};

export async function signSession(user) {
  return new SignJWT({ role: user.role, name: user.name })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(user._id))
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secret());
}

export async function verifySession(token) {
  try {
    const { payload } = await jwtVerify(token, secret());
    return { id: payload.sub, role: payload.role, name: payload.name };
  } catch {
    return null;
  }
}

export async function setSessionCookie(user) {
  const token = await signSession(user);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSessionCookie() {
  (await cookies()).delete(COOKIE);
}

export async function getSession() {
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? verifySession(token) : null;
}

/* For route handlers: returns the session or a Response to send back. */
export async function requireRole(...roles) {
  const s = await getSession();
  if (!s) return { error: Response.json({ error: "Please log in." }, { status: 401 }) };
  if (roles.length && !roles.includes(s.role)) return { error: Response.json({ error: "Not allowed." }, { status: 403 }) };
  return { session: s };
}

/* One-time tokens for email verification and password reset: only the hash is stored. */
export function makeToken() {
  const token = crypto.randomBytes(32).toString("hex");
  return { token, hash: hashToken(token) };
}
export function hashToken(t) {
  return crypto.createHash("sha256").update(t).digest("hex");
}
