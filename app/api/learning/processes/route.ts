import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/guard";
import { db } from "@/lib/db";

export async function GET() {
  const guard = await requireAuth();
  if (!guard.ok) return guard.response;

  const { session } = guard;

  // ADMIN and SUPERVISOR see all published processes.
  // EMPLOYEE sees only processes matching their trainingRole.
  const where =
    session.platformRole === "ADMIN" || session.platformRole === "SUPERVISOR"
      ? { isPublished: true }
      : {
          isPublished: true,
          ...(session.trainingRole ? { trainingRole: session.trainingRole } : {}),
        };

  const processes = await db.learningProcess.findMany({
    where,
    orderBy: { title: "asc" },
    select: {
      id: true,
      slug: true,
      title: true,
      description: true,
      trainingRole: true,
      estimatedMinutes: true,
    },
  });

  return NextResponse.json({ success: true, processes });
}
