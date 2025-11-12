"use client";
import { useState, useEffect, useRef } from "react";
import { supabase } from "../lib/supabase-client";
import { useRouter } from "next/navigation";

import {
  Bars3Icon,
  XMarkIcon,
  ChevronDownIcon,
} from "@heroicons/react/24/outline";

type Message = { role: "user" | "assistant"; content: string };
type Session = { id: string; title: string; created_at: string; model: string };

const MODELS = [
  // === FREE: CODER MODELS (TOP) ===

  {
    id: "meta-llama/llama-4-maverick:free",
    name: "Llama 4 Maverick (Free)August 2024",
  },
  {
    id: "deepseek/deepseek-chat-v3.1:free",
    name: "DeepSeek V3.1 (Free)July 2024",
  },
  { id: "deepseek/deepseek-coder-v2", name: "DeepSeek Coder V2July 2024" },
  {
    id: "deepseek/deepseek-r1-distill-qwen-7b",
    name: "DeepSeek R1 Distill Qwen 7BJuly 2024",
  },
  {
    id: "qwen/qwen3-coder-480b-a35b-07-25",
    name: "Qwen3 Coder 480BAugust 2024",
  },

  // === FREE: GENERAL AI MODELS ===
  { id: "deepseek/deepseek-r1:free", name: "DeepSeek R1 (Free)July 2024" },
  {
    id: "deepseek/deepseek-v3-base:free",
    name: "DeepSeek V3 Base (Free)July 2024",
  },
  {
    id: "qwen/qwen2.5-vl-3b-instruct:free",
    name: "Qwen 2.5 VL 3B (Free)June 2024",
  },
  { id: "meta-llama/llama-3.1-8b-instruct", name: "Llama 3.1 8BDecember 2023" },
  { id: "mistralai/mistral-7b-instruct", name: "Mistral 7BDecember 2023" },
  {
    id: "meta-llama/llama-4-maverick:free",
    name: "Llama 4 Maverick (Free)August 2024",
  },
  {
    id: "google/gemini-2.5-pro-exp-03-25:free",
    name: "Gemini 2.5 Pro (Free)January 2025",
  },
  {
    id: "mistralai/mistral-small-3.1-24b-instruct:free",
    name: "Mistral Small 3.1 (Free)October 2023",
  },
  {
    id: "nvidia/llama-3.1-nemotron-nano-8b-v1:free",
    name: "Nemotron Nano 8B (Free)December 2023",
  },

  // === PAID MODELS (BOTTOM) ===
  { id: "openai/gpt-4o-mini", name: "GPT-4o Mini (Fast & Cheap)October 2023" },
  { id: "x-ai/grok-4-fast", name: "Grok 4 FastNovember 2024" },
  { id: "x-ai/grok-code-fast-1", name: "Grok Code FastNovember 2024" },
  { id: "x-ai/grok-beta", name: "Grok BetaOctober 2024" },
  { id: "anthropic/claude-3-haiku", name: "Claude 3 Haiku (Fast)August 2023" },
  { id: "google/gemini-flash-1.5", name: "Gemini 1.5 FlashMay 2024" },
  { id: "qwen/qwen3-32b", name: "Qwen3 32BAugust 2024" },
];

/* const MODELS = [
    { id: "deepseek/deepseek-chat-v3.1:free", name: "DeepSeek V3.1 (Free)" },
  { id: "openai/gpt-4o-mini", name: "GPT-4o Mini (Fast & Cheap)" },
  { id: "x-ai/grok-4-fast", name: "Grok 4 Fast" },
  { id: "x-ai/grok-code-fast-1", name: "Grok Code Fast" },
  { id: "x-ai/grok-beta", name: "Grok Beta" },
//  { id: "deepseek/deepseek-chat-v3.1:free", name: "DeepSeek V3.1 (Free)" },
  { id: "deepseek/deepseek-r1:free", name: "DeepSeek R1 (Free)" },
  { id: "deepseek/deepseek-v3-base:free", name: "DeepSeek V3 Base (Free)" },
  { id: "deepseek/deepseek-coder-v2", name: "DeepSeek Coder V2" },
  {
    id: "deepseek/deepseek-r1-distill-qwen-7b",
    name: "DeepSeek R1 Distill Qwen 7B",
  },
  { id: "qwen/qwen3-coder-480b-a35b-07-25", name: "Qwen3 Coder 480B" },
  { id: "qwen/qwen2.5-vl-3b-instruct:free", name: "Qwen 2.5 VL 3B (Free)" },
  { id: "qwen/qwen3-32b", name: "Qwen3 32B" },
  { id: "anthropic/claude-3-haiku", name: "Claude 3 Haiku (Fast)" },
  { id: "google/gemini-flash-1.5", name: "Gemini 1.5 Flash" },
  { id: "meta-llama/llama-3.1-8b-instruct", name: "Llama 3.1 8B" },
  { id: "mistralai/mistral-7b-instruct", name: "Mistral 7B" },
  { id: "meta-llama/llama-4-maverick:free", name: "Llama 4 Maverick (Free)" },
  { id: "google/gemini-2.5-pro-exp-03-25:free", name: "Gemini 2.5 Pro (Free)" },
  {
    id: "mistralai/mistral-small-3.1-24b-instruct:free",
    name: "Mistral Small 3.1 (Free)",
  },
  {
    id: "nvidia/llama-3.1-nemotron-nano-8b-v1:free",
    name: "Nemotron Nano 8B (Free)",
  },
]; */

export default function Chat() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [currentSession, setCurrentSession] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [instructions, setInstructions] = useState("");
  const [editing, setEditing] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [modelOpen, setModelOpen] = useState(false);
  const router = useRouter();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Load messages for a session
  const loadMessages = async (sessionId: string, userId: string) => {
    const { data } = await supabase
      .from("messages")
      .select("role, content")
      .eq("session_id", sessionId)
      .eq("user_id", userId)
      .order("created_at", { ascending: true });
    setMessages(data || []);
    setSidebarOpen(false);
  };

  // Load sessions & instructions
  useEffect(() => {
    const load = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) return router.push("/login");

      const { data: sess } = await supabase
        .from("chat_sessions")
        .select("id, title, created_at, model")
        .eq("user_id", session.user.id)
        .order("created_at", { ascending: false });

      const { data: inst } = await supabase
        .from("instructions")
        .select("content")
        .eq("user_id", session.user.id)
        .single();

      setSessions(sess || []);
      setInstructions(
        inst?.content || "You are a pair programming AI. Simplify."
      );

      if (sess && sess.length > 0) {
        const latest = sess[0];
        setCurrentSession(latest.id);
        loadMessages(latest.id, session.user.id);
      }
    };
    load();
  }, [router]);

  // Auto-scroll only if near bottom
  useEffect(() => {
    const ref = messagesEndRef.current;
    if (!ref) return;
    const threshold = 150;
    const rect = ref.getBoundingClientRect();
    if (rect.top < window.innerHeight + threshold) {
      ref.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  // Create new chat
  const newChat = async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const { data: newSess } = await supabase
      .from("chat_sessions")
      .insert({
        user_id: session!.user.id,
        title: "New Chat",
        model: "meta-llama/llama-4-maverick:free",
      })
      .select()
      .single();

    setSessions((s) => [newSess, ...s]);
    setCurrentSession(newSess.id);
    setMessages([]);
    setSidebarOpen(false);
  };

  // Change model
  const changeModel = async (modelId: string) => {
    if (!currentSession) return;
    await supabase
      .from("chat_sessions")
      .update({ model: modelId })
      .eq("id", currentSession);
    setSessions((s) =>
      s.map((ss) => (ss.id === currentSession ? { ...ss, model: modelId } : ss))
    );
    setModelOpen(false);
  };

  const currentModel =
    sessions.find((s) => s.id === currentSession)?.model ||
    "meta-llama/llama-4-maverick:free";
  const currentModelName =
    MODELS.find((m) => m.id === currentModel)?.name ||
    "Llama 4 Maverick (Free)";

  // Send message
  const send = async () => {
    if (!input.trim() || loading || !currentSession) return;
    setLoading(true);
    const userMsg = input;
    setInput("");

    const {
      data: { session },
    } = await supabase.auth.getSession();

    // Save user message with session_id
    await supabase.from("messages").insert({
      user_id: session!.user.id,
      session_id: currentSession,
      role: "user",
      content: userMsg,
    });

    setMessages((m) => [...m, { role: "user", content: userMsg }]);

    // Call API
    const res = await fetch("/api/chat", {
      method: "POST",
      body: JSON.stringify({
        message: userMsg,
        userId: session?.user.id,
        sessionId: currentSession,
      }),
      headers: { "Content-Type": "application/json" },
    });
    const { reply } = await res.json();

    // Save assistant reply
    await supabase.from("messages").insert({
      user_id: session!.user.id,
      session_id: currentSession,
      role: "assistant",
      content: reply,
    });

    // Auto-title on first message
    if (messages.length === 0) {
      const title = userMsg.slice(0, 40) + (userMsg.length > 40 ? "..." : "");
      await supabase
        .from("chat_sessions")
        .update({ title })
        .eq("id", currentSession);
      setSessions((s) =>
        s.map((ss) => (ss.id === currentSession ? { ...ss, title } : ss))
      );
    }

    setMessages((m) => [...m, { role: "assistant", content: reply }]);
    setLoading(false);
  };

  // Delete chat + all messages
  const deleteChat = async (sessionId: string) => {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    // Delete messages first
    await supabase
      .from("messages")
      .delete()
      .eq("session_id", sessionId)
      .eq("user_id", session?.user.id);

    // Then delete session
    await supabase
      .from("chat_sessions")
      .delete()
      .eq("id", sessionId)
      .eq("user_id", session?.user.id);

    setSessions((s) => s.filter((s) => s.id !== sessionId));
    if (currentSession === sessionId) {
      setCurrentSession(null);
      setMessages([]);
    }
  };

  return (
    <div className="flex h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-black text-gray-900 dark:text-white">
      {/* Mobile Menu */}
      <button
        onClick={() => setSidebarOpen(!sidebarOpen)}
        className="lg:hidden fixed top-4 left-4 z-50 p-2 bg-white dark:bg-gray-800 rounded-lg shadow-lg"
      >
        {/*  {sidebarOpen ? <MdClose size={10} /> : <Menu size={10} />} */}

        {/*   {sidebarOpen ? <X size={24} /> : <Menu size={24} />} */}
        {sidebarOpen ? (
          <XMarkIcon className="h-6 w-6" />
        ) : (
          <Bars3Icon className="h-6 w-6" />
        )}
      </button>

      {/* Sidebar & Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <div
        className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 transform ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        } lg:translate-x-0 transition-transform duration-300 flex flex-col`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 border-b">
          <button
            onClick={newChat}
            className="w-full px-4 py-2 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-xl font-medium text-sm"
          >
            + New Chat
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {sessions.map((s) => (
            <div key={s.id} className="group flex items-center justify-between">
              <button
                onClick={async () => {
                  setCurrentSession(s.id);
                  const { data } = await supabase.auth.getSession();
                  loadMessages(s.id, data.session?.user.id || "");
                }}
                className={`flex-1 text-left p-2 rounded-lg text-sm truncate ${
                  currentSession === s.id
                    ? "bg-purple-100 dark:bg-purple-900"
                    : "hover:bg-gray-100 dark:hover:bg-gray-700"
                }`}
              >
                {s.title}
              </button>

              <button
                onClick={() => deleteChat(s.id)}
                className="opacity-0 group-hover:opacity-100 ml-2 text-red-500 text-xl"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Main */}
      <div className="flex-1 flex flex-col">
        <header className="border-b bg-white dark:bg-gray-800 p-4 flex items-center">
          <h1 className="text-xl font-semibold mx-auto">Blumbini</h1>
          <div className="flex gap-2 items-center">
            <div className="relative">
              <button
                onClick={() => setModelOpen(!modelOpen)}
                className="flex items-center gap-1 px-3 py-1 text-sm border rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
              >
                {currentModelName} <ChevronDownIcon className="h-4 w-4" />
              </button>
              {modelOpen && (
                <div className="absolute right-0 mt-1 w-48 bg-white dark:bg-gray-800 border rounded-lg shadow-lg z-50">
                  {MODELS.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => changeModel(m.id)}
                      className={`w-full text-left px-3 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 ${
                        currentModel === m.id
                          ? "bg-purple-100 dark:bg-purple-900"
                          : ""
                      }`}
                    >
                      {m.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button
              onClick={() => setEditing(!editing)}
              className="px-3 py-1 text-sm border rounded-lg"
            >
              {editing ? "Cancel" : "Edit AI"}
            </button>
          </div>
        </header>

        {/* Edit Instructions */}
        {editing && (
          <div className="p-4 bg-white dark:bg-gray-800 border-b">
            <textarea
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              className="w-full p-3 border rounded-lg dark:bg-gray-700 dark:text-white text-sm"
              rows={3}
              placeholder="Enter instructions..."
            />
            <button
              onClick={async () => {
                const {
                  data: { session },
                } = await supabase.auth.getSession();
                await supabase
                  .from("instructions")
                  .upsert({ user_id: session?.user.id, content: instructions });
                setEditing(false);
              }}
              className="mt-2 px-4 py-1 bg-green-600 text-white text-sm rounded-lg"
            >
              Save
            </button>
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {messages.length === 0 ? (
            <p className="text-center text-gray-500">Start coding.</p>
          ) : (
            messages.map((m, i) => (
              <div
                key={i}
                className={
                  m.role === "user" ? "flex justify-end" : "flex justify-center"
                }
              >
                {m.role === "user" ? (
                  <div className="max-w-2xl w-full md:w-4/5 bg-blue-600 text-white p-4 rounded-2xl shadow-sm">
                    {m.content}
                  </div>
                ) : (
                  <div className="max-w-2xl w-full md:w-4/5 bg-gradient-to-r from-purple-500 to-pink-500 text-white p-5 rounded-2xl shadow-lg font-medium">
                    {m.content}
                  </div>
                )}
              </div>
            ))
          )}
          {loading && (
            <div className="flex justify-center">
              <div className="bg-gray-200 dark:bg-gray-700 px-6 py-3 rounded-full text-sm">
                Thinking...
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div className="p-4 bg-white dark:bg-gray-800 border-t">
          <div className="max-w-4xl mx-auto flex gap-2">
            <textarea
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                e.target.style.height = "auto";
                e.target.style.height = e.target.scrollHeight + "px";
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
              placeholder="Ask about code..."
              className="flex-1 p-4 border rounded-xl bg-gray-50 dark:bg-gray-700 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 resize-none min-h-12"
              rows={1}
              style={{ overflow: "hidden" }}
            />
            <button
              onClick={send}
              disabled={loading || !currentSession}
              className="px-6 py-4 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-xl font-medium disabled:opacity-50"
            >
              Send
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
