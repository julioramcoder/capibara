import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { clearSessionCookie, getCurrentSession } from "@/lib/auth";
import { AdminSidebarNav } from "@/components/admin/admin-sidebar-nav";
import { NeuralBackground } from "@/components/ui/neural-background";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const session = await getCurrentSession();
  if (!session) {
    await clearSessionCookie();
    redirect("/auth/login");
  }
  if (session.platformRole !== "ADMIN") {
    redirect("/auth/login");
  }

  return (
    <div className="relative flex min-h-screen">
      {/* Fixed neural background */}
      <div className="fixed inset-0 z-0">
        <NeuralBackground variant="admin" />
      </div>

      {/* Depth overlay — keep subtle so neural bg shows */}
      <div
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            "radial-gradient(ellipse 100% 60% at 60% 0%, rgba(0,30,90,0.12) 0%, rgba(1,8,18,0.28) 70%)",
        }}
      />

      {/* Sidebar */}
      <aside
        className="relative z-10 flex w-56 shrink-0 flex-col border-r border-white/[0.06]"
        style={{
          background: "rgba(0,4,14,0.44)",
          backdropFilter: "blur(18px)",
          WebkitBackdropFilter: "blur(18px)",
        }}
      >
        <AdminSidebarNav />
      </aside>

      {/* Main content */}
      <main className="relative z-10 flex-1 overflow-auto">{children}</main>
    </div>
  );
}
