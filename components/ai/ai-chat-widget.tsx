"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAiChat } from "./ai-chat-context";

type ChatMessage = {
  id: number;
  role: "USER" | "ASSISTANT";
  content: string;
  createdAt: string;
};

type ModelStatus = {
  online: boolean;
  model: string;
};

function BrainIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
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
      <path d="M17.599 6.5a3 3 0 0 0 .399-1.375" />
      <path d="M6.003 5.125A3 3 0 0 0 6.401 6.5" />
      <path d="M3.477 10.896a4 4 0 0 1 .585-.396" />
      <path d="M19.938 10.5a4 4 0 0 1 .585.396" />
      <path d="M6 18a4 4 0 0 1-1.967-.516" />
      <path d="M19.967 17.484A4 4 0 0 1 18 18" />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg
      width={15}
      height={15}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="m22 2-7 20-4-9-9-4Z" />
      <path d="M22 2 11 13" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      width={14}
      height={14}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}

const COPILOT_ACTIONS = [
  { label: "Explain", prompt: "Explain this topic in simple terms." },
  { label: "Simplify", prompt: "Give me a simpler, clearer explanation." },
  { label: "Quiz me", prompt: "Create a short quiz to test my understanding." },
  { label: "Summarize", prompt: "Summarize the key points for me." },
];

export function AiChatWidget() {
  const aiChat = useAiChat();

  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [conversationId, setConversationId] = useState<number | null>(null);
  const [input, setInput] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [modelStatus, setModelStatus] = useState<ModelStatus>({ online: false, model: "llama3" });
  const [statusChecked, setStatusChecked] = useState(false);

  const isOpen = aiChat?.isOpen ?? false;
  const prefillMessage = aiChat?.prefillMessage ?? null;
  const clearPrefill = aiChat?.clearPrefill;

  const scrollToBottom = useCallback(() => {
    requestAnimationFrame(() => {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  useEffect(() => {
    if (!isOpen || !prefillMessage || !clearPrefill) return;
    setInput(prefillMessage);
    clearPrefill();
    const timer = setTimeout(() => textareaRef.current?.focus(), 320);
    return () => clearTimeout(timer);
  }, [isOpen, prefillMessage, clearPrefill]);

  const checkStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/workspace/ai/status");
      if (res.ok) {
        const data = (await res.json()) as ModelStatus;
        setModelStatus(data);
      }
    } catch {
      // keep last known status
    } finally {
      setStatusChecked(true);
    }
  }, []);

  useEffect(() => {
    void checkStatus();
    const interval = setInterval(() => void checkStatus(), 30000);
    return () => clearInterval(interval);
  }, [checkStatus]);

  if (!aiChat) return null;

  const { openChat, closeChat } = aiChat;

  async function sendMessage(msgOverride?: string) {
    const trimmed = (msgOverride ?? input).trim();
    if (!trimmed || chatBusy) return;

    setChatBusy(true);
    setChatError(null);
    if (!msgOverride) setInput("");

    const tempId = -Date.now();
    const optimistic: ChatMessage = {
      id: tempId,
      role: "USER",
      content: trimmed,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimistic]);

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 30000);
      const res = await fetch("/api/workspace/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          message: trimmed,
          conversationId: conversationId ?? undefined,
        }),
      }).finally(() => clearTimeout(timeout));

      const raw = (await res.json()) as {
        success?: boolean;
        messages?: ChatMessage[];
        conversationId?: number;
        message?: string;
      };

      if (!raw.success || !raw.messages) {
        setMessages((prev) => prev.filter((m) => m.id !== tempId));
        setChatError(raw.message ?? "Could not send message.");
        return;
      }

      if (typeof raw.conversationId === "number") {
        setConversationId(raw.conversationId);
      }
      setMessages(raw.messages);
    } catch (error) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      if (error instanceof Error && error.name === "AbortError") {
        setChatError("Request timed out. Try again.");
      } else {
        setChatError("Network error.");
      }
    } finally {
      setChatBusy(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void sendMessage();
    }
  }

  function startNewChat() {
    setMessages([]);
    setConversationId(null);
    setChatError(null);
    setInput("");
  }

  const modelLabel = modelStatus.model.replace(/:latest$/, "");

  return (
    <>
      {/* Floating trigger button */}
      <AnimatePresence>
        {!isOpen && (
          <motion.button
            key="fab"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 26 }}
            onClick={() => openChat()}
            className="fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full text-white"
            style={{
              background:
                "linear-gradient(135deg, rgba(6,182,212,0.85) 0%, rgba(37,99,235,0.85) 100%)",
              border: "1px solid rgba(6,182,212,0.40)",
              boxShadow:
                "0 8px 32px rgba(6,182,212,0.28), 0 2px 8px rgba(0,0,0,0.40), inset 0 1px 0 rgba(255,255,255,0.12)",
              backdropFilter: "blur(16px)",
              WebkitBackdropFilter: "blur(16px)",
            }}
            aria-label="Open AI training copilot"
          >
            <div className="relative">
              <BrainIcon size={20} />
              {statusChecked && (
                <span
                  className={`absolute -right-1 -top-1 block h-2.5 w-2.5 rounded-full border-2 ${
                    modelStatus.online
                      ? "animate-pulse border-slate-900 bg-emerald-400"
                      : "border-slate-900 bg-rose-500"
                  }`}
                />
              )}
            </div>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Chat panel */}
      <AnimatePresence>
        {isOpen && (
          <>
            {/* Mobile backdrop */}
            <motion.div
              key="backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 sm:hidden"
              style={{ background: "rgba(0,0,0,0.60)" }}
              onClick={closeChat}
            />

            <motion.div
              key="panel"
              initial={{ x: "100%", opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: "100%", opacity: 0 }}
              transition={{ type: "spring", stiffness: 340, damping: 34 }}
              className="fixed bottom-0 right-0 top-0 z-50 flex w-full flex-col sm:bottom-5 sm:right-5 sm:top-auto sm:h-[min(820px,calc(100vh-2.5rem))] sm:w-[420px] sm:rounded-2xl"
              style={{
                background: "rgba(3,8,22,0.92)",
                backdropFilter: "blur(28px)",
                WebkitBackdropFilter: "blur(28px)",
                border: "1px solid rgba(255,255,255,0.09)",
                boxShadow:
                  "0 32px 80px rgba(0,0,0,0.60), 0 0 0 1px rgba(6,182,212,0.06), inset 0 1px 0 rgba(255,255,255,0.05)",
              }}
            >
              {/* Header */}
              <div
                className="flex shrink-0 items-center justify-between px-4 py-3"
                style={{
                  background: "rgba(0,15,40,0.55)",
                  borderBottom: "1px solid rgba(255,255,255,0.07)",
                }}
              >
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-cyan-400"
                    style={{
                      background: "rgba(6,182,212,0.10)",
                      border: "1px solid rgba(6,182,212,0.25)",
                    }}
                  >
                    <BrainIcon size={16} />
                  </div>
                  <div>
                    <p className="text-xs font-semibold leading-tight text-white">
                      Training Copilot
                    </p>
                    <div className="mt-0.5 flex items-center gap-1.5">
                      <span
                        className={`block h-1.5 w-1.5 rounded-full ${
                          modelStatus.online
                            ? "animate-pulse bg-emerald-400"
                            : "bg-rose-500"
                        }`}
                      />
                      <span className="text-[10px] text-zinc-500">
                        {modelStatus.online ? "Online" : "Offline"} ·{" "}
                        {modelLabel}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeChat}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:text-white"
                  style={{ border: "1px solid rgba(255,255,255,0.08)" }}
                  aria-label="Close AI chat"
                >
                  <CloseIcon />
                </button>
              </div>

              {/* Messages area */}
              <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
                <AnimatePresence initial={false}>
                  {messages.length === 0 ? (
                    <motion.div
                      key="empty"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex flex-col items-center py-10 text-center"
                    >
                      <div
                        className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl text-cyan-400"
                        style={{
                          background: "rgba(6,182,212,0.07)",
                          border: "1px solid rgba(6,182,212,0.18)",
                        }}
                      >
                        <BrainIcon size={24} />
                      </div>
                      <p className="text-sm font-medium text-zinc-300">
                        Your Training Copilot
                      </p>
                      <p className="mt-2 max-w-[260px] text-xs leading-relaxed text-zinc-600">
                        Ask me to explain steps, quiz you, simplify concepts,
                        or help with any learning question.
                      </p>

                      {/* Quick action chips */}
                      <div className="mt-6 flex flex-wrap justify-center gap-2">
                        {COPILOT_ACTIONS.map((a) => (
                          <button
                            key={a.label}
                            type="button"
                            onClick={() => void sendMessage(a.prompt)}
                            disabled={chatBusy}
                            className="rounded-full px-3 py-1.5 text-xs text-zinc-400 transition-all disabled:opacity-40"
                            style={{
                              background: "rgba(255,255,255,0.04)",
                              border: "1px solid rgba(255,255,255,0.10)",
                            }}
                            onMouseEnter={(e) => {
                              (e.currentTarget as HTMLButtonElement).style.borderColor =
                                "rgba(6,182,212,0.35)";
                              (e.currentTarget as HTMLButtonElement).style.color =
                                "rgb(103,232,249)";
                            }}
                            onMouseLeave={(e) => {
                              (e.currentTarget as HTMLButtonElement).style.borderColor =
                                "rgba(255,255,255,0.10)";
                              (e.currentTarget as HTMLButtonElement).style.color =
                                "rgb(161,161,170)";
                            }}
                          >
                            {a.label}
                          </button>
                        ))}
                      </div>
                    </motion.div>
                  ) : (
                    messages.map((m) => (
                      <motion.div
                        key={m.id}
                        layout
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className={`flex ${m.role === "USER" ? "justify-end" : "justify-start"}`}
                      >
                        <div
                          className="max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed"
                          style={
                            m.role === "USER"
                              ? {
                                  borderRadius: "16px 16px 4px 16px",
                                  background: "rgba(6,182,212,0.12)",
                                  border: "1px solid rgba(6,182,212,0.22)",
                                  color: "rgb(224,242,254)",
                                }
                              : {
                                  borderRadius: "16px 16px 16px 4px",
                                  background: "rgba(255,255,255,0.04)",
                                  border: "1px solid rgba(255,255,255,0.08)",
                                  color: "rgb(212,212,216)",
                                }
                          }
                        >
                          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider opacity-40">
                            {m.role === "USER" ? "You" : "AI"}
                          </p>
                          <p className="whitespace-pre-wrap">{m.content}</p>
                        </div>
                      </motion.div>
                    ))
                  )}

                  {chatBusy && (
                    <motion.div
                      key="typing"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="flex justify-start"
                    >
                      <div
                        className="rounded-2xl px-4 py-3"
                        style={{
                          borderRadius: "16px 16px 16px 4px",
                          background: "rgba(255,255,255,0.04)",
                          border: "1px solid rgba(255,255,255,0.08)",
                        }}
                      >
                        <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-600">
                          AI
                        </p>
                        <div className="flex items-center gap-1">
                          {[0, 1, 2].map((i) => (
                            <motion.span
                              key={i}
                              className="block h-1.5 w-1.5 rounded-full bg-cyan-500"
                              animate={{
                                opacity: [0.3, 1, 0.3],
                                scale: [0.8, 1.1, 0.8],
                              }}
                              transition={{
                                duration: 1.2,
                                repeat: Infinity,
                                delay: i * 0.18,
                              }}
                            />
                          ))}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
                <div ref={bottomRef} />
              </div>

              {/* Error display */}
              {chatError && (
                <p className="shrink-0 px-4 pb-2 text-xs text-rose-400">
                  {chatError}
                </p>
              )}

              {/* Contextual quick actions (shown after first message) */}
              {messages.length > 0 && !chatBusy && (
                <div
                  className="shrink-0 flex gap-1.5 overflow-x-auto px-4 pb-2"
                  style={{ scrollbarWidth: "none" }}
                >
                  {COPILOT_ACTIONS.map((a) => (
                    <button
                      key={a.label}
                      type="button"
                      onClick={() => void sendMessage(a.prompt)}
                      className="shrink-0 rounded-full px-3 py-1 text-xs text-zinc-600 transition-all hover:text-cyan-400"
                      style={{
                        background: "rgba(255,255,255,0.03)",
                        border: "1px solid rgba(255,255,255,0.07)",
                      }}
                    >
                      {a.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={startNewChat}
                    className="shrink-0 rounded-full px-3 py-1 text-xs text-zinc-700 transition-all hover:text-zinc-400"
                    style={{
                      background: "rgba(255,255,255,0.02)",
                      border: "1px solid rgba(255,255,255,0.06)",
                    }}
                  >
                    New chat
                  </button>
                </div>
              )}

              {/* Input area */}
              <div
                className="shrink-0 p-3"
                style={{ borderTop: "1px solid rgba(255,255,255,0.07)" }}
              >
                <div className="flex items-end gap-2">
                  <textarea
                    ref={textareaRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Ask about this module… (Enter to send, Shift+Enter for newline)"
                    disabled={chatBusy}
                    rows={2}
                    className="flex-1 resize-none rounded-xl px-3 py-2.5 text-sm text-white outline-none placeholder:text-zinc-600 transition-colors disabled:opacity-60"
                    style={{
                      background: "rgba(255,255,255,0.05)",
                      border: "1px solid rgba(255,255,255,0.10)",
                      maxHeight: "120px",
                    }}
                    onFocus={(e) => {
                      e.currentTarget.style.borderColor = "rgba(6,182,212,0.35)";
                      e.currentTarget.style.background = "rgba(255,255,255,0.07)";
                    }}
                    onBlur={(e) => {
                      e.currentTarget.style.borderColor = "rgba(255,255,255,0.10)";
                      e.currentTarget.style.background = "rgba(255,255,255,0.05)";
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => void sendMessage()}
                    disabled={chatBusy || !input.trim()}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-cyan-400 transition-all disabled:opacity-40"
                    style={{
                      background: "rgba(6,182,212,0.10)",
                      border: "1px solid rgba(6,182,212,0.28)",
                    }}
                    aria-label="Send"
                  >
                    {chatBusy ? (
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-cyan-500/30 border-t-cyan-400" />
                    ) : (
                      <SendIcon />
                    )}
                  </button>
                </div>
                <p className="mt-1.5 text-center text-[10px] text-zinc-700">
                  Local model · No data leaves your network
                </p>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
