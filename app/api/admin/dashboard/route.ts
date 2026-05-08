import { NextResponse } from "next/server";
import { requirePlatformRole } from "@/lib/auth/guard";
import { db } from "@/lib/db";

export async function GET() {
  const guard = await requirePlatformRole("ADMIN");
  if (!guard.ok) return guard.response;

  // Global user counts.
  const [totalUsers, activeUsers] = await Promise.all([
    db.user.count({ where: { platformRole: { not: "ADMIN" } } }),
    db.user.count({ where: { platformRole: { not: "ADMIN" }, isActive: true } }),
  ]);

  // Users grouped by training role.
  const usersByRole = await db.user.groupBy({
    by: ["trainingRole"],
    where: { platformRole: "EMPLOYEE", isActive: true },
    _count: { id: true },
  });

  // Per-process analytics.
  const processes = await db.learningProcess.findMany({
    where: { isPublished: true },
    select: {
      id: true,
      slug: true,
      title: true,
      trainingRole: true,
      _count: { select: { steps: true } },
      assignments: {
        select: {
          userId: true,
          status: true,
          progress: true,
        },
      },
    },
  });

  const processMetrics = await Promise.all(
    processes.map(async (p) => {
      const assignedUserIds = p.assignments.map((a) => a.userId);
      const assignedCount = assignedUserIds.length;

      const avgProgress =
        assignedCount > 0
          ? Math.round(
              p.assignments.reduce((sum, a) => sum + a.progress, 0) / assignedCount
            )
          : 0;

      const completedCount = p.assignments.filter((a) => a.status === "COMPLETED").length;

      // Users at risk: have HIGH or CRITICAL weakness.
      const atRiskCount = await db.userWeakness.groupBy({
        by: ["userId"],
        where: {
          processId: p.id,
          severity: { in: ["HIGH", "CRITICAL"] },
        },
        _count: { userId: true },
      });

      // Most common weakness tags.
      const commonWeaknesses = await db.userWeakness.groupBy({
        by: ["tag"],
        where: { processId: p.id },
        _count: { tag: true },
        orderBy: { _count: { tag: "desc" } },
        take: 3,
      });

      // Average score for this process.
      const attempts = await db.userActivityAttempt.findMany({
        where: { activity: { processId: p.id } },
        select: { isCorrect: true },
      });
      const avgScore =
        attempts.length > 0
          ? Math.round((attempts.filter((a) => a.isCorrect).length / attempts.length) * 100)
          : null;

      // Average time spent per user.
      const timeAgg = await db.userProgress.aggregate({
        where: { processId: p.id },
        _avg: { timeSpentSeconds: true },
      });

      return {
        id: p.id,
        slug: p.slug,
        title: p.title,
        trainingRole: p.trainingRole,
        totalSteps: p._count.steps,
        assignedUsers: assignedCount,
        completedUsers: completedCount,
        averageProgress: avgProgress,
        averageScore: avgScore,
        atRiskUsers: atRiskCount.length,
        commonWeaknesses: commonWeaknesses.map((w) => w.tag),
        avgTimeSpentSeconds: Math.round(timeAgg._avg.timeSpentSeconds ?? 0),
      };
    })
  );

  // Global metrics across all processes.
  const allAssignments = await db.userTrainingAssignment.findMany({
    where: { user: { platformRole: "EMPLOYEE" } },
    select: { progress: true },
  });
  const globalAvgProgress =
    allAssignments.length > 0
      ? Math.round(
          allAssignments.reduce((sum, a) => sum + a.progress, 0) / allAssignments.length
        )
      : 0;

  const allAttempts = await db.userActivityAttempt.findMany({
    select: { isCorrect: true },
  });
  const globalAvgScore =
    allAttempts.length > 0
      ? Math.round(
          (allAttempts.filter((a) => a.isCorrect).length / allAttempts.length) * 100
        )
      : null;

  const totalAtRisk = await db.userWeakness.groupBy({
    by: ["userId"],
    where: { severity: { in: ["HIGH", "CRITICAL"] } },
    _count: { userId: true },
  });

  return NextResponse.json({
    users: {
      total: totalUsers,
      active: activeUsers,
      byTrainingRole: usersByRole.map((r) => ({
        trainingRole: r.trainingRole,
        count: r._count.id,
      })),
    },
    processes: processMetrics,
    globalMetrics: {
      averageProgress: globalAvgProgress,
      averageScore: globalAvgScore,
      usersAtRisk: totalAtRisk.length,
    },
  });
}
