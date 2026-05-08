import { NextResponse } from "next/server";
import { comparePassword, setSessionCookie, signSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { GENERIC_AUTH_ERROR } from "@/lib/auth/constants";
import { toEmailAddress, toTrimmedString } from "@/lib/strings/coerce";

// Public registration is disabled. Users are created by ADMIN via /api/admin/users.
export async function handleRegisterBody(_body: Record<string, unknown>) {
  return NextResponse.json(
    { success: false, message: "Public registration is not available." },
    { status: 403 }
  );
}

export async function handleLoginBody(body: Record<string, unknown>) {
  const email = toEmailAddress(body.email);
  const password = toTrimmedString(body.password);

  if (!email || !password) {
    return NextResponse.json(
      { success: false, message: GENERIC_AUTH_ERROR },
      { status: 400 }
    );
  }

  const user = await db.user.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
      passwordHash: true,
      platformRole: true,
      trainingRole: true,
      isActive: true,
    },
  });

  const passwordHash = user?.passwordHash ?? null;
  const passwordOk = passwordHash ? await comparePassword(password, passwordHash) : false;

  if (!user || !passwordOk || !user.isActive) {
    return NextResponse.json(
      { success: false, message: GENERIC_AUTH_ERROR },
      { status: 401 }
    );
  }

  const token = await signSession({
    sub: String(user.id),
    email: user.email,
    platformRole: user.platformRole,
    trainingRole: user.trainingRole ?? undefined,
  });

  await setSessionCookie(token);

  const redirectTo =
    user.platformRole === "ADMIN"
      ? "/admin"
      : user.platformRole === "SUPERVISOR"
        ? "/supervisor"
        : "/learning";

  return NextResponse.json({
    success: true,
    platformRole: user.platformRole,
    redirectTo,
  });
}

