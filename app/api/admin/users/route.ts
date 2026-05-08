import { NextResponse } from "next/server";
import type { PlatformRole, TrainingRole } from "@prisma/client";
import { requirePlatformRole } from "@/lib/auth/guard";
import { hashPassword } from "@/lib/auth";
import { db } from "@/lib/db";
import { readJsonRecordFromRequest } from "@/lib/http/json";
import { isValidEmail } from "@/lib/auth/validators";
import { toEmailAddress, toTrimmedString } from "@/lib/strings/coerce";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/constants";

const VALID_PLATFORM_ROLES = new Set<string>(["ADMIN", "SUPERVISOR", "EMPLOYEE"]);
const VALID_TRAINING_ROLES = new Set<string>([
  "SUPERVISOR_PEDIDOS",
  "AUXILIAR_INVENTARIO",
  "COORDINADOR_RUTAS",
  "COMPRADOR_PROVEEDORES",
  "ANALISTA_KPIS",
]);

export async function GET() {
  const guard = await requirePlatformRole("ADMIN");
  if (!guard.ok) return guard.response;

  const users = await db.user.findMany({
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      name: true,
      email: true,
      platformRole: true,
      trainingRole: true,
      isActive: true,
      createdAt: true,
      trainingAssignments: {
        select: {
          status: true,
          progress: true,
          process: { select: { id: true, slug: true, title: true } },
        },
      },
    },
  });

  return NextResponse.json({ success: true, users });
}

export async function POST(request: Request) {
  const guard = await requirePlatformRole("ADMIN");
  if (!guard.ok) return guard.response;

  const parsed = await readJsonRecordFromRequest(request);
  if (!parsed.ok) {
    return NextResponse.json({ success: false, message: "Invalid request." }, { status: 400 });
  }

  const name = toTrimmedString(parsed.body.name);
  const email = toEmailAddress(parsed.body.email);
  const password = toTrimmedString(parsed.body.password);
  const platformRoleRaw = toTrimmedString(parsed.body.platformRole)?.toUpperCase();
  const trainingRoleRaw = toTrimmedString(parsed.body.trainingRole)?.toUpperCase();
  const assignedProcessId =
    typeof parsed.body.assignedProcessId === "number" ? parsed.body.assignedProcessId : null;

  if (!name || !email || !password) {
    return NextResponse.json(
      { success: false, message: "name, email, and password are required." },
      { status: 400 }
    );
  }

  if (!isValidEmail(email)) {
    return NextResponse.json({ success: false, message: "Invalid email address." }, { status: 400 });
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    return NextResponse.json(
      { success: false, message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.` },
      { status: 400 }
    );
  }

  const platformRole: PlatformRole =
    platformRoleRaw && VALID_PLATFORM_ROLES.has(platformRoleRaw)
      ? (platformRoleRaw as PlatformRole)
      : "EMPLOYEE";

  const trainingRole: TrainingRole | null =
    trainingRoleRaw && VALID_TRAINING_ROLES.has(trainingRoleRaw)
      ? (trainingRoleRaw as TrainingRole)
      : null;

  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.json(
      { success: false, message: "An account with this email already exists." },
      { status: 409 }
    );
  }

  const passwordHash = await hashPassword(password);

  const user = await db.user.create({
    data: {
      name,
      email,
      passwordHash,
      platformRole,
      ...(trainingRole ? { trainingRole } : {}),
      isActive: true,
    },
    select: { id: true, name: true, email: true, platformRole: true, trainingRole: true },
  });

  if (assignedProcessId) {
    const process = await db.learningProcess.findUnique({ where: { id: assignedProcessId } });
    if (process) {
      await db.userTrainingAssignment.create({
        data: {
          userId: user.id,
          processId: process.id,
          assignedById: guard.userId,
        },
      });
    }
  }

  return NextResponse.json({ success: true, user }, { status: 201 });
}
