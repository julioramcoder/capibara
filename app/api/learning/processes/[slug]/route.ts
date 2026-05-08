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
    select: {
      id: true,
      slug: true,
      title: true,
      description: true,
      trainingRole: true,
      estimatedMinutes: true,
    },
  });

  if (!process) {
    return NextResponse.json({ success: false, message: "Process not found." }, { status: 404 });
  }

  return NextResponse.json({ success: true, process });
}
