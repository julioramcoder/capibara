"use client";

import { motion } from "framer-motion";
import { useAiChat } from "./ai-chat-context";

export function AiCopilotCallout() {
  const aiChat = useAiChat();
  if (!aiChat) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.3, duration: 0.35 }}
      className="mb-8 flex items-center justify-between rounded-2xl px-5 py-4"
      style={{
        background: "rgba(6,182,212,0.05)",
        border: "1px solid rgba(6,182,212,0.14)",
        backdropFilter: "blur(12px)",
        WebkitBackdropFilter: "blur(12px)",
      }}
    >
      <div className="flex items-center gap-3">
        <div
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-cyan-400"
          style={{
            background: "rgba(6,182,212,0.10)",
            border: "1px solid rgba(6,182,212,0.22)",
          }}
        >
          <svg
            width={16}
            height={16}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z" />
            <path d="M12 5a3 3 0 1 1 5.997.125 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588A4 4 0 1 1 12 18Z" />
            <path d="M15 13a4.5 4.5 0 0 1-3-4 4.5 4.5 0 0 1-3 4" />
          </svg>
        </div>
        <div>
          <p className="text-xs font-semibold text-zinc-200">Training Copilot · Local AI</p>
          <p className="text-xs text-zinc-600">
            Ask me to explain a concept, quiz you, or help with any step.
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => aiChat.openChat()}
        className="shrink-0 rounded-xl px-4 py-2 text-xs font-medium text-cyan-300 transition-all hover:text-white"
        style={{
          background: "rgba(6,182,212,0.10)",
          border: "1px solid rgba(6,182,212,0.25)",
        }}
      >
        Open Copilot
      </button>
    </motion.div>
  );
}
