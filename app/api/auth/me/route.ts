import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/guard";
import { db } from "@/lib/db";

export async function GET() {
  const guard = await requireAuth();
  if (!guard.ok) return guard.response;

  const user = await db.user.findUnique({
    where: { id: guard.userId },
    select: {
      id: true,
      name: true,
      email: true,
      platformRole: true,
      trainingRole: true,
      isActive: true,
      trainingAssignments: {
        select: {
          status: true,
          progress: true,
          process: {
            select: { id: true, slug: true, title: true },
          },
        },
      },
    },
  });

  if (!user || !user.isActive) {
    return NextResponse.json({ success: false, message: "User not found." }, { status: 404 });
  }

  return NextResponse.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      platformRole: user.platformRole,
      trainingRole: user.trainingRole,
    },
    assignedProcesses: user.trainingAssignments.map((a) => ({
      id: a.process.id,
      slug: a.process.slug,
      title: a.process.title,
      progress: a.progress,
      status: a.status,
    })),
  });
}
