import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/guard";
import { db } from "@/lib/db";

export async function GET() {
  const guard = await requireAuth();
  if (!guard.ok) return guard.response;

  const { userId } = guard;

  // Load user profile.
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, platformRole: true, trainingRole: true },
  });
  if (!user) {
    return NextResponse.json({ success: false, message: "User not found." }, { status: 404 });
  }

  // Load the primary assignment (first one).
  const assignment = await db.userTrainingAssignment.findFirst({
    where: { userId },
    orderBy: { assignedAt: "asc" },
    select: {
      status: true,
      progress: true,
      startedAt: true,
      completedAt: true,
      process: {
        select: {
          id: true,
          slug: true,
          title: true,
          estimatedMinutes: true,
          _count: { select: { steps: true } },
        },
      },
    },
  });

  if (!assignment) {
    return NextResponse.json({
      user,
      assignedProcess: null,
      progress: null,
      weaknesses: [],
      recentActivities: [],
    });
  }

  const processId = assignment.process.id;
  const totalSteps = assignment.process._count.steps;

  // Completed steps count.
  const completedStepsCount = await db.userProgress.count({
    where: { userId, processId, completed: true },
  });

  // Find current step: first incomplete step by order.
  const completedStepIds = (
    await db.userProgress.findMany({
      where: { userId, processId, completed: true },
      select: { stepId: true },
    })
  ).map((p) => p.stepId);

  const currentStep = await db.learningStep.findFirst({
    where: {
      processId,
      id: { notIn: completedStepIds.length > 0 ? completedStepIds : [-1] },
    },
    orderBy: { order: "asc" },
    select: { id: true, title: true, order: true, estimatedMinutes: true },
  });

  // Average score from activity attempts on this process.
  const attempts = await db.userActivityAttempt.findMany({
    where: {
      userId,
      activity: { processId },
    },
    select: { isCorrect: true, score: true },
  });

  const totalAttempts = attempts.length;
  const correctAttempts = attempts.filter((a) => a.isCorrect).length;
  const averageScore =
    totalAttempts > 0 ? Math.round((correctAttempts / totalAttempts) * 100) : null;

  // Total time spent across all steps.
  const timeResult = await db.userProgress.aggregate({
    where: { userId, processId },
    _sum: { timeSpentSeconds: true },
  });
  const totalTimeSpentSeconds = timeResult._sum.timeSpentSeconds ?? 0;

  // Estimated remaining minutes (rough estimate based on remaining steps).
  const pendingSteps = totalSteps - completedStepsCount;
  const avgMinutesPerStep =
    totalSteps > 0 ? assignment.process.estimatedMinutes / totalSteps : 5;
  const estimatedRemainingMinutes = Math.round(pendingSteps * avgMinutesPerStep);

  // Weaknesses.
  const weaknesses = await db.userWeakness.findMany({
    where: { userId, processId },
    orderBy: { detectedAt: "desc" },
    select: { id: true, tag: true, description: true, severity: true, detectedAt: true },
  });

  // Recent activity attempts (last 10).
  const recentActivities = await db.userActivityAttempt.findMany({
    where: { userId, activity: { processId } },
    orderBy: { createdAt: "desc" },
    take: 10,
    select: {
      id: true,
      isCorrect: true,
      score: true,
      createdAt: true,
      activity: { select: { id: true, type: true, question: true } },
    },
  });

  return NextResponse.json({
    user,
    assignedProcess: {
      id: assignment.process.id,
      slug: assignment.process.slug,
      title: assignment.process.title,
      estimatedMinutes: assignment.process.estimatedMinutes,
      totalSteps,
    },
    progress: {
      percentage: assignment.progress,
      status: assignment.status,
      completedSteps: completedStepsCount,
      pendingSteps,
      currentStep,
      averageScore,
      totalTimeSpentSeconds,
      estimatedRemainingMinutes,
    },
    weaknesses,
    recentActivities: recentActivities.map((a) => ({
      id: a.id,
      activityId: a.activity.id,
      type: a.activity.type,
      question: a.activity.question,
      isCorrect: a.isCorrect,
      score: a.score,
      createdAt: a.createdAt,
    })),
  });
}
