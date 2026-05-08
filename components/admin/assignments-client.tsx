"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Process = { id: number; slug: string; title: string; trainingRole: string };
type Assignment = { id: number; status: string; progress: number; assignedAt: string; process: { id: number; slug: string; title: string } };
type Employee = {
  id: number; name: string | null; email: string; trainingRole: string | null;
  trainingAssignments: Assignment[];
};

export function AssignmentsClient({ users, processes }: { users: Employee[]; processes: Process[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState<Employee | null>(null);
  const [processId, setProcessId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function assign() {
    if (!selected || !processId) return;
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/admin/assignments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: selected.id, processId: Number(processId) }),
      });
      const data = await res.json();
      if (!data.success) { setError(data.message ?? "Error."); return; }
      setSelected(null);
      setProcessId("");
      router.refresh();
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }

  async function unassign(userId: number, pid: number) {
    if (!confirm("Remove this assignment?")) return;
    await fetch("/api/admin/assignments", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, processId: pid }),
    });
    router.refresh();
  }

  const STATUS_COLORS: Record<string, string> = {
    NOT_STARTED: "bg-zinc-800 text-zinc-400",
    IN_PROGRESS: "bg-blue-500/10 text-blue-400",
    COMPLETED: "bg-emerald-500/10 text-emerald-400",
    BLOCKED: "bg-rose-500/10 text-rose-400",
  };

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">Assignments</h1>
        <p className="mt-1 text-sm text-zinc-400">Assign learning processes to employees</p>
      </div>

      <div
        className="overflow-hidden rounded-xl border border-white/[0.07]"
        style={{ background: "rgba(4,10,28,0.30)", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)" }}
      >
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/5 text-left text-xs uppercase tracking-widest text-zinc-500">
              <th className="px-4 py-3">Employee</th>
              <th className="px-4 py-3">Training Role</th>
              <th className="px-4 py-3">Assigned Process</th>
              <th className="px-4 py-3">Progress</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const a = u.trainingAssignments[0];
              return (
                <tr key={u.id} className="border-b border-white/5 last:border-0">
                  <td className="px-4 py-3">
                    <p className="font-medium text-white">{u.name ?? "—"}</p>
                    <p className="text-xs text-zinc-500">{u.email}</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-zinc-400">
                    {u.trainingRole?.replace(/_/g, " ") ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-xs text-zinc-300">
                    {a ? a.process.title : <span className="text-zinc-600">Not assigned</span>}
                  </td>
                  <td className="px-4 py-3">
                    {a ? (
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-white/[0.06]">
                          <div className="h-full bg-gradient-to-r from-cyan-500 to-blue-400" style={{ width: `${a.progress}%` }} />
                        </div>
                        <span className="text-xs text-zinc-400">{Math.round(a.progress)}%</span>
                      </div>
                    ) : "—"}
                  </td>
                  <td className="px-4 py-3">
                    {a ? (
                      <span className={`rounded-full px-2 py-0.5 text-xs ${STATUS_COLORS[a.status] ?? "bg-zinc-800 text-zinc-400"}`}>
                        {a.status.replace(/_/g, " ")}
                      </span>
                    ) : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => { setSelected(u); setProcessId(""); setError(""); }}
                        className="rounded bg-cyan-500/10 px-2 py-1 text-xs text-cyan-400 hover:bg-cyan-500/20"
                      >
                        {a ? "Reassign" : "Assign"}
                      </button>
                      {a && (
                        <button
                          onClick={() => unassign(u.id, a.process.id)}
                          className="rounded bg-rose-500/10 px-2 py-1 text-xs text-rose-400 hover:bg-rose-500/20"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {users.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-sm text-zinc-500">
                  No employees found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div
            className="w-full max-w-sm rounded-2xl border border-white/[0.10] p-6"
            style={{ background: "rgba(2,6,20,0.72)", backdropFilter: "blur(24px)", WebkitBackdropFilter: "blur(24px)" }}
          >
            <h2 className="mb-4 text-lg font-semibold text-white">Assign Process</h2>
            <p className="mb-4 text-sm text-zinc-400">
              Assigning to: <span className="text-white">{selected.name ?? selected.email}</span>
            </p>
            <select
              className="mb-4 w-full rounded-lg border border-white/10 bg-white/[0.06] px-3 py-2 text-sm text-white outline-none focus:border-cyan-500"
              value={processId}
              onChange={(e) => setProcessId(e.target.value)}
            >
              <option value="">— Select a process —</option>
              {processes.map((p) => (
                <option key={p.id} value={p.id}>{p.title}</option>
              ))}
            </select>
            {error && <p className="mb-3 text-xs text-rose-400">{error}</p>}
            <div className="flex gap-3">
              <button onClick={() => setSelected(null)}
                className="flex-1 rounded-lg border border-white/10 py-2 text-sm text-zinc-400 hover:text-white">
                Cancel
              </button>
              <button onClick={assign} disabled={!processId || loading}
                className="flex-1 rounded-lg bg-cyan-600 py-2 text-sm font-medium text-white hover:bg-cyan-500 disabled:opacity-50">
                {loading ? "Assigning…" : "Assign"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
