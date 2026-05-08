"use client";

import type { ReactNode } from "react";
import { AiChatProvider } from "./ai-chat-context";
import { AiChatWidget } from "./ai-chat-widget";

export function LearningAiShell({ children }: { children: ReactNode }) {
  return (
    <AiChatProvider>
      {children}
      <AiChatWidget />
    </AiChatProvider>
  );
}
