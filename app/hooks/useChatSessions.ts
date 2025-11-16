"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../lib/supabase-client";

type Session = {
  id: string;
  title: string;
  created_at: string;
  model: string;
  personality: string;
};

export function useChatSessions() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [instructions, setInstructions] = useState("");
  const [userId, setUserId] = useState<string | null>(null);
  const router = useRouter();

  // Load sessions and instructions
  useEffect(() => {
    const load = async () => {
      const { data: authData } = await supabase.auth.getSession();
      if (!authData?.session?.user?.id) {
        router.push("/login");
        return;
      }

      setUserId(authData.session.user.id);

      const { data: sess } = await supabase
        .from("chat_sessions")
        .select("id, title, created_at, model, personality")
        .eq("user_id", authData.session.user.id)
        .order("created_at", { ascending: false });

      const { data: inst } = await supabase
        .from("instructions")
        .select("content")
        .eq("user_id", authData.session.user.id)
        .single();

      setSessions(sess || []);
      setInstructions(inst?.content || "You are a pair programming AI. Simplify.");
    };
    load();
  }, [router]);

  // Delete chat session
  const deleteChat = async (sessionId: string) => {
    const { data: authData } = await supabase.auth.getSession();
    if (!authData?.session?.user?.id) return sessionId;

    await supabase
      .from("messages")
      .delete()
      .eq("session_id", sessionId)
      .eq("user_id", authData.session.user.id);
    await supabase
      .from("chat_sessions")
      .delete()
      .eq("id", sessionId)
      .eq("user_id", authData.session.user.id);
    setSessions((s) => s.filter((s) => s.id !== sessionId));
    return sessionId;
  };

  return {
    sessions,
    setSessions,
    instructions,
    setInstructions,
    userId,
    deleteChat
  };
}