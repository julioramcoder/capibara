"use client";

import type { ReactNode } from "react";
import { motion } from "framer-motion";
import dynamic from "next/dynamic";

const NeuralCanvas = dynamic(
  () => import("@/components/ui/neural-canvas").then((m) => ({ default: m.NeuralCanvas })),
  { ssr: false, loading: () => null },
);

type AuthShellProps = {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
  footer: ReactNode;
};

export function AuthShell({ eyebrow, title, description, children, footer }: AuthShellProps) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden p-4 sm:p-6">
      {/* Neural background */}
      <div className="absolute inset-0 z-0">
        <NeuralCanvas variant="auth" />
      </div>

      {/* Radial depth overlay */}
      <div
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          background:
            "radial-gradient(ellipse 90% 70% at 50% 50%, rgba(0,40,120,0.06) 0%, rgba(1,5,18,0.30) 100%)",
        }}
      />

      {/* Glass card */}
      <motion.div
        initial={{ opacity: 0, y: 28, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 w-full max-w-md"
      >
        <div
          className="rounded-2xl border border-white/[0.10] p-8 sm:p-10"
          style={{
            background: "rgba(2,6,20,0.52)",
            backdropFilter: "blur(18px)",
            WebkitBackdropFilter: "blur(18px)",
            boxShadow: "0 30px 90px rgba(0,0,0,0.65), 0 0 0 1px rgba(0,140,255,0.08) inset",
          }}
        >
          {/* Eyebrow */}
          <div className="mb-5 flex items-center gap-2">
            <div className="h-1 w-1 animate-pulse rounded-full bg-cyan-400" />
            <p className="text-xs uppercase tracking-[0.28em] text-cyan-400/70">{eyebrow}</p>
          </div>

          <h1 className="text-2xl font-semibold leading-tight text-white sm:text-3xl">{title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-zinc-400">{description}</p>

          <div className="mt-7">{children}</div>

          {footer && (
            <div className="mt-6 border-t border-white/[0.07] pt-5 text-sm text-zinc-500">
              {footer}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
