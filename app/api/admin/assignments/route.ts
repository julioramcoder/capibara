import { NextResponse } from "next/server";
import { requirePlatformRole } from "@/lib/auth/guard";
import { db } from "@/lib/db";
import { readJsonRecordFromRequest } from "@/lib/http/json";

export async function GET() {
  const guard = await requirePlatformRole("ADMIN");
  if (!guard.ok) return guard.response;

  const users = await db.user.findMany({
    where: { platformRole: "EMPLOYEE", isActive: true },
    orderBy: { name: "asc" },
    select: {
      id: true, name: true, email: true, trainingRole: true,
      trainingAssignments: {
        take: 1, orderBy: { assignedAt: "desc" },
        select: {
          id: true, status: true, progress: true, assignedAt: true,
          process: { select: { id: true, slug: true, title: true } },
        },
      },
    },
  });

  const processes = await db.learningProcess.findMany({
    where: { isPublished: true },
    select: { id: true, slug: true, title: true, trainingRole: true },
    orderBy: { title: "asc" },
  });

  return NextResponse.json({ success: true, users, processes });
}

export async function POST(request: Request) {
  const guard = await requirePlatformRole("ADMIN");
  if (!guard.ok) return guard.response;

  const parsed = await readJsonRecordFromRequest(request);
  if (!parsed.ok) {
    return NextResponse.json({ success: false, message: "Invalid request." }, { status: 400 });
  }

  const userId = typeof parsed.body.userId === "number" ? parsed.body.userId : null;
  const processId = typeof parsed.body.processId === "number" ? parsed.body.processId : null;

  if (!userId || !processId) {
    return NextResponse.json(
      { success: false, message: "userId and processId are required." },
      { status: 400 }
    );
  }

  const user = await db.user.findUnique({ where: { id: userId }, select: { id: true, platformRole: true } });
  if (!user || user.platformRole !== "EMPLOYEE") {
    return NextResponse.json({ success: false, message: "User not found or not an employee." }, { status: 404 });
  }

  const process = await db.learningProcess.findUnique({ where: { id: processId }, select: { id: true } });
  if (!process) {
    return NextResponse.json({ success: false, message: "Process not found." }, { status: 404 });
  }

  const existing = await db.userTrainingAssignment.findUnique({
    where: { userId_processId: { userId, processId } },
  });

  if (existing) {
    return NextResponse.json(
      { success: false, message: "Assignment already exists for this user and process." },
      { status: 409 }
    );
  }

  const assignment = await db.userTrainingAssignment.create({
    data: { userId, processId, assignedById: guard.userId },
    select: { id: true, userId: true, processId: true, status: true, assignedAt: true },
  });

  return NextResponse.json({ success: true, assignment }, { status: 201 });
}

export async function DELETE(request: Request) {
  const guard = await requirePlatformRole("ADMIN");
  if (!guard.ok) return guard.response;

  const parsed = await readJsonRecordFromRequest(request);
  if (!parsed.ok) return NextResponse.json({ success: false, message: "Invalid request." }, { status: 400 });

  const userId = typeof parsed.body.userId === "number" ? parsed.body.userId : null;
  const processId = typeof parsed.body.processId === "number" ? parsed.body.processId : null;

  if (!userId || !processId) {
    return NextResponse.json({ success: false, message: "userId and processId required." }, { status: 400 });
  }

  await db.userTrainingAssignment.deleteMany({ where: { userId, processId } });

  return NextResponse.json({ success: true });
}
