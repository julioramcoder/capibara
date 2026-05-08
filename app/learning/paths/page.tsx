import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { AiCopilotCallout } from "@/components/ai/ai-copilot-callout";

const STATUS_CONFIG: Record<string, { label: string; color: string; dot: string }> = {
  NOT_STARTED: { label: "Not Started", color: "text-zinc-400 bg-zinc-800/50 border-zinc-700/30", dot: "bg-zinc-600" },
  IN_PROGRESS: { label: "In Progress", color: "text-cyan-300 bg-cyan-500/10 border-cyan-500/20", dot: "bg-cyan-400" },
  COMPLETED:   { label: "Completed",   color: "text-emerald-300 bg-emerald-500/10 border-emerald-500/20", dot: "bg-emerald-400" },
  BLOCKED:     { label: "Blocked",     color: "text-rose-300 bg-rose-500/10 border-rose-500/20", dot: "bg-rose-400" },
};

const SEVERITY_COLOR: Record<string, string> = {
  LOW:      "text-zinc-400 border-zinc-700/40",
  MEDIUM:   "text-amber-300 border-amber-500/20",
  HIGH:     "text-orange-300 border-orange-500/20",
  CRITICAL: "text-rose-300 border-rose-500/20",
};

const GLASS_BG = "rgba(4,10,28,0.30)";

export default async function LearningPathsPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/auth/login");

  const userId = Number.parseInt(session.sub, 10);
  if (!Number.isFinite(userId)) redirect("/auth/login");

  const assignments = await db.userTrainingAssignment.findMany({
    where: { userId },
    orderBy: { assignedAt: "asc" },
    select: {
      id: true, status: true, progress: true, startedAt: true, completedAt: true,
      process: {
        select: {
          id: true, slug: true, title: true, description: true,
          trainingRole: true, estimatedMinutes: true,
          _count: { select: { steps: true } },
        },
      },
    },
  });

  const weaknesses = await db.userWeakness.findMany({
    where: { userId },
    orderBy: { detectedAt: "desc" },
    take: 5,
    select: { tag: true, severity: true, description: true, process: { select: { title: true } } },
  });

  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      {/* Header */}
      <div className="mb-8">
        <div className="mb-1 flex items-center gap-2">
          <div className="h-1 w-1 animate-pulse rounded-full bg-cyan-400" />
          <p className="text-xs uppercase tracking-[0.3em] text-cyan-400/60">Neural Training Hub</p>
        </div>
        <h1 className="text-2xl font-bold text-white">My Learning Path</h1>
        <p className="mt-1 text-sm text-zinc-500">
          {assignments.length === 0
            ? "No modules assigned yet. Contact your administrator."
            : `${assignments.length} module${assignments.length !== 1 ? "s" : ""} in your path`}
        </p>
      </div>

      {/* AI Copilot callout */}
      <AiCopilotCallout />

      {/* Assignment cards */}
      {assignments.length > 0 && (
        <div className="mb-10 space-y-3">
          {assignments.map((a) => {
            const cfg = STATUS_CONFIG[a.status] ?? STATUS_CONFIG.NOT_STARTED;
            const totalSteps = a.process._count.steps;
            const completedSteps = Math.round((a.progress / 100) * totalSteps);
            const isStarted = a.status !== "NOT_STARTED";

            return (
              <Link
                key={a.id}
                href={`/learning/${a.process.slug}`}
                className="group block rounded-2xl border border-white/[0.07] p-6 transition-all duration-200 hover:border-cyan-500/25"
                style={{
                  background: GLASS_BG,
                  backdropFilter: "blur(9px)",
                  WebkitBackdropFilter: "blur(9px)",
                }}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-base font-semibold text-white transition-colors group-hover:text-cyan-100">
                      {a.process.title}
                    </h2>
                    <p className="mt-1 text-sm leading-relaxed text-zinc-500 line-clamp-2">
                      {a.process.description}
                    </p>
                  </div>
                  <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-medium ${cfg.color}`}>
                    {cfg.label}
                  </span>
                </div>

                <div className="mt-4">
                  <div className="mb-1.5 flex justify-between text-xs text-zinc-600">
                    <span>{completedSteps} / {totalSteps} steps</span>
                    <span className={a.status === "COMPLETED" ? "text-emerald-400" : "text-cyan-400"}>
                      {Math.round(a.progress)}%
                    </span>
                  </div>
                  <div className="h-1 overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        a.status === "COMPLETED"
                          ? "bg-gradient-to-r from-emerald-500 to-emerald-400"
                          : "bg-gradient-to-r from-cyan-500 to-blue-400"
                      }`}
                      style={{ width: `${a.progress}%` }}
                    />
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-zinc-600">
                  <span>{a.process.estimatedMinutes} min estimated</span>
                  <span>{totalSteps} steps</span>
                  <span
                    className={`ml-auto font-medium ${isStarted ? "text-cyan-400" : "text-zinc-400"}`}
                  >
                    {a.status === "COMPLETED" ? "Review →" : isStarted ? "Continue →" : "Start →"}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* Weaknesses */}
      {weaknesses.length > 0 && (
        <div>
          <div className="mb-3 flex items-center gap-3">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-zinc-500">
              Areas to Strengthen
            </h2>
            <div className="flex-1 border-t border-white/[0.05]" />
          </div>
          <div className="space-y-2">
            {weaknesses.map((w, i) => (
              <div
                key={i}
                className="flex items-start gap-3 rounded-lg border border-white/[0.06] px-4 py-3"
                style={{
                  background: "rgba(4,10,28,0.24)",
                  backdropFilter: "blur(8px)",
                  WebkitBackdropFilter: "blur(8px)",
                }}
              >
                <span
                  className={`mt-0.5 rounded border px-1.5 py-0.5 text-xs font-semibold uppercase ${
                    SEVERITY_COLOR[w.severity] ?? "text-zinc-400 border-zinc-700/40"
                  }`}
                >
                  {w.severity}
                </span>
                <div className="min-w-0">
                  <p className="text-xs text-zinc-300">{w.description}</p>
                  <p className="mt-0.5 text-xs text-zinc-600">{w.process.title}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {assignments.length === 0 && (
        <div
          className="rounded-2xl border border-dashed border-white/[0.07] py-20 text-center"
          style={{
            background: "rgba(4,10,28,0.22)",
            backdropFilter: "blur(8px)",
            WebkitBackdropFilter: "blur(8px)",
          }}
        >
          <div className="mx-auto mb-4 flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.03]">
            <span className="text-sm text-zinc-600">—</span>
          </div>
          <p className="text-sm font-medium text-zinc-400">No training assigned yet</p>
          <p className="mt-2 text-xs text-zinc-600">
            Your administrator will assign learning modules to your account.
          </p>
        </div>
      )}
    </div>
  );
}
