import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/guard";
import { db } from "@/lib/db";
import { readJsonRecordFromRequest } from "@/lib/http/json";

export async function POST(request: Request) {
  const guard = await requireAuth();
  if (!guard.ok) return guard.response;

  const parsed = await readJsonRecordFromRequest(request);
  if (!parsed.ok) {
    return NextResponse.json({ success: false, message: "Invalid request." }, { status: 400 });
  }

  const processId = typeof parsed.body.processId === "number" ? parsed.body.processId : null;
  const stepId = typeof parsed.body.stepId === "number" ? parsed.body.stepId : null;
  const completed = typeof parsed.body.completed === "boolean" ? parsed.body.completed : false;
  const timeSpentSeconds =
    typeof parsed.body.timeSpentSeconds === "number"
      ? Math.max(0, parsed.body.timeSpentSeconds)
      : 0;

  if (!processId || !stepId) {
    return NextResponse.json(
      { success: false, message: "processId (number) and stepId (number) are required." },
      { status: 400 }
    );
  }

  // Verify assignment exists.
  const assignment = await db.userTrainingAssignment.findUnique({
    where: { userId_processId: { userId: guard.userId, processId } },
  });
  if (!assignment) {
    return NextResponse.json(
      { success: false, message: "No active assignment for this process." },
      { status: 403 }
    );
  }

  // Verify step belongs to process.
  const step = await db.learningStep.findFirst({
    where: { id: stepId, processId },
    select: { id: true },
  });
  if (!step) {
    return NextResponse.json(
      { success: false, message: "Step not found in this process." },
      { status: 404 }
    );
  }

  const now = new Date();

  const progress = await db.userProgress.upsert({
    where: { userId_processId_stepId: { userId: guard.userId, processId, stepId } },
    create: {
      userId: guard.userId,
      processId,
      stepId,
      completed,
      attempts: 1,
      timeSpentSeconds,
      lastViewedAt: now,
      completedAt: completed ? now : null,
    },
    update: {
      completed,
      attempts: { increment: 1 },
      timeSpentSeconds: { increment: timeSpentSeconds },
      lastViewedAt: now,
      ...(completed ? { completedAt: now } : {}),
    },
    select: {
      id: true,
      stepId: true,
      processId: true,
      completed: true,
      attempts: true,
      timeSpentSeconds: true,
      completedAt: true,
    },
  });

  // Transition assignment to IN_PROGRESS on first touch.
  const now2 = new Date();
  if (assignment.status === "NOT_STARTED") {
    await db.userTrainingAssignment.update({
      where: { userId_processId: { userId: guard.userId, processId } },
      data: { status: "IN_PROGRESS", startedAt: now2 },
    });
  }

  // Recalculate and persist progress percentage.
  const [totalSteps, completedSteps] = await Promise.all([
    db.learningStep.count({ where: { processId } }),
    db.userProgress.count({ where: { userId: guard.userId, processId, completed: true } }),
  ]);

  const percentage = totalSteps > 0 ? Math.round((completedSteps / totalSteps) * 100) : 0;

  const updatedAssignment = await db.userTrainingAssignment.update({
    where: { userId_processId: { userId: guard.userId, processId } },
    data: {
      progress: percentage,
      ...(percentage >= 100
        ? { status: "COMPLETED", completedAt: now2 }
        : {}),
    },
    select: { status: true, progress: true },
  });

  return NextResponse.json({ success: true, progress, assignment: updatedAssignment });
}
