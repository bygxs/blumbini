"use client";
import { useState } from "react";
import { supabase } from "../lib/supabase-client";

type Message = { 
  role: "user" | "assistant"; 
  content: string 
};

type Session = {
  id: string;
  title: string;
  created_at: string;
  model: string;
  personality: string;
};

export function useChatEngine() {
  const [isGenerating, setIsGenerating] = useState(false);
  const [abortController, setAbortController] = useState<AbortController | null>(null);

  const sendMessage = async ({
    input,
    currentSession,
    effectiveModel,
    effectivePersonality,
    onSessionCreated,
    onMessagesUpdate,
    setSessions
  }: {
    input: string;
    currentSession: string | null;
    effectiveModel: string;
    effectivePersonality: string;
    onSessionCreated: (sessionId: string) => void;
    onMessagesUpdate: (updater: (messages: Message[]) => Message[]) => void;
    setSessions: (updater: (sessions: Session[]) => Session[]) => void;
  }) => {
    if (!input.trim() || isGenerating) return;

    const userMsg = input.trim();
    setIsGenerating(true);

    const { data: authData } = await supabase.auth.getSession();
    if (!authData?.session?.user?.id) {
      setIsGenerating(false);
      return;
    }

    const userId = authData.session.user.id;
    let sessionId = currentSession;

    if (!sessionId) {
      const { data: newSess, error } = await supabase
        .from("chat_sessions")
        .insert({
          user_id: userId,
          title: userMsg.slice(0, 40) + (userMsg.length > 40 ? "..." : ""),
          model: effectiveModel,
          personality: effectivePersonality,
        })
        .select()
        .single();

      if (error || !newSess) {
        console.error("Failed to create session:", error);
        setIsGenerating(false);
        return;
      }

      sessionId = newSess.id;
      if (sessionId) {
        onSessionCreated(sessionId);
      }
      setSessions((s: Session[]) => [newSess, ...s]);
    }

    // Save user message
    await supabase.from("messages").insert({
      user_id: userId,
      session_id: sessionId,
      role: "user",
      content: userMsg,
    });
    
    onMessagesUpdate((m: Message[]) => [...m, { role: "user", content: userMsg }]);

    const controller = new AbortController();
    setAbortController(controller);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        body: JSON.stringify({
          message: userMsg,
          userId: userId,
          sessionId,
          personality: effectivePersonality,
          model: effectiveModel,
        }),
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
      });

      if (!res.ok) throw new Error("API failed");

      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      let assistantMessage = "";

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value);
          const lines = chunk.split("\n");

          for (const line of lines) {
            if (line.startsWith("data: ") && line !== "data: [DONE]") {
              try {
                const data = JSON.parse(line.slice(6));
                if (data.text) {
                  assistantMessage += data.text;
                  // Update UI in real-time
                  onMessagesUpdate((m: Message[]) => {
                    const lastMsg = m[m.length - 1];
                    if (lastMsg?.role === "assistant") {
                      return [
                        ...m.slice(0, -1),
                        { role: "assistant", content: assistantMessage },
                      ];
                    } else {
                      return [
                        ...m,
                        { role: "assistant", content: assistantMessage },
                      ];
                    }
                  });
                }
              } catch {}
            }
          }
        }
      }

      // Save final message
      await supabase.from("messages").insert({
        user_id: userId,
        session_id: sessionId,
        role: "assistant",
        content: assistantMessage,
      });
    } catch (err: any) {
      if (err.name !== "AbortError") {
        console.error("Chat error:", err);
        onMessagesUpdate((m: Message[]) => [...m, { role: "assistant", content: "Error." }]);
      }
    } finally {
      setIsGenerating(false);
      setAbortController(null);
    }
  };

  const stopGeneration = () => {
    abortController?.abort();
    setIsGenerating(false);
  };

  return {
    isGenerating,
    sendMessage,
    stopGeneration
  };
}