"use client";
import { useState, useEffect, useRef } from "react";
import { supabase } from "../lib/supabase-client";
import { useRouter } from "next/navigation";
import { Menu, X } from "lucide-react";

type Message = { role: "user" | "assistant"; content: string };
type Session = { id: string; title: string; created_at: string };

export default function Chat() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [currentSession, setCurrentSession] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [instructions, setInstructions] = useState("");
  const [editing, setEditing] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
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
        .select("id, title, created_at")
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
        setCurrentSession(sess[0].id);
        loadMessages(sess[0].id);
      }
    };
    load();
  }, [router]);

  const loadMessages = async (sessionId: string) => {
    const { data } = await supabase
      .from("messages")
      .select("role, content")
      .eq("session_id", sessionId)
      .order("created_at", { ascending: true });
    setMessages(data || []);
    setSidebarOpen(false); // Close on mobile
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const newChat = async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const { data: newSess } = await supabase
      .from("chat_sessions")
      .insert({ user_id: session!.user.id, title: "New Chat" })
      .select()
      .single();

    setSessions((s) => [newSess, ...s]);
    setCurrentSession(newSess.id);
    setMessages([]);
    setSidebarOpen(false);
  };

  const deleteChat = async (id: string) => {
    await supabase.from("chat_sessions").delete().eq("id", id);
    await supabase.from("messages").delete().eq("session_id", id);
    setSessions((s) => s.filter((ss) => ss.id !== id));
    if (currentSession === id) {
      const next = sessions.find((s) => s.id !== id);
      setCurrentSession(next?.id || null);
      if (next) loadMessages(next.id);
      else setMessages([]);
    }
  };

  const updateTitle = async (sessionId: string, title: string) => {
    await supabase.from("chat_sessions").update({ title }).eq("id", sessionId);
    setSessions((s) =>
      s.map((ss) => (ss.id === sessionId ? { ...ss, title } : ss))
    );
  };

  const currentModel =
    sessions.find((s) => s.id === currentSession)?.model ||
    "openai/gpt-4o-mini";
  const currentModelName =
    MODELS.find((m) => m.id === currentModel)?.name || "GPT-4o Mini";

  // Send message
  const send = async () => {
    if (!input.trim() || loading || !currentSession) return;
    setLoading(true);
    const userMsg = input;
    setMessages((m) => [...m, { role: "user", content: userMsg }]);
    setInput("");

    const {
      data: { session },
    } = await supabase.auth.getSession();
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

    if (messages.length === 0) {
      const title = userMsg.slice(0, 40) + (userMsg.length > 40 ? "..." : "");
      updateTitle(currentSession, title);
    }

    setMessages((m) => [...m, { role: "assistant", content: reply }]);
    setLoading(false);
  };

  const saveInst = async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    await supabase
      .from("instructions")
      .upsert({ user_id: session?.user.id, content: instructions });
    setEditing(false);
  };

  return (
    <div className="flex h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-black text-gray-900 dark:text-white">
      {/* Mobile Menu Button */}
      <button
        onClick={() => setSidebarOpen(!sidebarOpen)}
        className="lg:hidden fixed top-4 left-4 z-50 p-2 bg-white dark:bg-gray-800 rounded-lg shadow-lg"
      >
        {sidebarOpen ? <X size={24} /> : <Menu size={24} />}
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
        } lg:translate-x-0 transition-transform duration-300 ease-in-out flex flex-col`}
      >
        <div className="p-4 border-b border-gray-200 dark:border-gray-700">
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
                onClick={() => {
                  setCurrentSession(s.id);
                  loadMessages(s.id);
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
                className="opacity-0 group-hover:opacity-100 ml-2 text-red-500 hover:text-red-700"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Main */}
      <div className="flex-1 flex flex-col">
        <header className="border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4 flex justify-between items-center">
          <h1 className="text-xl font-semibold ml-12 justify-center text-center">
            Blumbini
          </h1>
          <button
            onClick={() => setEditing(!editing)}
            className="px-3 py-1 text-sm border rounded-lg"
          >
            {editing ? "Cancel" : "Edit AI"}
          </button>
        </header>

        {editing && (
          <div className="p-4 bg-white dark:bg-gray-800 border-b">
            <textarea
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              className="w-full p-3 border rounded-lg dark:bg-gray-700 dark:text-white text-sm"
              rows={3}
              placeholder="Enter AI instructions here..."
              title="AI Instructions"
            />
            <button
              onClick={saveInst}
              className="mt-2 px-4 py-1 bg-green-600 text-white text-sm rounded-lg"
            >
              Save
            </button>
          </div>
        )}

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
