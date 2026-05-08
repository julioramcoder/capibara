import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { AccessRequestsClient } from "@/components/admin/access-requests-client";

export default async function AdminAccessRequestsPage() {
  const session = await getCurrentSession();
  if (!session || session.platformRole !== "ADMIN") redirect("/auth/login");

  const [requests, processes] = await Promise.all([
    db.accessRequest.findMany({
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
    }),
    db.learningProcess.findMany({
      where: { isPublished: true },
      select: { id: true, slug: true, title: true, trainingRole: true },
      orderBy: { title: "asc" },
    }),
  ]);

  const serialized = requests.map((r) => ({
    ...r,
    platformRole: r.platformRole ?? null,
    trainingRole: r.trainingRole ?? null,
    reviewedAt: r.reviewedAt?.toISOString() ?? null,
    createdAt: r.createdAt.toISOString(),
  }));

  return (
    <div className="p-8">
      <AccessRequestsClient
        requests={serialized}
        processes={processes.map((p) => ({ ...p, trainingRole: p.trainingRole as string }))}
      />
    </div>
  );
}
