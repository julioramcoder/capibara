import { NextResponse } from "next/server";
import { requirePlatformRoles } from "@/lib/auth/guard";
import { db } from "@/lib/db";

// Risk classification based on progress and weaknesses.
function classifyStatus(
  assignmentStatus: string,
  progress: number,
  hasHighRiskWeakness: boolean
): string {
  if (assignmentStatus === "COMPLETED") return "COMPLETED";
  if (assignmentStatus === "NOT_STARTED") return "NOT_STARTED";
  if (hasHighRiskWeakness || progress < 30) return "AT_RISK";
  return "ON_TRACK";
}

export async function GET() {
  // Both SUPERVISOR and ADMIN can access this view.
  const guard = await requirePlatformRoles(["SUPERVISOR", "ADMIN"]);
  if (!guard.ok) return guard.response;

  // Load all active employees with their assignments.
  // NOTE: In a future iteration, a SupervisorAssignment model should link
  // specific supervisors to specific employees. For MVP, supervisors see all employees.
  const employees = await db.user.findMany({
    where: { platformRole: "EMPLOYEE", isActive: true },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      email: true,
      trainingRole: true,
      trainingAssignments: {
        take: 1,
        orderBy: { assignedAt: "asc" },
        select: {
          status: true,
          progress: true,
          startedAt: true,
          completedAt: true,
          process: { select: { id: true, slug: true, title: true } },
        },
      },
    },
  });

  const employeeData = await Promise.all(
    employees.map(async (emp) => {
      const assignment = emp.trainingAssignments[0] ?? null;

      if (!assignment) {
        return {
          id: emp.id,
          name: emp.name,
          email: emp.email,
          trainingRole: emp.trainingRole,
          process: null,
          progress: 0,
          averageScore: null,
          status: "NOT_ASSIGNED",
          weaknesses: [],
          lastActivityAt: null,
        };
      }

      const processId = assignment.process.id;

      // Average score (% correct).
      const attempts = await db.userActivityAttempt.findMany({
        where: { userId: emp.id, activity: { processId } },
        select: { isCorrect: true, createdAt: true },
        orderBy: { createdAt: "desc" },
      });

      const averageScore =
        attempts.length > 0
          ? Math.round(
              (attempts.filter((a) => a.isCorrect).length / attempts.length) * 100
            )
          : null;

      const lastActivityAt = attempts[0]?.createdAt ?? null;

      // Weaknesses.
      const weaknesses = await db.userWeakness.findMany({
        where: { userId: emp.id, processId },
        orderBy: { severity: "desc" },
        take: 5,
        select: { tag: true, severity: true, description: true, detectedAt: true },
      });

      const hasHighRisk = weaknesses.some(
        (w) => w.severity === "HIGH" || w.severity === "CRITICAL"
      );

      const status = classifyStatus(assignment.status, assignment.progress, hasHighRisk);

      return {
        id: emp.id,
        name: emp.name,
        email: emp.email,
        trainingRole: emp.trainingRole,
        process: {
          slug: assignment.process.slug,
          title: assignment.process.title,
        },
        progress: assignment.progress,
        averageScore,
        status,
        weaknesses,
        lastActivityAt,
      };
    })
  );

  const summary = {
    total: employeeData.length,
    completed: employeeData.filter((e) => e.status === "COMPLETED").length,
    onTrack: employeeData.filter((e) => e.status === "ON_TRACK").length,
    atRisk: employeeData.filter((e) => e.status === "AT_RISK").length,
    notStarted: employeeData.filter(
      (e) => e.status === "NOT_STARTED" || e.status === "NOT_ASSIGNED"
    ).length,
  };

  return NextResponse.json({ summary, employees: employeeData });
}
