import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { NeuralBackground } from "@/components/ui/neural-background";

const STATUS_CONFIG: Record<string, { label: string; dot: string; badge: string }> = {
  COMPLETED:    { label: "Completed",   dot: "bg-emerald-400", badge: "bg-emerald-500/10 text-emerald-300 border-emerald-500/20" },
  IN_PROGRESS:  { label: "In Progress", dot: "bg-cyan-400",    badge: "bg-cyan-500/10 text-cyan-300 border-cyan-500/20" },
  AT_RISK:      { label: "At Risk",     dot: "bg-rose-400",    badge: "bg-rose-500/10 text-rose-300 border-rose-500/20" },
  NOT_STARTED:  { label: "Not Started", dot: "bg-zinc-600",    badge: "bg-zinc-800/60 text-zinc-500 border-zinc-700/30" },
  NOT_ASSIGNED: { label: "No Module",   dot: "bg-zinc-700",    badge: "bg-zinc-800/60 text-zinc-600 border-zinc-700/20" },
};

const SEVERITY_COLORS: Record<string, string> = {
  LOW:      "text-zinc-400 border-zinc-700/40",
  MEDIUM:   "text-amber-300 border-amber-500/25",
  HIGH:     "text-orange-300 border-orange-500/25",
  CRITICAL: "text-rose-300 border-rose-500/25",
};

function classifyStatus(status: string, progress: number, hasHighRisk: boolean): string {
  if (status === "COMPLETED") return "COMPLETED";
  if (status === "NOT_STARTED") return "NOT_STARTED";
  if (hasHighRisk || progress < 30) return "AT_RISK";
  return "IN_PROGRESS";
}

export default async function SupervisorDashboardPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/auth/login");
  if (session.platformRole !== "SUPERVISOR" && session.platformRole !== "ADMIN")
    redirect("/auth/login");

  const employees = await db.user.findMany({
    where: { platformRole: "EMPLOYEE", isActive: true },
    orderBy: { name: "asc" },
    select: {
      id: true, name: true, email: true, trainingRole: true,
      trainingAssignments: {
        take: 1,
        orderBy: { assignedAt: "asc" },
        select: {
          status: true, progress: true, startedAt: true, completedAt: true,
          process: { select: { id: true, slug: true, title: true } },
        },
      },
    },
  });

  const enriched = await Promise.all(
    employees.map(async (emp) => {
      const assignment = emp.trainingAssignments[0] ?? null;
      if (!assignment) {
        return {
          ...emp, assignment: null, averageScore: null,
          weaknesses: [], status: "NOT_ASSIGNED", lastActivityAt: null,
        };
      }
      const processId = assignment.process.id;

      const [attempts, weaknesses] = await Promise.all([
        db.userActivityAttempt.findMany({
          where: { userId: emp.id, activity: { processId } },
          select: { isCorrect: true, createdAt: true },
          orderBy: { createdAt: "desc" },
        }),
        db.userWeakness.findMany({
          where: { userId: emp.id, processId },
          orderBy: { severity: "desc" },
          take: 3,
          select: { tag: true, severity: true, description: true },
        }),
      ]);

      const averageScore =
        attempts.length > 0
          ? Math.round((attempts.filter((a) => a.isCorrect).length / attempts.length) * 100)
          : null;

      const hasHighRisk = weaknesses.some(
        (w) => w.severity === "HIGH" || w.severity === "CRITICAL",
      );
      const status = classifyStatus(assignment.status, assignment.progress, hasHighRisk);
      const lastActivityAt = attempts[0]?.createdAt ?? null;

      return { ...emp, assignment, averageScore, weaknesses, status, lastActivityAt };
    }),
  );

  const summary = {
    total:      enriched.length,
    completed:  enriched.filter((e) => e.status === "COMPLETED").length,
    inProgress: enriched.filter((e) => e.status === "IN_PROGRESS").length,
    atRisk:     enriched.filter((e) => e.status === "AT_RISK").length,
    notStarted: enriched.filter((e) => e.status === "NOT_STARTED" || e.status === "NOT_ASSIGNED").length,
  };

  const summaryCards = [
    { label: "Total",       value: summary.total,      color: "text-white",       border: "border-l-zinc-500" },
    { label: "In Progress", value: summary.inProgress, color: "text-cyan-300",    border: "border-l-cyan-500" },
    { label: "At Risk",     value: summary.atRisk,     color: "text-rose-300",    border: "border-l-rose-500" },
    { label: "Completed",   value: summary.completed,  color: "text-emerald-300", border: "border-l-emerald-500" },
  ];

  const glassCard: { background: string; backdropFilter: string; WebkitBackdropFilter: string } = {
    background: "rgba(4,12,30,0.36)",
    backdropFilter: "blur(10px)",
    WebkitBackdropFilter: "blur(10px)",
  };

  return (
    <div className="relative min-h-screen">
      {/* Neural background */}
      <div className="fixed inset-0 z-0">
        <NeuralBackground variant="supervisor" />
      </div>

      {/* Depth overlay */}
      <div
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            "radial-gradient(ellipse 100% 70% at 50% 0%, rgba(0,50,140,0.10) 0%, rgba(1,10,20,0.26) 75%)",
        }}
      />

      {/* Content */}
      <div className="relative z-10 min-h-screen px-8 py-8">
        <div className="mx-auto max-w-5xl">
          {/* Header */}
          <div className="mb-8">
            <div className="mb-1 flex items-center gap-2">
              <div className="h-1 w-1 animate-pulse rounded-full bg-cyan-400" />
              <p className="text-xs uppercase tracking-[0.3em] text-cyan-400/60">Supervisor View</p>
            </div>
            <h1 className="text-2xl font-bold text-white">Team Monitor</h1>
            <p className="mt-1 text-sm text-zinc-500">
              Live training progress across your neural network
            </p>
          </div>

          {/* Summary cards */}
          <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {summaryCards.map((s) => (
              <div
                key={s.label}
                className={`rounded-xl border border-white/[0.07] p-4 border-l-2 ${s.border} text-center`}
                style={glassCard}
              >
                <p className={`text-2xl font-bold tabular-nums ${s.color}`}>{s.value}</p>
                <p className="mt-1 text-xs text-zinc-600">{s.label}</p>
              </div>
            ))}
          </div>

          {/* Employee cards */}
          <div className="space-y-3">
            {enriched.map((emp) => {
              const cfg = STATUS_CONFIG[emp.status] ?? STATUS_CONFIG.NOT_STARTED;
              return (
                <div
                  key={emp.id}
                  className="rounded-2xl border border-white/[0.07] p-5"
                  style={glassCard}
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    {/* Identity */}
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-cyan-500/20 bg-cyan-950/30 text-sm font-semibold text-cyan-300">
                        {(emp.name ?? emp.email).charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-zinc-200">{emp.name ?? "—"}</p>
                        <p className="text-xs text-zinc-600">{emp.email}</p>
                        {emp.trainingRole && (
                          <p className="mt-0.5 text-xs text-zinc-600">
                            {emp.trainingRole.replace(/_/g, " ")}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Score + Status */}
                    <div className="flex items-center gap-3">
                      {emp.averageScore !== null && (
                        <div className="text-right">
                          <p className="text-xs text-zinc-600">Score</p>
                          <p
                            className={`text-lg font-bold tabular-nums ${
                              emp.averageScore >= 70
                                ? "text-emerald-300"
                                : emp.averageScore >= 50
                                  ? "text-amber-300"
                                  : "text-rose-300"
                            }`}
                          >
                            {emp.averageScore}%
                          </p>
                        </div>
                      )}
                      <div
                        className={`flex items-center gap-1.5 rounded-full border px-3 py-1 ${cfg.badge}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
                        <span className="text-xs">{cfg.label}</span>
                      </div>
                    </div>
                  </div>

                  {/* Progress bar */}
                  {emp.assignment && (
                    <div className="mt-4">
                      <div className="mb-1.5 flex justify-between text-xs text-zinc-600">
                        <span>{emp.assignment.process.title}</span>
                        <span>{Math.round(emp.assignment.progress)}%</span>
                      </div>
                      <div className="h-1 overflow-hidden rounded-full bg-white/[0.06]">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            emp.status === "AT_RISK"
                              ? "bg-gradient-to-r from-rose-600 to-rose-400"
                              : emp.status === "COMPLETED"
                                ? "bg-gradient-to-r from-emerald-500 to-emerald-400"
                                : "bg-gradient-to-r from-cyan-500 to-blue-400"
                          }`}
                          style={{ width: `${emp.assignment.progress}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Weaknesses */}
                  {emp.weaknesses.length > 0 && (
                    <div className="mt-4">
                      <p className="mb-2 text-xs uppercase tracking-widest text-zinc-600">
                        Detected Weaknesses
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {emp.weaknesses.map((w, i) => (
                          <span
                            key={i}
                            title={w.description ?? ""}
                            className={`rounded border px-2 py-0.5 text-xs ${
                              SEVERITY_COLORS[w.severity] ?? "text-zinc-400 border-zinc-700/40"
                            }`}
                          >
                            {w.severity}: {w.tag.split(":")[0]}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {emp.lastActivityAt && (
                    <p className="mt-3 text-xs text-zinc-700">
                      Last activity:{" "}
                      {new Date(emp.lastActivityAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })}
                    </p>
                  )}
                </div>
              );
            })}

            {enriched.length === 0 && (
              <div
                className="rounded-2xl border border-dashed border-white/[0.07] py-16 text-center"
                style={glassCard}
              >
                <p className="text-sm text-zinc-600">No employees found.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
