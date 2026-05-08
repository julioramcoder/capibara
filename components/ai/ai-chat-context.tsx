"use client";

import {
  createContext,
  useContext,
  useState,
  useCallback,
  useMemo,
  type ReactNode,
} from "react";

type AiChatContextValue = {
  isOpen: boolean;
  prefillMessage: string | null;
  openChat: (prefill?: string) => void;
  closeChat: () => void;
  clearPrefill: () => void;
};

const AiChatContext = createContext<AiChatContextValue | null>(null);

export function AiChatProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [prefillMessage, setPrefillMessage] = useState<string | null>(null);

  const openChat = useCallback((prefill?: string) => {
    if (prefill) setPrefillMessage(prefill);
    setIsOpen(true);
  }, []);

  const closeChat = useCallback(() => {
    setIsOpen(false);
  }, []);

  const clearPrefill = useCallback(() => {
    setPrefillMessage(null);
  }, []);

  const value = useMemo(
    () => ({ isOpen, prefillMessage, openChat, closeChat, clearPrefill }),
    [isOpen, prefillMessage, openChat, closeChat, clearPrefill]
  );

  return <AiChatContext.Provider value={value}>{children}</AiChatContext.Provider>;
}

export function useAiChat(): AiChatContextValue | null {
  return useContext(AiChatContext);
}
