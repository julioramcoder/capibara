"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useAiChat } from "@/components/ai/ai-chat-context";

type Activity = {
  id: number;
  type: string;
  question: string;
  options: string[] | null;
  difficulty: number;
  points: number;
};

type Step = {
  id: number;
  order: number;
  title: string;
  objective: string | null;
  explanation: string | null;
  action: string | null;
  validation: string | null;
  commonError: string | null;
  rule: string | null;
  example: string | null;
  expectedResult: string | null;
  estimatedMinutes: number;
  activities: Activity[];
  completed: boolean;
};

type Props = {
  processSlug: string;
  processId: number;
  steps: Step[];
};

type AttemptResult = {
  isCorrect: boolean;
  correctAnswer: string;
  explanation: string | null;
};

function CollapsibleSection({
  label,
  labelColor = "text-zinc-500",
  borderColor = "border-white/8",
  bgColor = "bg-white/[0.03]",
  children,
  defaultOpen = true,
}: {
  label: string;
  labelColor?: string;
  borderColor?: string;
  bgColor?: string;
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={`rounded-xl border ${borderColor} ${bgColor} overflow-hidden`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-4 py-3 text-left"
      >
        <span className={`text-xs font-semibold uppercase tracking-widest ${labelColor}`}>
          {label}
        </span>
        <span
          className="text-xs text-zinc-600 transition-transform duration-200"
          style={{ display: "inline-block", transform: open ? "rotate(180deg)" : "rotate(0deg)" }}
        >
          ▾
        </span>
      </button>
      <div
        className="overflow-hidden transition-all duration-300 ease-in-out"
        style={{ maxHeight: open ? "600px" : "0px", opacity: open ? 1 : 0 }}
      >
        <div className="px-4 pb-4">
          <p className="text-sm leading-relaxed text-zinc-300">{children}</p>
        </div>
      </div>
    </div>
  );
}

function ActivityCard({
  activity,
  processId,
  stepId,
  onAnswered,
}: {
  activity: Activity;
  processId: number;
  stepId: number;
  onAnswered: (result: AttemptResult) => void;
}) {
  const [answer, setAnswer] = useState("");
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [started] = useState(Date.now());

  async function submit() {
    if (!answer.trim() || loading) return;
    setLoading(true);
    const timeSpentSeconds = Math.round((Date.now() - started) / 1000);
    try {
      const res = await fetch("/api/learning/activity-attempt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activityId: activity.id, answer, timeSpentSeconds }),
      });
      const data = await res.json();
      if (data.success) {
        const r: AttemptResult = {
          isCorrect: data.attempt.isCorrect,
          correctAnswer: data.feedback.correctAnswer,
          explanation: data.feedback.explanation,
        };
        setResult(r);
        onAnswered(r);
      }
    } finally {
      setLoading(false);
    }
  }

  const TYPE_LABEL: Record<string, string> = {
    QUIZ: "Open Question",
    TRUE_FALSE: "True / False",
    MULTIPLE_CHOICE: "Multiple Choice",
    SCENARIO: "Scenario",
  };

  const TYPE_COLOR: Record<string, string> = {
    QUIZ: "text-cyan-400 border-cyan-500/20 bg-cyan-500/5",
    TRUE_FALSE: "text-sky-400 border-sky-500/20 bg-sky-500/5",
    MULTIPLE_CHOICE: "text-blue-400 border-blue-500/20 bg-blue-500/5",
    SCENARIO: "text-violet-400 border-violet-500/20 bg-violet-500/5",
  };

  const options =
    activity.type === "TRUE_FALSE" ? ["Verdadero", "Falso"] : activity.options ?? [];

  return (
    <div
      className={`rounded-xl border p-5 transition-all duration-200 ${
        result
          ? result.isCorrect
            ? "border-emerald-500/30 bg-emerald-500/5"
            : "border-rose-500/30 bg-rose-500/5"
          : "border-white/10 bg-white/[0.03] hover:border-white/20"
      }`}
    >
      <div className="mb-3 flex items-center justify-between">
        <span
          className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
            TYPE_COLOR[activity.type] ?? "text-zinc-400 border-white/10 bg-zinc-800"
          }`}
        >
          {TYPE_LABEL[activity.type] ?? activity.type}
        </span>
        <span className="text-xs text-zinc-600">{activity.points} pts</span>
      </div>

      <p className="mb-4 text-sm font-medium leading-snug text-white">{activity.question}</p>

      {!result && (
        <>
          {options.length > 0 ? (
            <div className="space-y-2">
              {options.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setAnswer(opt)}
                  className={`w-full rounded-lg border px-4 py-2.5 text-left text-sm transition-all duration-150 ${
                    answer === opt
                      ? "border-cyan-500 bg-cyan-500/10 text-white"
                      : "border-white/10 bg-zinc-800/60 text-zinc-300 hover:border-white/25 hover:bg-zinc-800"
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          ) : (
            <input
              className="w-full rounded-lg border border-white/10 bg-zinc-800/60 px-3 py-2.5 text-sm text-white outline-none transition-colors placeholder:text-zinc-600 focus:border-cyan-500 focus:bg-zinc-800"
              placeholder="Type your answer…"
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") submit();
              }}
            />
          )}

          <button
            type="button"
            onClick={submit}
            disabled={!answer || loading}
            className="mt-3 w-full rounded-lg bg-sky-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-500 disabled:opacity-40"
          >
            {loading ? "Checking…" : "Submit Answer"}
          </button>
        </>
      )}

      {result && (
        <div className="space-y-2 pt-1">
          <div
            className={`flex items-center gap-2 text-sm font-semibold ${
              result.isCorrect ? "text-emerald-400" : "text-rose-400"
            }`}
          >
            <span className="text-base">{result.isCorrect ? "✓" : "✗"}</span>
            <span>{result.isCorrect ? "Correct!" : "Incorrect"}</span>
          </div>
          {!result.isCorrect && (
            <p className="text-xs text-zinc-400">
              Correct answer:{" "}
              <span className="font-medium text-white">{result.correctAnswer}</span>
            </p>
          )}
          {result.explanation && (
            <p className="text-xs leading-relaxed text-zinc-400">{result.explanation}</p>
          )}
        </div>
      )}
    </div>
  );
}

export function ModuleClient({ processSlug, processId, steps }: Props) {
  const router = useRouter();
  const aiChat = useAiChat();
  const [activeStepId, setActiveStepId] = useState<number | null>(
    steps.find((s) => !s.completed)?.id ?? steps[0]?.id ?? null,
  );
  const [answeredActivities, setAnsweredActivities] = useState<Record<number, boolean>>({});
  const [markingComplete, setMarkingComplete] = useState<number | null>(null);

  const activeStep = steps.find((s) => s.id === activeStepId);

  function onAnswered(activityId: number) {
    setAnsweredActivities((prev) => ({ ...prev, [activityId]: true }));
  }

  const allActivitiesAnswered =
    activeStep?.activities.every((a) => answeredActivities[a.id]) ?? false;

  async function markStepComplete(stepId: number) {
    setMarkingComplete(stepId);
    try {
      await fetch("/api/learning/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ processId, stepId, completed: true, timeSpentSeconds: 0 }),
      });
      router.refresh();
      const nextStep = steps.find((s) => !s.completed && s.id !== stepId);
      if (nextStep) setActiveStepId(nextStep.id);
    } finally {
      setMarkingComplete(null);
    }
  }

  const completedCount = steps.filter((s) => s.completed).length;
  const overallProgress = steps.length > 0 ? Math.round((completedCount / steps.length) * 100) : 0;

  return (
    <div className="flex" style={{ height: "calc(100vh - 57px)" }}>
      <aside
        className="flex w-64 shrink-0 flex-col border-r border-white/[0.07]"
        style={{ background: "rgba(1,6,18,0.55)", backdropFilter: "blur(16px)", WebkitBackdropFilter: "blur(16px)" }}
      >
        <div className="border-b border-white/[0.06] px-4 py-4">
          <div className="mb-2 flex items-center justify-between text-xs text-zinc-500">
            <span>Progress</span>
            <span className="text-cyan-400">{completedCount}/{steps.length}</span>
          </div>
          <div className="h-1 overflow-hidden rounded-full bg-zinc-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-blue-500 transition-all duration-500"
              style={{ width: `${overallProgress}%` }}
            />
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto space-y-px p-2">
          {steps.map((step) => {
            const isActive = activeStepId === step.id;
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => setActiveStepId(step.id)}
                className={`flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-all duration-150 ${
                  isActive
                    ? "bg-cyan-500/8 border-l-2 border-cyan-500 pl-2.5"
                    : "border-l-2 border-transparent hover:bg-white/[0.04]"
                }`}
              >
                <span
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-medium transition-colors ${
                    step.completed
                      ? "bg-emerald-500/20 text-emerald-400"
                      : isActive
                        ? "border border-cyan-500/50 text-cyan-400"
                        : "border border-zinc-700 text-zinc-600"
                  }`}
                >
                  {step.completed ? "✓" : step.order}
                </span>
                <span
                  className={`text-xs leading-snug ${
                    isActive ? "text-white" : step.completed ? "text-zinc-400" : "text-zinc-500"
                  }`}
                >
                  {step.title}
                </span>
              </button>
            );
          })}
        </nav>
      </aside>

      <div className="flex-1 overflow-y-auto" style={{ background: "rgba(1,6,18,0.38)" }}>
        {activeStep ? (
          <div className="mx-auto max-w-2xl p-8">
            <div className="mb-7">
              <div className="mb-2 flex items-center gap-2">
                <span className="text-xs text-zinc-600">
                  Step {activeStep.order} of {steps.length}
                </span>
                {activeStep.completed && (
                  <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs text-emerald-400">
                    Completed
                  </span>
                )}
              </div>
              <h2 className="text-xl font-bold leading-snug text-white">{activeStep.title}</h2>
              {activeStep.objective && (
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">{activeStep.objective}</p>
              )}
            </div>

            <div className="mb-6 space-y-2">
              {activeStep.explanation && (
                <CollapsibleSection label="Explanation" labelColor="text-zinc-400" defaultOpen={true}>
                  {activeStep.explanation}
                </CollapsibleSection>
              )}
              {activeStep.action && (
                <CollapsibleSection
                  label="Action"
                  labelColor="text-cyan-400"
                  borderColor="border-cyan-500/15"
                  bgColor="bg-cyan-500/[0.03]"
                  defaultOpen={true}
                >
                  {activeStep.action}
                </CollapsibleSection>
              )}
              {activeStep.rule && (
                <CollapsibleSection
                  label="Rule"
                  labelColor="text-amber-400"
                  borderColor="border-amber-500/15"
                  bgColor="bg-amber-500/[0.03]"
                  defaultOpen={true}
                >
                  {activeStep.rule}
                </CollapsibleSection>
              )}
              {activeStep.example && (
                <CollapsibleSection label="Example" labelColor="text-zinc-500" defaultOpen={false}>
                  {activeStep.example}
                </CollapsibleSection>
              )}
              {activeStep.validation && (
                <CollapsibleSection
                  label="Validation Criteria"
                  labelColor="text-sky-400"
                  borderColor="border-sky-500/15"
                  bgColor="bg-sky-500/[0.03]"
                  defaultOpen={false}
                >
                  {activeStep.validation}
                </CollapsibleSection>
              )}
              {activeStep.commonError && (
                <CollapsibleSection
                  label="Common Error"
                  labelColor="text-rose-400"
                  borderColor="border-rose-500/15"
                  bgColor="bg-rose-500/[0.03]"
                  defaultOpen={false}
                >
                  {activeStep.commonError}
                </CollapsibleSection>
              )}
              {activeStep.expectedResult && (
                <CollapsibleSection
                  label="Expected Result"
                  labelColor="text-emerald-400"
                  borderColor="border-emerald-500/15"
                  bgColor="bg-emerald-500/[0.03]"
                  defaultOpen={false}
                >
                  {activeStep.expectedResult}
                </CollapsibleSection>
              )}
            </div>

            {activeStep.activities.length > 0 && (
              <div className="mb-6">
                <div className="mb-3 flex items-center gap-3">
                  <h3 className="text-xs font-semibold uppercase tracking-widest text-zinc-500">
                    Activities
                  </h3>
                  <div className="flex-1 border-t border-white/[0.06]" />
                  <span className="text-xs text-zinc-600">
                    {activeStep.activities.filter((a) => answeredActivities[a.id]).length}/
                    {activeStep.activities.length}
                  </span>
                </div>
                <div className="space-y-3">
                  {activeStep.activities.map((activity) => (
                    <ActivityCard
                      key={activity.id}
                      activity={activity}
                      processId={processId}
                      stepId={activeStep.id}
                      onAnswered={() => onAnswered(activity.id)}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* AI Copilot contextual actions */}
            {aiChat && (
              <div className="mb-5">
                <div className="mb-3 flex items-center gap-3">
                  <h3 className="text-xs font-semibold uppercase tracking-widest text-cyan-500/50">
                    AI Copilot
                  </h3>
                  <div className="flex-1 border-t border-white/[0.05]" />
                </div>
                <div className="flex flex-wrap gap-2">
                  {[
                    {
                      label: "Explain",
                      build: () =>
                        `Explain this learning step:\nStep: ${activeStep.title}\n${activeStep.objective ? `Objective: ${activeStep.objective}\n` : ""}${activeStep.explanation ? `Content: ${activeStep.explanation}` : ""}`.slice(0, 1200),
                    },
                    {
                      label: "Simplify",
                      build: () =>
                        `Give me a simpler explanation of this step: ${activeStep.title}${activeStep.explanation ? `\n${activeStep.explanation}` : ""}`.slice(0, 800),
                    },
                    {
                      label: "Generate Quiz",
                      build: () =>
                        `Create a short practice quiz for this step: ${activeStep.title}${activeStep.explanation ? `\nContext: ${activeStep.explanation}` : ""}`.slice(0, 800),
                    },
                    {
                      label: "Summarize",
                      build: () =>
                        `Summarize the key points of this step: ${activeStep.title}${activeStep.rule ? `\nRule: ${activeStep.rule}` : ""}${activeStep.explanation ? `\n${activeStep.explanation}` : ""}`.slice(0, 800),
                    },
                  ].map(({ label, build }) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => aiChat.openChat(build())}
                      className="rounded-full px-3 py-1.5 text-xs text-zinc-500 transition-all hover:text-cyan-400"
                      style={{
                        background: "rgba(6,182,212,0.04)",
                        border: "1px solid rgba(6,182,212,0.14)",
                      }}
                    >
                      {label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => aiChat.openChat()}
                    className="rounded-full px-3 py-1.5 text-xs text-zinc-600 transition-all hover:text-zinc-300"
                    style={{
                      background: "rgba(255,255,255,0.03)",
                      border: "1px solid rgba(255,255,255,0.07)",
                    }}
                  >
                    Ask AI
                  </button>
                </div>
              </div>
            )}

            {!activeStep.completed && (
              <button
                type="button"
                onClick={() => markStepComplete(activeStep.id)}
                disabled={
                  (activeStep.activities.length > 0 && !allActivitiesAnswered) ||
                  markingComplete === activeStep.id
                }
                className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {markingComplete === activeStep.id
                  ? "Saving…"
                  : activeStep.activities.length > 0 && !allActivitiesAnswered
                    ? `Answer all ${activeStep.activities.length} activities to continue`
                    : "Mark Step as Complete →"}
              </button>
            )}

            {activeStep.completed && (
              <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 py-4 text-center text-sm text-emerald-400">
                ✓ Step completed
              </div>
            )}
          </div>
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-zinc-600">
            Select a step from the sidebar.
          </div>
        )}
      </div>
    </div>
  );
}
