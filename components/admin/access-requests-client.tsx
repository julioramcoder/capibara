"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";

type ReviewedBy = { id: number; name: string | null; email: string } | null;
type LearningProcess = { id: number; title: string; slug: string } | null;

type AccessRequest = {
  id: number;
  name: string;
  email: string;
  message: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  platformRole: string | null;
  trainingRole: string | null;
  rejectionNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
  reviewedBy: ReviewedBy;
  learningProcess: LearningProcess;
};

type Process = { id: number; slug: string; title: string; trainingRole: string };

type Props = {
  requests: AccessRequest[];
  processes: Process[];
};

const PLATFORM_ROLES = ["EMPLOYEE", "SUPERVISOR", "ADMIN"];
const TRAINING_ROLES = [
  "SUPERVISOR_PEDIDOS",
  "AUXILIAR_INVENTARIO",
  "COORDINADOR_RUTAS",
  "COMPRADOR_PROVEEDORES",
  "ANALISTA_KPIS",
];

const STATUS_COLORS: Record<string, string> = {
  PENDING: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
  APPROVED: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  REJECTED: "bg-rose-500/10 text-rose-400 border-rose-500/20",
};

type Tab = "ALL" | "PENDING" | "APPROVED" | "REJECTED";

export function AccessRequestsClient({ requests: initial, processes }: Props) {
  const router = useRouter();
  const [requests, setRequests] = useState(initial);
  const [tab, setTab] = useState<Tab>("PENDING");

  const [approveTarget, setApproveTarget] = useState<AccessRequest | null>(null);
  const [rejectTarget, setRejectTarget] = useState<AccessRequest | null>(null);

  const filtered =
    tab === "ALL" ? requests : requests.filter((r) => r.status === tab);

  const pendingCount = requests.filter((r) => r.status === "PENDING").length;

  function refresh() {
    router.refresh();
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Access Requests</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Review and approve or reject user access requests.
          </p>
        </div>
        {pendingCount > 0 && (
          <span className="rounded-full bg-yellow-500/10 px-3 py-1 text-sm font-medium text-yellow-400 border border-yellow-500/20">
            {pendingCount} pending
          </span>
        )}
      </div>

      {/* Tabs */}
      <div className="mb-4 flex gap-1 rounded-lg border border-white/10 bg-zinc-900/50 p-1 w-fit">
        {(["ALL", "PENDING", "APPROVED", "REJECTED"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-md px-4 py-1.5 text-xs font-medium transition-colors ${
              tab === t
                ? "bg-white/10 text-white"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            {t === "ALL" ? `All (${requests.length})` : `${t.charAt(0) + t.slice(1).toLowerCase()} (${requests.filter((r) => r.status === t).length})`}
          </button>
        ))}
      </div>

      {/* Table */}
      <div
        className="overflow-hidden rounded-xl border border-white/[0.08]"
        style={{ background: "rgba(4,10,28,0.30)", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)" }}
      >
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/5 text-left text-xs uppercase tracking-widest text-zinc-500">
              <th className="px-4 py-3">Applicant</th>
              <th className="px-4 py-3">Message</th>
              <th className="px-4 py-3">Requested</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Reviewed By</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((req) => (
              <tr key={req.id} className="border-b border-white/5 last:border-0">
                <td className="px-4 py-3">
                  <p className="font-medium text-white">{req.name}</p>
                  <p className="text-xs text-zinc-500">{req.email}</p>
                </td>
                <td className="px-4 py-3 max-w-xs">
                  <p className="truncate text-xs text-zinc-400">{req.message || "—"}</p>
                  {req.status === "REJECTED" && req.rejectionNote && (
                    <p className="mt-0.5 truncate text-xs text-rose-400">
                      Note: {req.rejectionNote}
                    </p>
                  )}
                  {req.status === "APPROVED" && (
                    <p className="mt-0.5 text-xs text-zinc-500">
                      {req.platformRole}
                      {req.trainingRole ? ` · ${req.trainingRole}` : ""}
                      {req.learningProcess ? ` · ${req.learningProcess.title}` : ""}
                    </p>
                  )}
                </td>
                <td className="px-4 py-3 text-xs text-zinc-500">
                  {new Date(req.createdAt).toLocaleDateString()}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full border px-2 py-0.5 text-xs ${STATUS_COLORS[req.status]}`}
                  >
                    {req.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-zinc-500">
                  {req.reviewedBy ? (
                    <span>{req.reviewedBy.name ?? req.reviewedBy.email}</span>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  {req.status === "PENDING" && (
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={() => setApproveTarget(req)}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500 transition-colors"
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => setRejectTarget(req)}
                        className="rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium text-rose-400 hover:bg-rose-500/10 transition-colors"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-sm text-zinc-500">
                  No {tab === "ALL" ? "" : tab.toLowerCase() + " "}requests.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {approveTarget && (
        <ApproveModal
          request={approveTarget}
          processes={processes}
          onClose={() => setApproveTarget(null)}
          onApproved={(updated) => {
            setRequests((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
            setApproveTarget(null);
            refresh();
          }}
        />
      )}

      {rejectTarget && (
        <RejectModal
          request={rejectTarget}
          onClose={() => setRejectTarget(null)}
          onRejected={(updated) => {
            setRequests((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
            setRejectTarget(null);
            refresh();
          }}
        />
      )}
    </div>
  );
}

// ─── Approve Modal ────────────────────────────────────────────────────────────

function ApproveModal({
  request,
  processes,
  onClose,
  onApproved,
}: {
  request: AccessRequest;
  processes: Process[];
  onClose: () => void;
  onApproved: (updated: AccessRequest) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    platformRole: "EMPLOYEE",
    trainingRole: "",
    learningProcessId: "",
    password: "",
  });

  function set(field: string, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/access-requests/${request.id}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          platformRole: form.platformRole,
          trainingRole: form.trainingRole || undefined,
          learningProcessId: form.learningProcessId ? Number(form.learningProcessId) : undefined,
          password: form.password,
        }),
      });
      const data = await res.json();
      if (!data.success) {
        setError(data.message ?? "Failed to approve request.");
        return;
      }
      onApproved({
        ...request,
        status: "APPROVED",
        platformRole: form.platformRole,
        trainingRole: form.trainingRole || null,
        reviewedAt: new Date().toISOString(),
      });
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div
        className="w-full max-w-md rounded-2xl border border-white/[0.10] p-6"
        style={{ background: "rgba(2,6,20,0.72)", backdropFilter: "blur(24px)", WebkitBackdropFilter: "blur(24px)" }}
      >
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-white">Approve Request</h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              {request.name} · {request.email}
            </p>
          </div>
          <button onClick={onClose} className="text-zinc-500 hover:text-white">✕</button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs text-zinc-400">Platform Role</label>
            <select
              className="w-full rounded-lg border border-white/10 bg-zinc-800 px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
              value={form.platformRole}
              onChange={(e) => set("platformRole", e.target.value)}
            >
              {PLATFORM_ROLES.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>

          {form.platformRole !== "ADMIN" && (
            <>
              <div>
                <label className="mb-1 block text-xs text-zinc-400">Training Role</label>
                <select
                  className="w-full rounded-lg border border-white/10 bg-zinc-800 px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
                  value={form.trainingRole}
                  onChange={(e) => set("trainingRole", e.target.value)}
                >
                  <option value="">— None —</option>
                  {TRAINING_ROLES.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs text-zinc-400">Learning Process</label>
                <select
                  className="w-full rounded-lg border border-white/10 bg-zinc-800 px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
                  value={form.learningProcessId}
                  onChange={(e) => set("learningProcessId", e.target.value)}
                >
                  <option value="">— None —</option>
                  {processes.map((p) => (
                    <option key={p.id} value={p.id}>{p.title}</option>
                  ))}
                </select>
              </div>
            </>
          )}

          <div>
            <label className="mb-1 block text-xs text-zinc-400">Temporary Password</label>
            <input
              type="password"
              className="w-full rounded-lg border border-white/10 bg-zinc-800 px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
              value={form.password}
              onChange={(e) => set("password", e.target.value)}
              required
              minLength={8}
              placeholder="Min. 8 characters"
            />
          </div>

          {error && <p className="text-xs text-rose-400">{error}</p>}

          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-lg border border-white/10 py-2 text-sm text-zinc-400 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 rounded-lg bg-emerald-600 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {loading ? "Approving…" : "Approve & Create User"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Reject Modal ─────────────────────────────────────────────────────────────

function RejectModal({
  request,
  onClose,
  onRejected,
}: {
  request: AccessRequest;
  onClose: () => void;
  onRejected: (updated: AccessRequest) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/access-requests/${request.id}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: note || undefined }),
      });
      const data = await res.json();
      if (!data.success) {
        setError(data.message ?? "Failed to reject request.");
        return;
      }
      onRejected({
        ...request,
        status: "REJECTED",
        rejectionNote: note || null,
        reviewedAt: new Date().toISOString(),
      });
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div
        className="w-full max-w-md rounded-2xl border border-white/[0.10] p-6"
        style={{ background: "rgba(2,6,20,0.72)", backdropFilter: "blur(24px)", WebkitBackdropFilter: "blur(24px)" }}
      >
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-white">Reject Request</h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              {request.name} · {request.email}
            </p>
          </div>
          <button onClick={onClose} className="text-zinc-500 hover:text-white">✕</button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs text-zinc-400">
              Rejection Note <span className="text-zinc-600">(optional)</span>
            </label>
            <textarea
              className="w-full rounded-lg border border-white/10 bg-zinc-800 px-3 py-2 text-sm text-white outline-none focus:border-rose-500 resize-none"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Reason for rejection…"
            />
          </div>

          {error && <p className="text-xs text-rose-400">{error}</p>}

          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-lg border border-white/10 py-2 text-sm text-zinc-400 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 rounded-lg bg-rose-600 py-2 text-sm font-medium text-white hover:bg-rose-500 disabled:opacity-50"
            >
              {loading ? "Rejecting…" : "Reject Request"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
