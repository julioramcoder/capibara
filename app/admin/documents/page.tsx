import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { DocumentsClient } from "@/components/admin/documents-client";

export default async function AdminDocumentsPage() {
  const session = await getCurrentSession();
  if (!session || session.platformRole !== "ADMIN") redirect("/auth/login");

  const docs = await db.adminDocument.findMany({
    orderBy: { uploadedAt: "desc" },
    select: {
      id: true, originalName: true, mimeType: true, sizeBytes: true,
      status: true, uploadedAt: true,
      uploadedBy: { select: { id: true, name: true, email: true } },
    },
  });

  const serialized = docs.map((d) => ({
    ...d,
    uploadedAt: d.uploadedAt.toISOString(),
    uploadedBy: { ...d.uploadedBy },
  }));

  return (
    <div className="p-8">
      <DocumentsClient initialDocs={serialized} />
    </div>
  );
}
