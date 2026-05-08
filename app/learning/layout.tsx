import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { clearSessionCookie, getCurrentSession } from "@/lib/auth";
import { NeuralBackground } from "@/components/ui/neural-background";
import { LearningAiShell } from "@/components/ai/learning-ai-shell";

export default async function LearningLayout({ children }: { children: ReactNode }) {
  const session = await getCurrentSession();
  if (!session) {
    await clearSessionCookie();
    redirect("/auth/login");
  }

  return (
    <div className="relative min-h-screen">
      {/* Neural background */}
      <div className="fixed inset-0 z-0">
        <NeuralBackground variant="learning" />
      </div>

      {/* Depth overlay */}
      <div
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            "radial-gradient(ellipse 80% 50% at 50% 0%, rgba(0,40,100,0.08) 0%, rgba(1,10,20,0.28) 75%)",
        }}
      />

      {/* Sticky header */}
      <header
        className="sticky top-0 z-30 flex items-center justify-between border-b border-white/[0.06] px-6 py-3.5"
        style={{
          background: "rgba(1,8,20,0.50)",
          backdropFilter: "blur(16px)",
          WebkitBackdropFilter: "blur(16px)",
        }}
      >
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <div className="h-1.5 w-1.5 animate-pulse rounded-full bg-cyan-400" />
            <Link href="/learning" className="text-sm font-semibold tracking-wide text-white">
              FlowLogyx
            </Link>
          </div>
          <nav className="flex items-center gap-4 text-xs text-zinc-500">
            <Link href="/learning" className="transition-colors hover:text-zinc-200">
              Training Hub
            </Link>
          </nav>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-xs text-zinc-600">{session.email}</span>
          <form action="/api/auth/logout" method="POST">
            <button className="text-xs text-zinc-600 transition-colors hover:text-rose-400">
              Sign out
            </button>
          </form>
        </div>
      </header>

      {/* Page content sits above neural */}
      <div className="relative z-10">
        <LearningAiShell>{children}</LearningAiShell>
      </div>
    </div>
  );
}
