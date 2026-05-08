import { NextResponse } from "next/server";
import type { PlatformRole, TrainingRole } from "@prisma/client";
import { requirePlatformRole } from "@/lib/auth/guard";
import { hashPassword } from "@/lib/auth";
import { db } from "@/lib/db";
import { readJsonRecordFromRequest } from "@/lib/http/json";
import { toTrimmedString } from "@/lib/strings/coerce";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/constants";

const VALID_PLATFORM_ROLES = new Set<string>(["ADMIN", "SUPERVISOR", "EMPLOYEE"]);
const VALID_TRAINING_ROLES = new Set<string>([
  "SUPERVISOR_PEDIDOS",
  "AUXILIAR_INVENTARIO",
  "COORDINADOR_RUTAS",
  "COMPRADOR_PROVEEDORES",
  "ANALISTA_KPIS",
]);

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requirePlatformRole("ADMIN");
  if (!guard.ok) return guard.response;

  const { id: idParam } = await params;
  const requestId = Number.parseInt(idParam, 10);
  if (!Number.isFinite(requestId)) {
    return NextResponse.json({ success: false, message: "Invalid request ID." }, { status: 400 });
  }

  const parsed = await readJsonRecordFromRequest(request);
  if (!parsed.ok) {
    return NextResponse.json({ success: false, message: "Invalid request body." }, { status: 400 });
  }

  const password = toTrimmedString(parsed.body.password);
  const platformRoleRaw = toTrimmedString(parsed.body.platformRole)?.toUpperCase();
  const trainingRoleRaw = toTrimmedString(parsed.body.trainingRole)?.toUpperCase();
  const learningProcessId =
    typeof parsed.body.learningProcessId === "number" ? parsed.body.learningProcessId : null;

  if (!password || password.length < MIN_PASSWORD_LENGTH) {
    return NextResponse.json(
      { success: false, message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.` },
      { status: 400 }
    );
  }

  if (!platformRoleRaw || !VALID_PLATFORM_ROLES.has(platformRoleRaw)) {
    return NextResponse.json(
      { success: false, message: "A valid platformRole is required." },
      { status: 400 }
    );
  }

  const platformRole = platformRoleRaw as PlatformRole;
  const trainingRole: TrainingRole | null =
    trainingRoleRaw && VALID_TRAINING_ROLES.has(trainingRoleRaw)
      ? (trainingRoleRaw as TrainingRole)
      : null;

  const accessRequest = await db.accessRequest.findUnique({ where: { id: requestId } });
  if (!accessRequest) {
    return NextResponse.json({ success: false, message: "Access request not found." }, { status: 404 });
  }
  if (accessRequest.status !== "PENDING") {
    return NextResponse.json(
      { success: false, message: "This request has already been reviewed." },
      { status: 409 }
    );
  }

  const existingUser = await db.user.findUnique({
    where: { email: accessRequest.email },
    select: { id: true },
  });
  if (existingUser) {
    return NextResponse.json(
      { success: false, message: "An account with this email already exists." },
      { status: 409 }
    );
  }

  const passwordHash = await hashPassword(password);

  const user = await db.user.create({
    data: {
      name: accessRequest.name,
      email: accessRequest.email,
      passwordHash,
      platformRole,
      ...(trainingRole ? { trainingRole } : {}),
      isActive: true,
    },
    select: { id: true, name: true, email: true, platformRole: true, trainingRole: true },
  });

  if (learningProcessId) {
    const process = await db.learningProcess.findUnique({ where: { id: learningProcessId } });
    if (process) {
      await db.userTrainingAssignment.create({
        data: { userId: user.id, processId: process.id, assignedById: guard.userId },
      });
    }
  }

  await db.accessRequest.update({
    where: { id: requestId },
    data: {
      status: "APPROVED",
      platformRole,
      trainingRole,
      learningProcessId,
      reviewedById: guard.userId,
      reviewedAt: new Date(),
    },
  });

  return NextResponse.json({ success: true, user }, { status: 201 });
}
