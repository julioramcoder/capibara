"use client";

import { useCallback, useRef, useState } from "react";

type Doc = {
  id: number;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  status: string;
  uploadedAt: string;
  uploadedBy: { id: number; name: string | null; email: string };
};

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function statusBadge(status: string) {
  if (status === "READY") return <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs text-emerald-400">Ready</span>;
  if (status === "PROCESSING") return <span className="rounded-full bg-blue-500/10 px-2 py-0.5 text-xs text-blue-400">Processing…</span>;
  if (status === "ERROR") return <span className="rounded-full bg-rose-500/10 px-2 py-0.5 text-xs text-rose-400">Error</span>;
  return <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-xs text-amber-400">Uploaded — pending AI processing</span>;
}

export function DocumentsClient({ initialDocs }: { initialDocs: Doc[] }) {
  const [docs, setDocs] = useState<Doc[]>(initialDocs);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function uploadFile(file: File) {
    setError("");
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/documents", { method: "POST", body: fd });
      const data = await res.json();
      if (!data.success) { setError(data.message ?? "Upload failed."); return; }
      // Reload list
      const listRes = await fetch("/api/admin/documents");
      const listData = await listRes.json();
      if (listData.success) setDocs(listData.documents);
    } catch {
      setError("Network error.");
    } finally {
      setUploading(false);
    }
  }

  function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) uploadFile(file);
    e.target.value = "";
  }

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) uploadFile(file);
  }, []);

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Documents</h1>
          <p className="mt-1 text-sm text-zinc-400">Upload PDF, DOCX, or TXT for AI processing</p>
        </div>
      </div>

      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        className={`mb-6 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed py-10 transition-colors ${
          dragging ? "border-cyan-500 bg-cyan-500/5" : "border-white/10 hover:border-white/20"
        }`}
        style={{ background: dragging ? undefined : "rgba(4,10,28,0.30)", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)" }}
      >
        <input ref={inputRef} type="file" accept=".pdf,.docx,.doc,.txt" className="hidden" onChange={onFileChange} />
        <p className="text-3xl">📄</p>
        {uploading ? (
          <p className="mt-3 text-sm text-zinc-400">Uploading…</p>
        ) : (
          <>
            <p className="mt-3 text-sm text-white">Drop a file here or click to browse</p>
            <p className="mt-1 text-xs text-zinc-500">PDF, DOCX, TXT — max 20 MB</p>
          </>
        )}
      </div>

      {error && (
        <p className="mb-4 rounded-lg border border-rose-500/20 bg-rose-500/10 px-4 py-2 text-sm text-rose-400">
          {error}
        </p>
      )}

      <div
        className="overflow-hidden rounded-xl border border-white/[0.07]"
        style={{ background: "rgba(4,10,28,0.30)", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)" }}
      >
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/5 text-left text-xs uppercase tracking-widest text-zinc-500">
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Size</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Uploaded</th>
              <th className="px-4 py-3">By</th>
            </tr>
          </thead>
          <tbody>
            {docs.map((d) => (
              <tr key={d.id} className="border-b border-white/5 last:border-0">
                <td className="px-4 py-3 font-medium text-white">{d.originalName}</td>
                <td className="px-4 py-3 text-xs text-zinc-500">{d.mimeType || "—"}</td>
                <td className="px-4 py-3 text-xs text-zinc-400">{formatBytes(d.sizeBytes)}</td>
                <td className="px-4 py-3">{statusBadge(d.status)}</td>
                <td className="px-4 py-3 text-xs text-zinc-400">
                  {new Date(d.uploadedAt).toLocaleString()}
                </td>
                <td className="px-4 py-3 text-xs text-zinc-400">{d.uploadedBy.name ?? d.uploadedBy.email}</td>
              </tr>
            ))}
            {docs.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-sm text-zinc-500">
                  No documents uploaded yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
