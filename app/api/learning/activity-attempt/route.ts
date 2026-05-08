import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/guard";
import { db } from "@/lib/db";
import { readJsonRecordFromRequest } from "@/lib/http/json";
import { detectWeaknessAfterAttempt } from "@/lib/learning/weakness";

export async function POST(request: Request) {
  const guard = await requireAuth();
  if (!guard.ok) return guard.response;

  const parsed = await readJsonRecordFromRequest(request);
  if (!parsed.ok) {
    return NextResponse.json({ success: false, message: "Invalid request." }, { status: 400 });
  }

  const activityId = typeof parsed.body.activityId === "number" ? parsed.body.activityId : null;
  const answer =
    typeof parsed.body.answer === "string" ? parsed.body.answer.trim() : null;
  const timeSpentSeconds =
    typeof parsed.body.timeSpentSeconds === "number"
      ? Math.max(0, parsed.body.timeSpentSeconds)
      : 0;

  if (!activityId) {
    return NextResponse.json(
      { success: false, message: "activityId (number) is required." },
      { status: 400 }
    );
  }

  // Load the activity to validate the answer server-side.
  const activity = await db.learningActivity.findUnique({
    where: { id: activityId },
    select: {
      id: true,
      processId: true,
      stepId: true,
      correctAnswer: true,
      points: true,
      explanation: true,
    },
  });

  if (!activity) {
    return NextResponse.json(
      { success: false, message: "Activity not found." },
      { status: 404 }
    );
  }

  // Verify user has assignment for this process.
  const assignment = await db.userTrainingAssignment.findUnique({
    where: { userId_processId: { userId: guard.userId, processId: activity.processId } },
  });
  if (!assignment) {
    return NextResponse.json(
      { success: false, message: "No active assignment for this process." },
      { status: 403 }
    );
  }

  // Server-side answer evaluation (case-insensitive, trimmed).
  const isCorrect =
    answer !== null &&
    answer.toLowerCase().trim() === activity.correctAnswer.toLowerCase().trim();

  const score = isCorrect ? activity.points : 0;

  const attempt = await db.userActivityAttempt.create({
    data: {
      userId: guard.userId,
      activityId,
      answer,
      isCorrect,
      score,
      timeSpentSeconds,
    },
    select: {
      id: true,
      activityId: true,
      answer: true,
      isCorrect: true,
      score: true,
      createdAt: true,
    },
  });

  // Run weakness detection asynchronously — never blocks the response.
  detectWeaknessAfterAttempt({
    userId: guard.userId,
    processId: activity.processId,
    stepId: activity.stepId,
    activityId,
    db: db as any,
  }).catch(() => {});

  return NextResponse.json({
    success: true,
    attempt,
    feedback: {
      isCorrect,
      correctAnswer: activity.correctAnswer,
      explanation: activity.explanation,
    },
  }, { status: 201 });
}
