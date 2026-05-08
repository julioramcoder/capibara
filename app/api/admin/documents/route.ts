import { NextResponse } from "next/server";
import { requirePlatformRole } from "@/lib/auth/guard";
import { db } from "@/lib/db";

export async function GET() {
  const guard = await requirePlatformRole("ADMIN");
  if (!guard.ok) return guard.response;

  const docs = await db.adminDocument.findMany({
    orderBy: { uploadedAt: "desc" },
    select: {
      id: true,
      originalName: true,
      mimeType: true,
      sizeBytes: true,
      status: true,
      uploadedAt: true,
      uploadedBy: { select: { id: true, name: true, email: true } },
    },
  });

  return NextResponse.json({ success: true, documents: docs });
}

export async function POST(request: Request) {
  const guard = await requirePlatformRole("ADMIN");
  if (!guard.ok) return guard.response;

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ success: false, message: "Invalid form data." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!file || !(file instanceof Blob)) {
    return NextResponse.json({ success: false, message: "No file provided." }, { status: 400 });
  }

  const originalName = file instanceof File ? file.name : "document";
  const mimeType = file.type || "application/octet-stream";
  const sizeBytes = file.size;

  const ALLOWED_TYPES = [
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "text/plain",
    "application/msword",
  ];
  const ALLOWED_EXTS = [".pdf", ".docx", ".doc", ".txt"];
  const ext = originalName.slice(originalName.lastIndexOf(".")).toLowerCase();

  if (!ALLOWED_TYPES.includes(mimeType) && !ALLOWED_EXTS.includes(ext)) {
    return NextResponse.json(
      { success: false, message: "Only PDF, DOCX, and TXT files are allowed." },
      { status: 400 }
    );
  }

  if (sizeBytes > 20 * 1024 * 1024) {
    return NextResponse.json(
      { success: false, message: "File must be smaller than 20 MB." },
      { status: 400 }
    );
  }

  const doc = await db.adminDocument.create({
    data: {
      originalName,
      mimeType,
      sizeBytes,
      status: "PENDING",
      uploadedById: guard.userId,
    },
    select: { id: true, originalName: true, mimeType: true, sizeBytes: true, status: true, uploadedAt: true },
  });

  return NextResponse.json({ success: true, document: doc }, { status: 201 });
}
