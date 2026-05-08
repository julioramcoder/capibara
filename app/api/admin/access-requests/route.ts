import { NextResponse } from "next/server";
import { requirePlatformRole } from "@/lib/auth/guard";
import { db } from "@/lib/db";

export async function GET() {
  const guard = await requirePlatformRole("ADMIN");
  if (!guard.ok) return guard.response;

  const requests = await db.accessRequest.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      email: true,
      message: true,
      status: true,
      platformRole: true,
      trainingRole: true,
      rejectionNote: true,
      reviewedAt: true,
      createdAt: true,
      reviewedBy: { select: { id: true, name: true, email: true } },
      learningProcess: { select: { id: true, title: true, slug: true } },
    },
  });

  return NextResponse.json({ success: true, requests });
}
