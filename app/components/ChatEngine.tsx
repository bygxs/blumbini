"use client";
import { useEffect } from "react";
import { supabase } from "../lib/supabase-client";

interface ChatEngineProps {
  sessionId: string | null;
  userId: string | null;
  messages: unknown[];
  onSessionCreated?: (sessionId: string) => void;
}

export default function ChatEngine({ 
  sessionId, 
  userId, 
  messages, 
  onSessionCreated 
}: ChatEngineProps) {
  
  // Auto-summarize logic
  useEffect(() => {
    const handleUnload = () => {
      if (messages.length > 3 && sessionId && userId) {
        const summaryData = {
          sessionId: sessionId,
          userId: userId,
          messages: messages,
        };
        navigator.sendBeacon("/api/summarize", JSON.stringify(summaryData));
      }
    };

    // Periodic summary every 10 messages
    if (messages.length > 0 && messages.length % 10 === 0 && sessionId && userId) {
      fetch("/api/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: sessionId,
          userId: userId,
          messages: messages,
        }),
      });
    }

    window.addEventListener("beforeunload", handleUnload);
    return () => window.removeEventListener("beforeunload", handleUnload);
  }, [messages, sessionId, userId]);

  // This is a logic-only component - no UI
  return null;
}