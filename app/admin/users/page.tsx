import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { UsersTableClient } from "@/components/admin/users-table-client";

export default async function AdminUsersPage() {
  const session = await getCurrentSession();
  if (!session || session.platformRole !== "ADMIN") redirect("/auth/login");

  const [users, processes] = await Promise.all([
    db.user.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true, name: true, email: true, platformRole: true, trainingRole: true,
        isActive: true, createdAt: true,
        trainingAssignments: {
          select: {
            status: true, progress: true,
            process: { select: { id: true, slug: true, title: true } },
          },
          take: 1, orderBy: { assignedAt: "desc" },
        },
      },
    }),
    db.learningProcess.findMany({
      where: { isPublished: true },
      select: { id: true, slug: true, title: true, trainingRole: true },
      orderBy: { title: "asc" },
    }),
  ]);

  const serialized = users.map((u) => ({
    ...u,
    createdAt: u.createdAt.toISOString(),
    trainingAssignments: u.trainingAssignments.map((a) => ({
      ...a,
      process: { id: a.process.id, slug: a.process.slug, title: a.process.title },
    })),
  }));

  return (
    <div className="p-8">
      <UsersTableClient users={serialized} processes={processes.map(p => ({ ...p, trainingRole: p.trainingRole as string }))} />
    </div>
  );
}
