"use client";

import { useRouter } from "next/navigation";
import { CreateUserModal } from "./create-user-modal";

type Process = { id: number; slug: string; title: string; trainingRole: string };
type User = {
  id: number;
  name: string | null;
  email: string;
  platformRole: string;
  trainingRole: string | null;
  isActive: boolean;
  createdAt: string;
  trainingAssignments: { status: string; progress: number; process: { id: number; slug: string; title: string } }[];
};

export function UsersTableClient({ users, processes }: { users: User[]; processes: Process[] }) {
  const router = useRouter();

  function refresh() { router.refresh(); }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Users</h1>
          <p className="mt-1 text-sm text-zinc-400">{users.length} users in the platform</p>
        </div>
        <CreateUserModal processes={processes} onCreated={refresh} />
      </div>

      <div
        className="overflow-hidden rounded-xl border border-white/[0.07]"
        style={{ background: "rgba(4,10,28,0.30)", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)" }}
      >
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/5 text-left text-xs uppercase tracking-widest text-zinc-500">
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Platform Role</th>
              <th className="px-4 py-3">Training Role</th>
              <th className="px-4 py-3">Assignment</th>
              <th className="px-4 py-3">Progress</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const assignment = u.trainingAssignments[0];
              return (
                <tr key={u.id} className="border-b border-white/5 last:border-0 hover:bg-white/3">
                  <td className="px-4 py-3">
                    <p className="font-medium text-white">{u.name ?? "—"}</p>
                    <p className="text-xs text-zinc-500">{u.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      u.platformRole === "ADMIN" ? "bg-orange-500/20 text-orange-300"
                      : u.platformRole === "SUPERVISOR" ? "bg-blue-500/20 text-blue-300"
                      : "bg-zinc-800 text-zinc-300"
                    }`}>
                      {u.platformRole}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-zinc-400">
                    {u.trainingRole?.replace(/_/g, " ") ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-xs text-zinc-400">
                    {assignment ? assignment.process.title : "—"}
                  </td>
                  <td className="px-4 py-3">
                    {assignment ? (
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-20 overflow-hidden rounded-full bg-white/[0.06]">
                          <div
                            className="h-full bg-gradient-to-r from-cyan-500 to-blue-400 transition-all"
                            style={{ width: `${assignment.progress}%` }}
                          />
                        </div>
                        <span className="text-xs text-zinc-400">{Math.round(assignment.progress)}%</span>
                      </div>
                    ) : (
                      <span className="text-xs text-zinc-600">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs ${
                      u.isActive ? "bg-emerald-500/10 text-emerald-400" : "bg-zinc-800 text-zinc-500"
                    }`}>
                      {u.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                </tr>
              );
            })}
            {users.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-sm text-zinc-500">
                  No users yet. Create your first user.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
