import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import type { SessionPayload } from "@/lib/jwt-session";
import type { PlatformRole } from "@prisma/client";

type GuardOk = { ok: true; session: SessionPayload; userId: number };
type GuardFail = { ok: false; response: NextResponse };
export type GuardResult = GuardOk | GuardFail;

export async function requireAuth(): Promise<GuardResult> {
  const session = await getCurrentSession();
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json({ success: false, message: "Unauthorized." }, { status: 401 }),
    };
  }
  const userId = Number.parseInt(session.sub, 10);
  if (!Number.isFinite(userId)) {
    return {
      ok: false,
      response: NextResponse.json({ success: false, message: "Invalid session." }, { status: 401 }),
    };
  }
  return { ok: true, session, userId };
}

export async function requirePlatformRole(role: PlatformRole): Promise<GuardResult> {
  const result = await requireAuth();
  if (!result.ok) return result;

  if (result.session.platformRole !== role) {
    return {
      ok: false,
      response: NextResponse.json({ success: false, message: "Forbidden." }, { status: 403 }),
    };
  }
  return result;
}

export async function requirePlatformRoles(roles: PlatformRole[]): Promise<GuardResult> {
  const result = await requireAuth();
  if (!result.ok) return result;

  if (!result.session.platformRole || !roles.includes(result.session.platformRole)) {
    return {
      ok: false,
      response: NextResponse.json({ success: false, message: "Forbidden." }, { status: 403 }),
    };
  }
  return result;
}
