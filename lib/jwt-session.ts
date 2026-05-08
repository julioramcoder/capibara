import { SignJWT, jwtVerify } from "jose";
import type { PlatformRole, TrainingRole, WorkspaceRole } from "@prisma/client";
import { authConfig, getJwtSecret } from "@/lib/config";
import { cookies } from "next/headers";

const SESSION_WORKSPACE_ROLES: WorkspaceRole[] = ["OWNER", "ADMIN", "MEMBER"];
const SESSION_PLATFORM_ROLES: PlatformRole[] = ["ADMIN", "SUPERVISOR", "EMPLOYEE"];
const SESSION_TRAINING_ROLES: TrainingRole[] = [
  "SUPERVISOR_PEDIDOS",
  "AUXILIAR_INVENTARIO",
  "COORDINADOR_RUTAS",
  "COMPRADOR_PROVEEDORES",
  "ANALISTA_KPIS",
];

function parseWorkspaceRole(value: unknown): WorkspaceRole | undefined {
  if (typeof value !== "string") return undefined;
  return SESSION_WORKSPACE_ROLES.includes(value as WorkspaceRole)
    ? (value as WorkspaceRole)
    : undefined;
}

function parsePlatformRole(value: unknown): PlatformRole | undefined {
  if (typeof value !== "string") return undefined;
  return SESSION_PLATFORM_ROLES.includes(value as PlatformRole)
    ? (value as PlatformRole)
    : undefined;
}

function parseTrainingRole(value: unknown): TrainingRole | undefined {
  if (typeof value !== "string") return undefined;
  return SESSION_TRAINING_ROLES.includes(value as TrainingRole)
    ? (value as TrainingRole)
    : undefined;
}

export type SessionPayload = {
  sub: string;
  email: string;
  platformRole?: PlatformRole;
  trainingRole?: TrainingRole;
  activeWorkspaceId?: number;
  activeWorkspaceRole?: WorkspaceRole;
};

const encoder = new TextEncoder();

function getSigningKey() {
  return encoder.encode(getJwtSecret());
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({
    email: payload.email,
    platformRole: payload.platformRole,
    trainingRole: payload.trainingRole,
    activeWorkspaceId: payload.activeWorkspaceId,
    activeWorkspaceRole: payload.activeWorkspaceRole,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${authConfig.sessionMaxAgeSeconds}s`)
    .sign(getSigningKey());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSigningKey());
    const sub = typeof payload.sub === "string" ? payload.sub : null;
    const email = typeof payload.email === "string" ? payload.email : null;

    if (!sub || !email) return null;

    return {
      sub,
      email,
      platformRole: parsePlatformRole(payload.platformRole),
      trainingRole: parseTrainingRole(payload.trainingRole),
      activeWorkspaceId:
        typeof payload.activeWorkspaceId === "number" ? payload.activeWorkspaceId : undefined,
      activeWorkspaceRole: parseWorkspaceRole(payload.activeWorkspaceRole),
    };
  } catch {
    return null;
  }
}

export async function setActiveWorkspaceInSession(workspaceId: number, role: WorkspaceRole) {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(authConfig.sessionCookieName);

  if (!sessionCookie) return null;

  const session = await verifySessionToken(sessionCookie.value);
  if (!session) return null;

  session.activeWorkspaceId = workspaceId;
  session.activeWorkspaceRole = role;

  const newSessionToken = await signSessionToken(session);

  cookieStore.set(authConfig.sessionCookieName, newSessionToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: authConfig.sessionMaxAgeSeconds,
  });

  return session;
}
