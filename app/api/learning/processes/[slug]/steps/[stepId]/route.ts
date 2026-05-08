import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/guard";
import { db } from "@/lib/db";

type RouteContext = { params: Promise<{ slug: string; stepId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const guard = await requireAuth();
  if (!guard.ok) return guard.response;

  const { slug, stepId: stepIdStr } = await context.params;
  const stepId = Number.parseInt(stepIdStr, 10);

  if (!Number.isFinite(stepId)) {
    return NextResponse.json({ success: false, message: "Invalid step id." }, { status: 400 });
  }

  const process = await db.learningProcess.findUnique({
    where: { slug, isPublished: true },
    select: { id: true },
  });

  if (!process) {
    return NextResponse.json({ success: false, message: "Process not found." }, { status: 404 });
  }

  const step = await db.learningStep.findFirst({
    where: { id: stepId, processId: process.id },
    select: {
      id: true,
      order: true,
      title: true,
      objective: true,
      explanation: true,
      action: true,
      validation: true,
      commonError: true,
      rule: true,
      example: true,
      expectedResult: true,
      estimatedMinutes: true,
      activities: {
        select: {
          id: true,
          type: true,
          question: true,
          options: true,
          difficulty: true,
          points: true,
          // correctAnswer and explanation are NOT returned here — only after attempt
        },
      },
    },
  });

  if (!step) {
    return NextResponse.json({ success: false, message: "Step not found." }, { status: 404 });
  }

  // Get user's progress on this step.
  const userProgress = await db.userProgress.findUnique({
    where: { userId_processId_stepId: { userId: guard.userId, processId: process.id, stepId } },
    select: { completed: true, attempts: true, timeSpentSeconds: true, completedAt: true },
  });

  return NextResponse.json({
    success: true,
    step: {
      ...step,
      userProgress: userProgress ?? null,
    },
  });
}
