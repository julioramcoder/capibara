import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import { db } from "@/lib/db";

const GLASS = "rounded-xl border border-white/[0.09] p-5 border-l-2";
const GLASS_BG = "bg-[rgba(4,10,28,0.32)]";

export default async function AdminDashboardPage() {
  const session = await getCurrentSession();
  if (!session || session.platformRole !== "ADMIN") redirect("/auth/login");

  const [
    totalUsers,
    activeUsers,
    totalProcesses,
    totalAssignments,
    completedAssignments,
    inProgressAssignments,
    totalDocuments,
    pendingRequests,
    atRiskGroups,
  ] = await Promise.all([
    db.user.count({ where: { platformRole: { not: "ADMIN" } } }),
    db.user.count({ where: { platformRole: { not: "ADMIN" }, isActive: true } }),
    db.learningProcess.count({ where: { isPublished: true } }),
    db.userTrainingAssignment.count(),
    db.userTrainingAssignment.count({ where: { status: "COMPLETED" } }),
    db.userTrainingAssignment.count({ where: { status: "IN_PROGRESS" } }),
    db.adminDocument.count(),
    db.accessRequest.count({ where: { status: "PENDING" } }),
    db.userWeakness.groupBy({
      by: ["userId"],
      where: { severity: { in: ["HIGH", "CRITICAL"] } },
    }),
  ]);

  const allAssignments = await db.userTrainingAssignment.findMany({
    select: { progress: true },
  });
  const avgProgress =
    allAssignments.length > 0
      ? Math.round(allAssignments.reduce((s, a) => s + a.progress, 0) / allAssignments.length)
      : 0;

  const recentUsers = await db.user.findMany({
    where: { platformRole: { not: "ADMIN" } },
    orderBy: { createdAt: "desc" },
    take: 5,
    select: {
      id: true, name: true, email: true, platformRole: true,
      trainingRole: true, createdAt: true, isActive: true,
    },
  });

  const stats = [
    {
      label: "Total Users",
      value: totalUsers,
      sub: `${activeUsers} active`,
      accent: "border-l-cyan-500",
      valueColor: "text-cyan-300",
    },
    {
      label: "Processes",
      value: totalProcesses,
      sub: "published",
      accent: "border-l-blue-500",
      valueColor: "text-blue-300",
    },
    {
      label: "Assignments",
      value: totalAssignments,
      sub: `${completedAssignments} completed`,
      accent: "border-l-emerald-500",
      valueColor: "text-emerald-300",
    },
    {
      label: "In Progress",
      value: inProgressAssignments,
      sub: `${avgProgress}% avg progress`,
      accent: "border-l-sky-500",
      valueColor: "text-sky-300",
    },
    {
      label: "At Risk",
      value: atRiskGroups.length,
      sub: "HIGH or CRITICAL",
      accent: "border-l-rose-500",
      valueColor: "text-rose-300",
    },
    {
      label: "Pending Access",
      value: pendingRequests,
      sub: "awaiting review",
      accent: pendingRequests > 0 ? "border-l-amber-400" : "border-l-zinc-700",
      valueColor: pendingRequests > 0 ? "text-amber-300" : "text-zinc-400",
    },
  ];

  const ROLE_BADGE: Record<string, string> = {
    EMPLOYEE: "text-zinc-300 border-zinc-600/40",
    SUPERVISOR: "text-sky-300 border-sky-500/30",
    ADMIN: "text-violet-300 border-violet-500/30",
  };

  return (
    <div className="p-8">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-1">
          <div className="h-1 w-1 animate-pulse rounded-full bg-cyan-400" />
          <p className="text-xs uppercase tracking-[0.3em] text-cyan-400/60">Admin Panel</p>
        </div>
        <h1 className="text-2xl font-bold text-white">Command Center</h1>
        <p className="mt-1 text-sm text-zinc-500">FlowLogyx platform intelligence overview</p>
      </div>

      {/* Stat cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {stats.map((s) => (
          <div
            key={s.label}
            className={`${GLASS} ${GLASS_BG} ${s.accent}`}
            style={{ backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)" }}
          >
            <p className="text-xs uppercase tracking-widest text-zinc-500">{s.label}</p>
            <p className={`mt-2 text-3xl font-bold tabular-nums ${s.valueColor}`}>{s.value}</p>
            <p className="mt-1 text-xs text-zinc-600">{s.sub}</p>
          </div>
        ))}
      </div>

      {/* Recent users */}
      <div className="mt-8">
        <div className="mb-4 flex items-center gap-3">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-zinc-500">
            Recently Added
          </h2>
          <div className="flex-1 border-t border-white/[0.05]" />
        </div>
        <div
          className="overflow-hidden rounded-xl border border-white/[0.07]"
          style={{
            background: "rgba(4,10,28,0.30)",
            backdropFilter: "blur(10px)",
            WebkitBackdropFilter: "blur(10px)",
          }}
        >
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/[0.05] text-left text-xs uppercase tracking-widest text-zinc-600">
                <th className="px-5 py-3">User</th>
                <th className="px-5 py-3">Platform Role</th>
                <th className="px-5 py-3">Training Role</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {recentUsers.map((u) => (
                <tr key={u.id} className="border-b border-white/[0.04] last:border-0">
                  <td className="px-5 py-3.5">
                    <p className="font-medium text-zinc-200">{u.name ?? "—"}</p>
                    <p className="text-xs text-zinc-600">{u.email}</p>
                  </td>
                  <td className="px-5 py-3.5">
                    <span
                      className={`rounded-full border px-2 py-0.5 text-xs ${
                        ROLE_BADGE[u.platformRole] ?? "text-zinc-400 border-zinc-700/50"
                      }`}
                    >
                      {u.platformRole}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-xs text-zinc-600">
                    {u.trainingRole?.replace(/_/g, " ") ?? "—"}
                  </td>
                  <td className="px-5 py-3.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs ${
                        u.isActive
                          ? "bg-emerald-500/10 text-emerald-400"
                          : "bg-zinc-800/60 text-zinc-600"
                      }`}
                    >
                      {u.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                </tr>
              ))}
              {recentUsers.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-5 py-10 text-center text-sm text-zinc-600">
                    No users yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
