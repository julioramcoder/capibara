import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { authConfig } from "@/lib/config";
import { verifySessionToken } from "@/lib/jwt-session";

const LOGIN_PATH = "/auth/login";

function buildClearSessionResponse(redirectTo: URL): NextResponse {
  const res = NextResponse.redirect(redirectTo);
  res.cookies.set(authConfig.sessionCookieName, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isProtected =
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/supervisor") ||
    pathname.startsWith("/learning");

  if (!isProtected) return NextResponse.next();

  const token = request.cookies.get(authConfig.sessionCookieName)?.value;
  const loginUrl = new URL(LOGIN_PATH, request.url);

  if (!token) return NextResponse.redirect(loginUrl);

  const session = await verifySessionToken(token);
  if (!session) return buildClearSessionResponse(loginUrl);

  const platformRole = session.platformRole;

  // /admin → ADMIN only
  if (pathname.startsWith("/admin") && platformRole !== "ADMIN") {
    return NextResponse.redirect(new URL("/auth/login", request.url));
  }

  // /supervisor → SUPERVISOR or ADMIN
  if (
    pathname.startsWith("/supervisor") &&
    platformRole !== "SUPERVISOR" &&
    platformRole !== "ADMIN"
  ) {
    return NextResponse.redirect(new URL("/auth/login", request.url));
  }

  // /dashboard role gates (workspace-based access)
  const workspaceRole = session.activeWorkspaceRole;
  if (pathname.startsWith("/dashboard/owner") && workspaceRole !== "OWNER") {
    return NextResponse.redirect(new URL("/dashboard/unauthorized", request.url));
  }
  if (
    pathname.startsWith("/dashboard/member") &&
    workspaceRole !== "MEMBER" &&
    workspaceRole !== "OWNER" &&
    workspaceRole !== "ADMIN"
  ) {
    return NextResponse.redirect(new URL("/dashboard/unauthorized", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/admin/:path*", "/supervisor/:path*", "/learning/:path*"],
};
