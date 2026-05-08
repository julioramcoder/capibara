"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";

export default function RegisterPage() {
  const [form, setForm] = useState({ name: "", email: "", message: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  function set(field: string, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!data.success) {
        setError(data.message ?? "Something went wrong.");
        return;
      }
      setSubmitted(true);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      eyebrow="Request access"
      title={submitted ? "Request received" : "Join FlowLogix"}
      description={
        submitted
          ? "Your request has been sent to an administrator. You will receive your credentials once it is approved."
          : "Fill in your details below and an admin will review your request."
      }
      footer={
        <>
          Already have an account?{" "}
          <Link href="/auth/login" className="font-medium text-white underline">
            Sign in
          </Link>
        </>
      }
    >
      {submitted ? (
        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-6 py-5 text-sm text-emerald-400">
          Request submitted successfully. An admin will review and create your account.
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs text-zinc-400">Full Name</label>
            <input
              className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2.5 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-orange-500"
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="Your full name"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-zinc-400">Work Email</label>
            <input
              type="email"
              className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2.5 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-orange-500"
              value={form.email}
              onChange={(e) => set("email", e.target.value)}
              placeholder="you@company.com"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-zinc-400">
              Why do you need access? <span className="text-zinc-600">(optional)</span>
            </label>
            <textarea
              className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2.5 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-orange-500 resize-none"
              rows={3}
              value={form.message}
              onChange={(e) => set("message", e.target.value)}
              placeholder="Brief description of your role…"
            />
          </div>

          {error && <p className="text-xs text-rose-400">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-orange-500 py-2.5 text-sm font-medium text-white transition-colors hover:bg-orange-400 disabled:opacity-50"
          >
            {loading ? "Sending request…" : "Request Access"}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
