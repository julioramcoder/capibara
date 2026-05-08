import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/guard";
import { db } from "@/lib/db";

type RouteContext = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const guard = await requireAuth();
  if (!guard.ok) return guard.response;

  const { slug } = await context.params;

  const process = await db.learningProcess.findUnique({
    where: { slug, isPublished: true },
    select: { id: true },
  });

  if (!process) {
    return NextResponse.json({ success: false, message: "Process not found." }, { status: 404 });
  }

  const steps = await db.learningStep.findMany({
    where: { processId: process.id },
    orderBy: { order: "asc" },
    select: {
      id: true,
      order: true,
      title: true,
      objective: true,
      estimatedMinutes: true,
    },
  });

  // Attach completion status for the requesting user.
  const completedIds = new Set(
    (
      await db.userProgress.findMany({
        where: { userId: guard.userId, processId: process.id, completed: true },
        select: { stepId: true },
      })
    ).map((p) => p.stepId)
  );

  const stepsWithStatus = steps.map((s) => ({
    ...s,
    completed: completedIds.has(s.id),
  }));

  return NextResponse.json({ success: true, steps: stepsWithStatus });
}
