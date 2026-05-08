import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import { db } from "@/lib/db";

const ROLE_LABELS: Record<string, string> = {
  SUPERVISOR_PEDIDOS: "Supervisor de Pedidos",
  AUXILIAR_INVENTARIO: "Auxiliar de Inventario",
  COORDINADOR_RUTAS: "Coordinador de Rutas",
  COMPRADOR_PROVEEDORES: "Comprador / Proveedores",
  ANALISTA_KPIS: "Analista de KPIs",
};

export default async function AdminProcessesPage() {
  const session = await getCurrentSession();
  if (!session || session.platformRole !== "ADMIN") redirect("/auth/login");

  const processes = await db.learningProcess.findMany({
    where: { isPublished: true },
    select: {
      id: true, slug: true, title: true, description: true,
      trainingRole: true, estimatedMinutes: true,
      _count: { select: { steps: true, activities: true } },
      assignments: {
        select: { status: true, progress: true },
      },
    },
    orderBy: { title: "asc" },
  });

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-white">Learning Processes</h1>
        <p className="mt-1 text-sm text-zinc-400">{processes.length} published processes</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
        {processes.map((p) => {
          const total = p.assignments.length;
          const completed = p.assignments.filter((a) => a.status === "COMPLETED").length;
          const inProgress = p.assignments.filter((a) => a.status === "IN_PROGRESS").length;
          const avgProgress =
            total > 0
              ? Math.round(p.assignments.reduce((s, a) => s + a.progress, 0) / total)
              : 0;

          return (
            <div
              key={p.id}
              className="rounded-xl border border-white/[0.07] p-5"
              style={{ background: "rgba(4,10,28,0.30)", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)" }}
            >
              <div className="mb-3 flex items-start justify-between gap-2">
                <h2 className="text-base font-semibold text-white">{p.title}</h2>
                <span className="shrink-0 rounded-full border border-cyan-500/25 bg-cyan-500/10 px-2 py-0.5 text-xs text-cyan-400">
                  {p.estimatedMinutes} min
                </span>
              </div>
              <p className="mb-4 text-xs text-zinc-500 line-clamp-2">{p.description}</p>

              <div className="mb-4 flex items-center gap-1">
                <span className="rounded-full border border-white/[0.07] bg-white/[0.04] px-2 py-0.5 text-xs text-zinc-400">
                  {ROLE_LABELS[p.trainingRole] ?? p.trainingRole}
                </span>
              </div>

              <div
                className="grid grid-cols-3 gap-3 rounded-lg p-3 text-center text-xs"
                style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)" }}
              >
                <div>
                  <p className="font-semibold text-white">{p._count.steps}</p>
                  <p className="text-zinc-500">Steps</p>
                </div>
                <div>
                  <p className="font-semibold text-white">{p._count.activities}</p>
                  <p className="text-zinc-500">Activities</p>
                </div>
                <div>
                  <p className="font-semibold text-white">{total}</p>
                  <p className="text-zinc-500">Assigned</p>
                </div>
              </div>

              {total > 0 && (
                <div className="mt-4 space-y-2">
                  <div className="flex justify-between text-xs text-zinc-400">
                    <span>Avg progress</span>
                    <span>{avgProgress}%</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                    <div className="h-full bg-gradient-to-r from-cyan-500 to-blue-400" style={{ width: `${avgProgress}%` }} />
                  </div>
                  <div className="flex justify-between text-xs text-zinc-500">
                    <span>{inProgress} in progress</span>
                    <span>{completed} completed</span>
                  </div>
                </div>
              )}

              {total === 0 && (
                <p className="mt-4 text-xs text-zinc-600">No users assigned yet.</p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
