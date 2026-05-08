import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/guard";
import { db } from "@/lib/db";

export async function GET() {
  const guard = await requireAuth();
  if (!guard.ok) return guard.response;

  const progressRows = await db.userProgress.findMany({
    where: { userId: guard.userId },
    select: {
      id: true,
      processId: true,
      stepId: true,
      completed: true,
      score: true,
      attempts: true,
      timeSpentSeconds: true,
      lastViewedAt: true,
      completedAt: true,
      process: { select: { slug: true, title: true } },
    },
    orderBy: { lastViewedAt: "desc" },
  });

  return NextResponse.json({ success: true, progress: progressRows });
}
