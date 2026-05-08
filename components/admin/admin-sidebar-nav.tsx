"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const NAV_ITEMS = [
  { href: "/admin", label: "Dashboard", icon: "⬛" },
  { href: "/admin/users", label: "Users", icon: "👥" },
  { href: "/admin/access-requests", label: "Access Requests", icon: "🔑" },
  { href: "/admin/processes", label: "Processes", icon: "📋" },
  { href: "/admin/documents", label: "Documents", icon: "📄" },
  { href: "/admin/assignments", label: "Assignments", icon: "🎯" },
];

export function AdminSidebarNav() {
  const pathname = usePathname();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/auth/login";
  }

  return (
    <div className="flex h-full flex-col">
      <div className="px-4 pb-4 pt-6">
        <p className="text-xs font-semibold uppercase tracking-widest text-orange-400">FlowLogix</p>
        <p className="mt-0.5 text-xs text-zinc-500">Admin Panel</p>
      </div>

      <nav className="flex-1 space-y-0.5 px-2">
        {NAV_ITEMS.map((item) => {
          const isActive =
            item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
                isActive
                  ? "bg-white/10 text-white"
                  : "text-zinc-400 hover:bg-white/5 hover:text-white"
              }`}
            >
              <span className="text-base leading-none">{item.icon}</span>
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="p-4">
        <button
          onClick={handleLogout}
          disabled={loggingOut}
          className="w-full rounded-lg px-3 py-2 text-left text-sm text-zinc-500 transition-colors hover:bg-white/5 hover:text-rose-400 disabled:opacity-50"
        >
          {loggingOut ? "Signing out…" : "Sign out"}
        </button>
      </div>
    </div>
  );
}
