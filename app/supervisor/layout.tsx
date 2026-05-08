import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { clearSessionCookie, getCurrentSession } from "@/lib/auth";

export default async function SupervisorLayout({ children }: { children: ReactNode }) {
  const session = await getCurrentSession();
  if (!session) {
    await clearSessionCookie();
    redirect("/auth/login");
  }
  if (session.platformRole !== "SUPERVISOR" && session.platformRole !== "ADMIN") {
    redirect("/auth/login");
  }

  return (
    <div className="landing-root flex min-h-screen bg-zinc-950">
      <aside className="flex w-56 shrink-0 flex-col border-r border-white/8 bg-black/60">
        <div className="px-4 pb-4 pt-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-blue-400">FlowLogix</p>
          <p className="mt-0.5 text-xs text-zinc-500">Supervisor Panel</p>
        </div>
        <nav className="flex-1 px-2">
          <Link
            href="/supervisor"
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-white bg-white/10"
          >
            <span>📊</span> Team Progress
          </Link>
          {session.platformRole === "ADMIN" && (
            <Link
              href="/admin"
              className="mt-1 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-zinc-400 hover:bg-white/5 hover:text-white"
            >
              <span>⬛</span> Admin Panel
            </Link>
          )}
        </nav>
        <div className="p-4">
          <form action="/api/auth/logout" method="POST">
            <button className="w-full rounded-lg px-3 py-2 text-left text-sm text-zinc-500 hover:text-rose-400">
              Sign out
            </button>
          </form>
        </div>
      </aside>
      <main className="flex-1 overflow-auto">{children}</main>
    </div>
  );
}
