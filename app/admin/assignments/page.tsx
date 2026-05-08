import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { AssignmentsClient } from "@/components/admin/assignments-client";

export default async function AdminAssignmentsPage() {
  const session = await getCurrentSession();
  if (!session || session.platformRole !== "ADMIN") redirect("/auth/login");

  const [users, processes] = await Promise.all([
    db.user.findMany({
      where: { platformRole: "EMPLOYEE", isActive: true },
      orderBy: { name: "asc" },
      select: {
        id: true, name: true, email: true, trainingRole: true,
        trainingAssignments: {
          take: 1, orderBy: { assignedAt: "desc" },
          select: {
            id: true, status: true, progress: true, assignedAt: true,
            process: { select: { id: true, slug: true, title: true } },
          },
        },
      },
    }),
    db.learningProcess.findMany({
      where: { isPublished: true },
      select: { id: true, slug: true, title: true, trainingRole: true },
      orderBy: { title: "asc" },
    }),
  ]);

  const serializedUsers = users.map((u) => ({
    ...u,
    trainingAssignments: u.trainingAssignments.map((a) => ({
      ...a,
      assignedAt: a.assignedAt.toISOString(),
    })),
  }));

  return (
    <div className="p-8">
      <AssignmentsClient
        users={serializedUsers}
        processes={processes.map((p) => ({ ...p, trainingRole: p.trainingRole as string }))}
      />
    </div>
  );
}
