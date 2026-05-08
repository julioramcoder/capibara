import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { getCurrentSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { ModuleClient } from "@/components/learning/module-client";

export default async function LearningModulePage({
  params,
}: {
  params: Promise<{ module: string }>;
}) {
  const { module: slug } = await params;

  const session = await getCurrentSession();
  if (!session) redirect("/auth/login");

  const userId = Number.parseInt(session.sub, 10);
  if (!Number.isFinite(userId)) redirect("/auth/login");

  const process = await db.learningProcess.findUnique({
    where: { slug },
    select: { id: true, slug: true, title: true, description: true, estimatedMinutes: true },
  });

  if (!process) notFound();

  const isAdminOrSupervisor =
    session.platformRole === "ADMIN" || session.platformRole === "SUPERVISOR";

  if (!isAdminOrSupervisor) {
    const assignment = await db.userTrainingAssignment.findUnique({
      where: { userId_processId: { userId, processId: process.id } },
      select: { id: true },
    });
    if (!assignment) redirect("/learning");
  }

  const stepsRaw = await db.learningStep.findMany({
    where: { processId: process.id },
    orderBy: { order: "asc" },
    select: {
      id: true, order: true, title: true, objective: true, explanation: true,
      action: true, validation: true, commonError: true, rule: true, example: true,
      expectedResult: true, estimatedMinutes: true,
      activities: {
        select: {
          id: true, type: true, question: true, options: true,
          difficulty: true, points: true,
        },
        orderBy: { id: "asc" },
      },
    },
  });

  const progressRecords = await db.userProgress.findMany({
    where: { userId, processId: process.id, completed: true },
    select: { stepId: true },
  });
  const completedStepIds = new Set(progressRecords.map((p) => p.stepId));

  const steps = stepsRaw.map((s) => ({
    ...s,
    options: s.activities.map((a) => ({
      ...a,
      options: Array.isArray(a.options) ? (a.options as string[]) : null,
    })),
    activities: s.activities.map((a) => ({
      id: a.id,
      type: a.type as string,
      question: a.question,
      options: Array.isArray(a.options) ? (a.options as string[]) : null,
      difficulty: a.difficulty,
      points: a.points,
    })),
    completed: completedStepIds.has(s.id),
  }));

  return (
    <div className="flex flex-col" style={{ height: "calc(100vh - 57px)" }}>
      <div
        className="flex items-center justify-between border-b border-white/[0.06] px-6 py-3"
        style={{
          background: "rgba(1,8,20,0.75)",
          backdropFilter: "blur(20px)",
          WebkitBackdropFilter: "blur(20px)",
        }}
      >
        <div className="flex items-center gap-4">
          <Link
            href="/learning"
            className="text-xs text-zinc-600 transition-colors hover:text-zinc-300"
          >
            ← Training Hub
          </Link>
          <span className="text-zinc-800">|</span>
          <h1 className="text-sm font-semibold text-zinc-200">{process.title}</h1>
        </div>
        <span className="text-xs text-zinc-600">{process.estimatedMinutes} min</span>
      </div>

      <ModuleClient
        processSlug={process.slug}
        processId={process.id}
        steps={steps}
      />
    </div>
  );
}
