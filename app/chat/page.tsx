"use client";
import { useState, useEffect, useRef } from "react";
import { supabase } from "../lib/supabase-client";
import { useRouter } from "next/navigation";
import {
  ChevronLeftIcon,
  ChevronDownIcon,
  TrashIcon,
} from "@heroicons/react/24/outline";

import MessageBubble from "../components/chat/MessageBubble";

import AISettings from "../components/AISettings";
import Sidebar from "../components/Sidebar";
import ChatInput from "../components/ChatInput";


// Types
type Message = { role: "user" | "assistant"; content: string };
type Session = {
  id: string;
  title: string;
  created_at: string;
  model: string;
  personality: string;
};

// Model & Personality Options
const MODELS = [
  {
    id: "meta-llama/llama-4-maverick:free",
    name: "Llama4Free8/24",
  },
  {
    id: "deepseek/deepseek-chat-v3.1:free",
    name: "DeepSeek V3.1 (Free)July 2024",
  },
  { id: "deepseek/deepseek-coder-v2", name: "DeepSeek Coder V2July 2024" },
  // ... rest of your models
  { id: "openai/gpt-4o-mini", name: "GPT-4o Mini (Fast & Cheap)October 2023" },
  // ...
];

const PERSONALITIES = [
  {
    id: "guide",
    name: "Guide",
    prompt: "Short, no fluff, no nonsense. 1-3 sentences. Direct code answers.",
  },
  {
    id: "expert",
    name: "Expert",
    prompt:
      "Senior dev tone. Medium length (4-8 sentences). Explain why & best practices.",
  },
  {
    id: "mentor",
    name: "Mentor",
    prompt:
      "Teaching style. Step-by-step. Longer (8+ sentences). Help user learn.",
  },
  {
    id: "free",
    name: "Free",
    prompt: "Respond naturally. No length or style rules.",
  },
];

export default function Chat() {
  // State
  const [sessions, setSessions] = useState<Session[]>([]);
  const [currentSession, setCurrentSession] = useState<string | null>(null); // null = fresh chat
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [instructions, setInstructions] = useState("");
  const [editing, setEditing] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [modelOpen, setModelOpen] = useState(false);
  const [personalityOpen, setPersonalityOpen] = useState(false);
  const router = useRouter();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // CHANGE: Add new refs & state
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [abortController, setAbortController] =
    useState<AbortController | null>(null);

  // Add dropdown refs for click-outside detection
  const modelDropdownRef = useRef<HTMLDivElement>(null);
  const personalityDropdownRef = useRef<HTMLDivElement>(null);

  // Add this line with your other state declarations (around line 97)
  const [userId, setUserId] = useState<string | null>(null);

  // Add local state for AI model and personality selection
  const [localModel, setLocalModel] = useState(
    "meta-llama/llama-4-maverick:free"
  );
  const [localPersonality, setLocalPersonality] = useState("guide");

  // Load messages for a session
  const loadMessages = async (sessionId: string, userId: string) => {
    setMessages([]); // Clear messages first to prevent duplication
    const { data } = await supabase
      .from("messages")
      .select("role, content")
      .eq("session_id", sessionId)
      .eq("user_id", userId)
      .order("created_at", { ascending: true });
    setMessages(data || []);

    setTimeout(
      () => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }),
      0
    );

    setSidebarOpen(false);
  };

  // Auto-summarize on session end and periodically
  useEffect(() => {
    const handleUnload = () => {
      if (messages.length > 3 && currentSession && userId) {
        const summaryData = {
          sessionId: currentSession,
          userId: userId,
          messages: messages,
        };
        navigator.sendBeacon("/api/summarize", JSON.stringify(summaryData));
      }
    };

    // Periodic summary every 10 messages
    if (
      messages.length > 0 &&
      messages.length % 10 === 0 &&
      currentSession &&
      userId
    ) {
      fetch("/api/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: currentSession,
          userId: userId,
          messages: messages,
        }),
      });
    }

    window.addEventListener("beforeunload", handleUnload);
    return () => window.removeEventListener("beforeunload", handleUnload);
  }, [messages, currentSession, userId]);

  // Load ONLY sessions & instructions — NO auto-open last chat
  useEffect(() => {
    const load = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) return router.push("/login");

      // ADD THIS LINE:
      setUserId(session.user.id); // Store userId for auto-summarize

      const { data: sess } = await supabase
        .from("chat_sessions")
        .select("id, title, created_at, model, personality")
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
    };
    load();
  }, [router]);

  // Focus input on load
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Click-outside detection for dropdowns
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        modelDropdownRef.current &&
        !modelDropdownRef.current.contains(event.target as Node)
      ) {
        setModelOpen(false);
      }
      if (
        personalityDropdownRef.current &&
        !personalityDropdownRef.current.contains(event.target as Node)
      ) {
        setPersonalityOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // NEW: Start fresh chat — UI only
  const newChat = () => {
    setCurrentSession(null);
    setMessages([]);
    setSidebarOpen(false);
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  // Change model
  const changeModel = async (modelId: string) => {
    if (!currentSession) {
      setLocalModel(modelId);
      setModelOpen(false);
      return;
    }
    await supabase
      .from("chat_sessions")
      .update({ model: modelId })
      .eq("id", currentSession);
    setSessions((s) =>
      s.map((ss) => (ss.id === currentSession ? { ...ss, model: modelId } : ss))
    );
    setModelOpen(false);
  };

  // Change personality
  const changePersonality = async (personalityId: string) => {
    if (!currentSession) {
      setLocalPersonality(personalityId);
      setPersonalityOpen(false);
      return;
    }
    await supabase
      .from("chat_sessions")
      .update({ personality: personalityId })
      .eq("id", currentSession);
    setSessions((s) =>
      s.map((ss) =>
        ss.id === currentSession ? { ...ss, personality: personalityId } : ss
      )
    );
    setPersonalityOpen(false);
  };

  // Current values (fallback for new chat)
  const currentSessionData = sessions.find((s) => s.id === currentSession);
  const effectiveModel = currentSessionData?.model || localModel;
  const effectivePersonality =
    currentSessionData?.personality || localPersonality;

  const send = async () => {
    if (!input.trim() || isGenerating) return;

    const userMsg = input.trim();
    setInput("");
    setIsGenerating(true);

    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.user.id) return;

    let sessionId = currentSession;
    if (!sessionId) {
      const { data: newSess } = await supabase
        .from("chat_sessions")
        .insert({
          user_id: session.user.id,
          title: userMsg.slice(0, 40) + (userMsg.length > 40 ? "..." : ""),
          model: effectiveModel,
          personality: effectivePersonality,
        })
        .select()
        .single();
      sessionId = newSess.id;
      setCurrentSession(sessionId);
      setSessions((s) => [newSess, ...s]);
    }

    // Save user message
    await supabase.from("messages").insert({
      user_id: session.user.id,
      session_id: sessionId,
      role: "user",
      content: userMsg,
    });
    setMessages((m) => [...m, { role: "user", content: userMsg }]);

    const controller = new AbortController();
    setAbortController(controller);

    // STREAMING RESPONSE HANDLING
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        body: JSON.stringify({
          message: userMsg,
          userId: session.user.id,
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
                  setMessages((m) => {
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
        user_id: session.user.id,
        session_id: sessionId,
        role: "assistant",
        content: assistantMessage,
      });
    } catch (err: any) {
      if (err.name !== "AbortError") {
        console.error("Chat error:", err);
        setMessages((m) => [...m, { role: "assistant", content: "Error." }]);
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

  // Delete chat
  const deleteChat = async (sessionId: string) => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    await supabase
      .from("messages")
      .delete()
      .eq("session_id", sessionId)
      .eq("user_id", session?.user.id);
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
        className="lg:hidden fixed top-3 left-3 z-50 p-2 bg-white dark:bg-gray-800 rounded-lg shadow-lg hover:bg-gray-50 dark:hover:bg-gray-700"
        aria-label={sidebarOpen ? "Close sidebar" : "Open sidebar"}
      >
        <ChevronLeftIcon className="h-5 w-5" />
      </button>

      {/* Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}


    {/* Sidebar */}

      <Sidebar
        sessions={sessions}
        currentSession={currentSession}
        onNewChat={newChat}
        onSelectChat={async (sessionId, userId) => {
          setCurrentSession(sessionId);
          const { data } = await supabase.auth.getSession();
          loadMessages(sessionId, data.session?.user.id || "");
        }}
        onDeleteChat={deleteChat}
        onEditInstructions={() => setEditing(!editing)}
        onForceSummary={async () => {
          if (messages.length === 0 || !currentSession) return;
          const { data: { session } } = await supabase.auth.getSession();
          const res = await fetch("/api/summarize", {
            method: "POST",
            body: JSON.stringify({ sessionId: currentSession, userId: session?.user.id, messages }),
            headers: { "Content-Type": "application/json" },
          });
          const { summary } = await res.json();
          setMessages((m) => [
            ...m,
            {
              role: "assistant",
              content: summary ? `**Session Summary**\n\n${(summary.overview || "No overview available").slice(0, 200)}${summary.overview?.length > 200 ? "..." : ""}\n\n**Topics:** ${summary.topics?.slice(0, 3)?.join(", ") || "None"}\n\n**Messages:** ${summary.messageCount || 0}`
                : "**Session Summary**\n\nUnable to generate summary.",
            },
          ]);
        }}
        editing={editing}
      />
      {/* Sidebar */}


      {/* <div
        className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 transform ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        } lg:translate-x-0 transition-transform duration-300 flex flex-col`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 border-b">
          <button
            onClick={newChat}
            className="w-full px-4 py-2 bg-gray-800 dark:bg-gray-900 text-white rounded-xl font-medium text-sm hover:bg-gray-700 dark:hover:bg-gray-800"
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
                onClick={() => {
                  if (
                    window.confirm(
                      "Are you sure you want to permanently delete this chat? This action cannot be undone."
                    )
                  ) {
                    deleteChat(s.id);
                  }
                }}
                className="opacity-0 group-hover:opacity-100 ml-2 text-red-500"
                title="Permanently delete chat"
              >
                <TrashIcon className="h-5 w-5" />
              </button>
            </div>
          ))}
        </div>
        <div className="p-4 border-t space-y-2">
          <button
            onClick={() => setEditing(!editing)}
            className="w-full px-3 py-2 text-sm border rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
          >
            {editing ? "Cancel" : "Edit AI"}
          </button>
          <button
            onClick={async () => {
              if (messages.length === 0 || !currentSession) return;
              const {
                data: { session },
              } = await supabase.auth.getSession();
              const res = await fetch("/api/summarize", {
                method: "POST",
                body: JSON.stringify({
                  sessionId: currentSession,
                  userId: session?.user.id,
                  messages,
                }),
                headers: { "Content-Type": "application/json" },
              });
              const { summary } = await res.json();
              setMessages((m) => [
                ...m,
                {
                  role: "assistant",
                  content: summary
                    ? `**Session Summary**\n\n${(
                        summary.overview || "No overview available"
                      ).slice(0, 200)}${
                        summary.overview?.length > 200 ? "..." : ""
                      }\n\n**Topics:** ${
                        summary.topics?.slice(0, 3)?.join(", ") || "None"
                      }\n\n**Messages:** ${summary.messageCount || 0}`
                    : "**Session Summary**\n\nUnable to generate summary.",
                },
              ]);
            }}
            className="w-full px-3 py-2 bg-gray-800 dark:bg-gray-900 text-white rounded-lg font-medium hover:bg-gray-700 dark:hover:bg-gray-800"
          >
            Force Summary
          </button>
        </div>
      </div> */}

      {/* Main Chat */}
      <div className="flex-1 flex flex-col">

        
      <header className="border-b bg-white dark:bg-gray-800 p-4 flex items-center justify-center lg:justify-between sticky top-0 z-30">
  <div className="flex items-center gap-2 lg:gap-4">
    <h1 className="text-lg lg:text-xl font-semibold">Blumbini</h1>
    <AISettings
      selectedModel={effectiveModel}
      selectedPersonality={effectivePersonality}
      onModelChange={changeModel}
      onPersonalityChange={changePersonality}
    />
  </div>
</header>


{/*       
        <header className="border-b bg-white dark:bg-gray-800 p-4 flex items-center justify-center lg:justify-between sticky top-0 z-30">
          <div className="flex items-center gap-2 lg:gap-4">
            <h1 className="text-lg lg:text-xl font-semibold">Blumbini</h1>
            <div className="flex gap-2 lg:gap-2 items-center">
           
              <div className="relative" ref={modelDropdownRef}>
                <button
                  onClick={() => setModelOpen(!modelOpen)}
                  className="flex items-center gap-1 px-3 py-2 text-sm border rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 bg-white dark:bg-gray-800 shadow-sm"
                >
                  <span className="hidden sm:inline">Model</span>
                  <span className="sm:hidden">AI Models</span>
                  <ChevronDownIcon className="h-4 w-4" />
                </button>
                {modelOpen && (
                  <div className="absolute right-0 mt-1 w-56 bg-white dark:bg-gray-800 border rounded-lg shadow-lg z-50 max-h-60 overflow-y-auto">
                    {MODELS.map((m) => (
                      <button
                        key={m.id}
                        onClick={() => changeModel(m.id)}
                        className={`w-full text-left px-3 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 ${
                          effectiveModel === m.id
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

              
              <div className="relative" ref={personalityDropdownRef}>
                <button
                  onClick={() => setPersonalityOpen(!personalityOpen)}
                  className="flex items-center gap-1 px-3 py-2 text-sm border rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 bg-white dark:bg-gray-800 shadow-sm"
                >
                  <span className="font-semibold">
                    {PERSONALITIES.find((p) => p.id === effectivePersonality)
                      ?.name || "Personality"}
                  </span>
                  <ChevronDownIcon className="h-4 w-4" />
                </button>
                {personalityOpen && (
                  <div className="absolute right-0 mt-1 w-48 bg-white dark:bg-gray-800 border rounded-lg shadow-lg z-50">
                    {PERSONALITIES.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => changePersonality(p.id)}
                        className={`w-full text-left px-3 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 ${
                          effectivePersonality === p.id
                            ? "bg-purple-100 dark:bg-purple-900"
                            : ""
                        }`}
                      >
                        {p.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </header> */}

        {/* Edit Instructions */}
        {editing && (
          <div className="p-4 bg-white dark:bg-gray-800 border-b">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => {
                const value = e.target.value;
                setInput(value);
                e.target.style.height = "auto";
                e.target.style.height =
                  Math.min(e.target.scrollHeight, 120) + "px";
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
              placeholder="Ask about code..."
              className="flex-1 p-3 lg:p-4 border rounded-xl bg-gray-50 dark:bg-gray-700 text-sm focus:outline-none focus:ring-2 focus:ring-gray-500 resize-none min-h-12 max-h-32"
              rows={1}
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
              className="mt-2 px-4 py-1 bg-gray-800 dark:bg-gray-900 text-white text-sm rounded-lg hover:bg-gray-700 dark:hover:bg-gray-800"
            >
              Save
            </button>
          </div>
        )}

        {/* Messages */}

        <div
          ref={messagesContainerRef}
          className="flex-1 overflow-y-auto p-4 lg:p-6 space-y-4 lg:space-y-6 relative"
          onScroll={() => {
            const el = messagesContainerRef.current;
            if (!el) return;
            const isNearBottom =
              el.scrollHeight - el.scrollTop - el.clientHeight < 150;
            setShowScrollButton(!isNearBottom);
          }}
        >
          {messages.length === 0 ? (
            <p className="text-center text-gray-500 text-sm lg:text-base">
              Start coding.
            </p>
          ) : (
            messages.map((m, i) => (
              <MessageBubble
                key={i}
                message={m}
                sessionId={currentSession}
                userId={userId}
              />
            ))
          )}
          {isGenerating && (
            <div className="flex justify-start">
              <div className="bg-gray-200 dark:bg-gray-700 px-4 lg:px-6 py-2 lg:py-3 rounded-full text-xs lg:text-sm">
                Thinking...
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {showScrollButton && (
          <button
            onClick={() =>
              messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
            }
            className="fixed bottom-24 lg:bottom-28 right-4 lg:right-6 z-50 p-2 bg-white dark:bg-gray-800 rounded-full shadow-xl border border-gray-300 dark:border-gray-600 hover:scale-110 transition-transform"
            aria-label="Scroll to bottom"
          >
            <ChevronDownIcon className="h-4 w-4 lg:h-5 lg:w-5 text-gray-700 dark:text-gray-300" />
          </button>
        )}

        {/* Input */}
        <div className="p-3 lg:p-4 bg-white dark:bg-gray-800 border-t sticky bottom-0 z-30">
          <ChatInput
            value={input}
            onChange={setInput}
            onSend={send}
            isGenerating={isGenerating}
            onStopGeneration={stopGeneration}
            disabled={!input.trim() && !isGenerating}
          />
        </div>


        {/* Input */}
  {/*       <div className="p-3 lg:p-4 bg-white dark:bg-gray-800 border-t sticky bottom-0 z-30">
          <div className="max-w-4xl mx-auto flex gap-2">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => {
                const value = e.target.value;
                setInput(value);
                e.target.style.height = "auto";
                e.target.style.height =
                  Math.min(e.target.scrollHeight, 120) + "px";
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
              placeholder="Ask about code..."
              className="flex-1 p-3 lg:p-4 border rounded-xl bg-gray-50 dark:bg-gray-700 text-sm focus:outline-none focus:ring-2 focus:ring-gray-500 resize-none min-h-12 max-h-32"
              rows={1}
            />

            <button
              onClick={isGenerating ? stopGeneration : send}
              disabled={!input.trim() && !isGenerating}
              className="px-4 lg:px-6 py-3 lg:py-4 bg-gray-800 dark:bg-gray-900 hover:bg-gray-700 dark:hover:bg-gray-800 active:bg-gray-900 dark:active:bg-black text-white rounded-xl font-bold flex items-center gap-2 text-sm lg:text-base shadow-lg hover:shadow-xl transition-all duration-200"
            >
              {isGenerating ? "Stop" : "Send"}
            </button>
          </div>
        </div> */}



      </div>
    </div>
  );
}
