"use client";

import { useState } from "react";
import type { FormEvent } from "react";

type Process = { id: number; slug: string; title: string; trainingRole: string };

type CreateUserModalProps = {
  processes: Process[];
  onCreated: () => void;
};

const PLATFORM_ROLES = ["EMPLOYEE", "SUPERVISOR", "ADMIN"];
const TRAINING_ROLES = [
  "SUPERVISOR_PEDIDOS",
  "AUXILIAR_INVENTARIO",
  "COORDINADOR_RUTAS",
  "COMPRADOR_PROVEEDORES",
  "ANALISTA_KPIS",
];

export function CreateUserModal({ processes, onCreated }: CreateUserModalProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    platformRole: "EMPLOYEE",
    trainingRole: "",
    assignedProcessId: "",
  });

  function set(field: string, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          password: form.password,
          platformRole: form.platformRole,
          trainingRole: form.trainingRole || undefined,
          assignedProcessId: form.assignedProcessId ? Number(form.assignedProcessId) : undefined,
        }),
      });
      const data = await res.json();
      if (!data.success) { setError(data.message ?? "Error creating user."); return; }
      setOpen(false);
      setForm({ name: "", email: "", password: "", platformRole: "EMPLOYEE", trainingRole: "", assignedProcessId: "" });
      onCreated();
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="rounded-lg bg-orange-500 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-orange-400"
      >
        + Create User
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-zinc-900 p-6">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">Create User</h2>
              <button onClick={() => setOpen(false)} className="text-zinc-500 hover:text-white">✕</button>
            </div>
            <form onSubmit={onSubmit} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs text-zinc-400">Full Name</label>
                <input
                  className="w-full rounded-lg border border-white/10 bg-zinc-800 px-3 py-2 text-sm text-white outline-none focus:border-orange-500"
                  value={form.name} onChange={(e) => set("name", e.target.value)} required />
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-400">Email</label>
                <input
                  type="email"
                  className="w-full rounded-lg border border-white/10 bg-zinc-800 px-3 py-2 text-sm text-white outline-none focus:border-orange-500"
                  value={form.email} onChange={(e) => set("email", e.target.value)} required />
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-400">Password</label>
                <input
                  type="password"
                  className="w-full rounded-lg border border-white/10 bg-zinc-800 px-3 py-2 text-sm text-white outline-none focus:border-orange-500"
                  value={form.password} onChange={(e) => set("password", e.target.value)} required minLength={8} />
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-400">Platform Role</label>
                <select
                  className="w-full rounded-lg border border-white/10 bg-zinc-800 px-3 py-2 text-sm text-white outline-none focus:border-orange-500"
                  value={form.platformRole} onChange={(e) => set("platformRole", e.target.value)}>
                  {PLATFORM_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
              {form.platformRole === "EMPLOYEE" && (
                <>
                  <div>
                    <label className="mb-1 block text-xs text-zinc-400">Training Role</label>
                    <select
                      className="w-full rounded-lg border border-white/10 bg-zinc-800 px-3 py-2 text-sm text-white outline-none focus:border-orange-500"
                      value={form.trainingRole} onChange={(e) => set("trainingRole", e.target.value)}>
                      <option value="">— None —</option>
                      {TRAINING_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-zinc-400">Assign Learning Process</label>
                    <select
                      className="w-full rounded-lg border border-white/10 bg-zinc-800 px-3 py-2 text-sm text-white outline-none focus:border-orange-500"
                      value={form.assignedProcessId} onChange={(e) => set("assignedProcessId", e.target.value)}>
                      <option value="">— None —</option>
                      {processes.map((p) => (
                        <option key={p.id} value={p.id}>{p.title}</option>
                      ))}
                    </select>
                  </div>
                </>
              )}
              {error && <p className="text-xs text-rose-400">{error}</p>}
              <div className="flex gap-3 pt-1">
                <button type="button" onClick={() => setOpen(false)}
                  className="flex-1 rounded-lg border border-white/10 py-2 text-sm text-zinc-400 hover:text-white">
                  Cancel
                </button>
                <button type="submit" disabled={loading}
                  className="flex-1 rounded-lg bg-orange-500 py-2 text-sm font-medium text-white hover:bg-orange-400 disabled:opacity-50">
                  {loading ? "Creating…" : "Create User"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
