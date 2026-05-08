import { NextResponse } from "next/server";
import { requirePlatformRole } from "@/lib/auth/guard";
import { db } from "@/lib/db";
import { readJsonRecordFromRequest } from "@/lib/http/json";
import { toTrimmedString } from "@/lib/strings/coerce";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requirePlatformRole("ADMIN");
  if (!guard.ok) return guard.response;

  const { id: idParam } = await params;
  const requestId = Number.parseInt(idParam, 10);
  if (!Number.isFinite(requestId)) {
    return NextResponse.json({ success: false, message: "Invalid request ID." }, { status: 400 });
  }

  const parsed = await readJsonRecordFromRequest(request);
  const rejectionNote = parsed.ok ? toTrimmedString(parsed.body.note) || null : null;

  const accessRequest = await db.accessRequest.findUnique({ where: { id: requestId } });
  if (!accessRequest) {
    return NextResponse.json({ success: false, message: "Access request not found." }, { status: 404 });
  }
  if (accessRequest.status !== "PENDING") {
    return NextResponse.json(
      { success: false, message: "This request has already been reviewed." },
      { status: 409 }
    );
  }

  await db.accessRequest.update({
    where: { id: requestId },
    data: {
      status: "REJECTED",
      rejectionNote,
      reviewedById: guard.userId,
      reviewedAt: new Date(),
    },
  });

  return NextResponse.json({ success: true });
}
