import { NextResponse } from "next/server";
import { jwtVerify } from "jose";

const HOME = { candidate: "/candidate", consultant: "/consultant", admin: "/admin" };

async function sessionFrom(req) {
  const token = req.cookies.get("gic_session")?.value;
  if (!token || !process.env.JWT_SECRET) return null;
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(process.env.JWT_SECRET));
    return payload;
  } catch {
    return null;
  }
}

/* Each role area is only reachable by that role; logged-in users skip the login pages. */
export async function middleware(req) {
  const { pathname } = req.nextUrl;
  const s = await sessionFrom(req);
  const area = pathname.split("/")[1];

  if (["candidate", "consultant", "admin"].includes(area)) {
    if (!s) {
      const url = new URL("/login", req.url);
      url.searchParams.set("next", pathname);
      return NextResponse.redirect(url);
    }
    if (s.role !== area) return NextResponse.redirect(new URL(HOME[s.role] || "/", req.url));
  }
  if ((pathname === "/login" || pathname === "/register") && s && HOME[s.role]) {
    return NextResponse.redirect(new URL(HOME[s.role], req.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ["/candidate/:path*", "/consultant/:path*", "/admin/:path*", "/login", "/register"] };
