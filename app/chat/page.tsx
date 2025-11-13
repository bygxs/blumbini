"use client";
import { useState, useEffect, useRef } from "react";
import { supabase } from "../lib/supabase-client";
import { useRouter } from "next/navigation";
import {
  Bars3Icon,
  XMarkIcon,
  ChevronDownIcon,
} from "@heroicons/react/24/outline";

// CHANGE: Add these imports after existing Heroicons
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
//import vscDarkPlus from "react-syntax-highlighter/dist/esm/styles/prism";
import { dracula } from "react-syntax-highlighter/dist/esm/styles/prism";
import vscDarkPlus from "react-syntax-highlighter/dist/esm/styles/prism/vsc-dark-plus";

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
    name: "Llama 4 Maverick (Free)August 2024",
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
  const [abortController, setAbortController] = useState<AbortController | null>(null);

  // Add this line with your other state declarations (around line 97)
const [userId, setUserId] = useState<string | null>(null);


  // Load messages for a session
  const loadMessages = async (sessionId: string, userId: string) => {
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

  // Auto-summarize on tab close or session end
/*   useEffect(() => {
    const handleUnload = async () => {
      if (messages.length > 5 && currentSession) {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        await fetch("/api/summarize", {
          method: "POST",
          body: JSON.stringify({
            sessionId: currentSession,
            userId: session?.user.id,
            messages,
          }),
          headers: { "Content-Type": "application/json" },
        });
      }
    };

    window.addEventListener("beforeunload", handleUnload);
    return () => window.removeEventListener("beforeunload", handleUnload);
  }, [messages, currentSession]); */


// Replace your current beforeunload effect with this:
useEffect(() => {
  const handleUnload = () => {
    if (messages.length > 3 && currentSession && userId) {
      const summaryData = {
        sessionId: currentSession,
        userId: userId,
        messages: messages
      };
      
      navigator.sendBeacon('/api/summarize', JSON.stringify(summaryData));
    }
  };

  window.addEventListener('beforeunload', handleUnload);
  return () => window.removeEventListener('beforeunload', handleUnload);
}, [messages, currentSession, userId]);




  // Load ONLY sessions & instructions — NO auto-open last chat
/*   useEffect(() => {
    const load = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) return router.push("/login");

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

      // DO NOT auto-load last chat
      // Start fresh: currentSession = null, messages = []
    };
    load();
  }, [router]); */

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

  // Auto-scroll
/*   useEffect(() => {
    const ref = messagesEndRef.current;
    if (!ref) return;
    const threshold = 150;
    const rect = ref.getBoundingClientRect();
    if (rect.top < window.innerHeight + threshold) {
      ref.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]); */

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

  // Change personality
  const changePersonality = async (personalityId: string) => {
    if (!currentSession) return;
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
  const currentModel =
    currentSessionData?.model || "meta-llama/llama-4-maverick:free";
  const currentPersonality = currentSessionData?.personality || "guide";
  const currentModelName =
    MODELS.find((m) => m.id === currentModel)?.name ||
    "Llama 4 Maverick (Free)";
  const currentPersonalityName =
    PERSONALITIES.find((p) => p.id === currentPersonality)?.name || "Guide";

 /*  // SEND — Create session on first message
  const send = async () => {
    if (!input.trim() || loading) return;
    setLoading(true);
    const userMsg = input;
    setInput("");

    // === CRUDE RECALL COMMAND ===
    if (userMsg.startsWith("/recall ")) {
      const keyword = userMsg.slice(8).trim();
      const { data } = await supabase
        .from("summaries")
        .select("content")
        .ilike("content", `%${keyword}%`)
        .limit(3);

      const recall =
        data?.map((s) => JSON.stringify(s.content)).join("\n") ||
        "Nothing found.";
      setMessages((m) => [
        ...m,
        { role: "assistant", content: `Recall:\n${recall}` },
      ]);
      setLoading(false);
      return;
    }




    // === END RECALL ===

    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.user.id) return;

    let sessionId = currentSession;

    // FIRST MESSAGE → CREATE SESSION
    if (!sessionId) {
      const { data: newSess } = await supabase
        .from("chat_sessions")
        .insert({
          user_id: session.user.id,
          title: userMsg.slice(0, 40) + (userMsg.length > 40 ? "..." : ""),
          model: "meta-llama/llama-4-maverick:free",
          personality: "guide",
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

    // Call API
    const res = await fetch("/api/chat", {
      method: "POST",
      body: JSON.stringify({
        message: userMsg,
        userId: session.user.id,
        sessionId,
        personality: currentPersonality,
      }),
      headers: { "Content-Type": "application/json" },
    });
    const { reply } = await res.json();

    // Save reply
    await supabase.from("messages").insert({
      user_id: session.user.id,
      session_id: sessionId,
      role: "assistant",
      content: reply,
    });
    setMessages((m) => [...m, { role: "assistant", content: reply }]);
    setLoading(false);
  }; */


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
          model: currentModel,
          personality: currentPersonality,
        })
        .select()
        .single();
      sessionId = newSess.id;
      setCurrentSession(sessionId);
      setSessions((s) => [newSess, ...s]);
    }

    await supabase.from("messages").insert({
      user_id: session.user.id,
      session_id: sessionId,
      role: "user",
      content: userMsg,
    });
    setMessages((m) => [...m, { role: "user", content: userMsg }]);

    const controller = new AbortController();
    setAbortController(controller);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        body: JSON.stringify({
          message: userMsg,
          userId: session.user.id,
          sessionId,
          personality: currentPersonality,
          model: currentModel,
        }),
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
      });
      const { reply } = await res.json();

      await supabase.from("messages").insert({
        user_id: session.user.id,
        session_id: sessionId,
        role: "assistant",
        content: reply,
      });
      setMessages((m) => [...m, { role: "assistant", content: reply }]);
    } catch (err: any) {
      if (err.name !== "AbortError") {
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
        className="lg:hidden fixed top-4 left-4 z-50 p-2 bg-white dark:bg-gray-800 rounded-lg shadow-lg"
      >
        {sidebarOpen ? (
          <XMarkIcon className="h-6 w-6" />
        ) : (
          <Bars3Icon className="h-6 w-6" />
        )}
      </button>

      {/* Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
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

      {/* Main Chat */}
      <div className="flex-1 flex flex-col">
        <header className="border-b bg-white dark:bg-gray-800 p-4 flex items-center">
          <h1 className="text-xl font-semibold mx-auto">Blumbini</h1>
          <div className="flex gap-2 items-center">
            {/* Model */}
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

            {/* Personality */}
            <div className="relative">
              <button
                onClick={() => setPersonalityOpen(!personalityOpen)}
                className="flex items-center gap-1 px-3 py-1 text-sm border rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
              >
                {currentPersonalityName} <ChevronDownIcon className="h-4 w-4" />
              </button>
              {personalityOpen && (
                <div className="absolute right-0 mt-1 w-48 bg-white dark:bg-gray-800 border rounded-lg shadow-lg z-50">
                  {PERSONALITIES.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => changePersonality(p.id)}
                      className={`w-full text-left px-3 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 ${
                        currentPersonality === p.id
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


{/*             <textarea
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              className="w-full p-3 border rounded-lg dark:bg-gray-700 dark:text-white text-sm"
              rows={3}
              placeholder="Enter instructions..."
            /> */}
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => {
                const value = e.target.value;
                setInput(value);
                const textarea = e.target;
                textarea.style.height = "auto";
                textarea.style.height = textarea.scrollHeight + "px";
                if (!value.trim()) {
                  textarea.style.height = "48px";
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
              placeholder="Ask about code..."
              className="flex-1 p-4 border rounded-xl bg-gray-50 dark:bg-gray-700 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 resize-none min-h-12 max-h-48"
              style={{ overflow: "hidden", height: "48px" }}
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
              className="mt-2 px-4 py-1 bg-green-600 text-white text-sm rounded-lg"
            >
              Save
            </button>
          </div>
        )}

        {/* Messages */}

        <div
          ref={messagesContainerRef}
          className="flex-1 overflow-y-auto p-6 space-y-6 relative"
          onScroll={() => {
            const el = messagesContainerRef.current;
            if (!el) return;
            const isNearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 150;
            setShowScrollButton(!isNearBottom);
          }}
        >
          {messages.length === 0 ? (
            <p className="text-center text-gray-500">Start coding.</p>
          ) : (
            messages.map((m, i) => (
              <div
                key={i}
                className={m.role === "user" ? "flex justify-end" : "flex justify-start"}
              >
                {m.role === "user" ? (
                  <div className="max-w-2xl w-full md:w-4/5 bg-blue-600 text-white p-4 rounded-2xl shadow-sm">
                    {m.content}
                  </div>
                ) : (
                  <div className="max-w-2xl w-full md:w-4/5 bg-gradient-to-r from-purple-500 to-pink-500 text-white p-5 rounded-2xl shadow-lg font-medium">
                    
                    
                    
{/*                     <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      rehypePlugins={[rehypeRaw]}
                      components={{
                        code({ className, children, ...props }) {
                          const isInline = !className;
                          const match = /language-(\w+)/.exec(className || "");
                          return !isInline && match ? (
                          
                            <SyntaxHighlighter
  style={vscDarkPlus as any}
  language={match[1] || "plaintext"}  // Fallback to 'plaintext'
  PreTag="div"
  {...props}
>
  {String(children).replace(/\n$/, "")}
</SyntaxHighlighter>

                            
                          ) : (
                            <code className="bg-gray-800 px-1.5 py-0.5 rounded text-sm" {...props}>
                              {children}
                            </code>
                          );
                        },
                      }}
                    >
                      {m.content}
                    </ReactMarkdown> */}

<ReactMarkdown
  remarkPlugins={[remarkGfm]}
  rehypePlugins={[rehypeRaw]}
  components={{
    code({ className, children, ...props }) {
      const isInline = !className;
      const match = /language-(\w+)/.exec(className || "");
      // Filter out unwanted props including ref
      const { ref, ...filteredProps } = props;

      return !isInline && match ? (
        <SyntaxHighlighter
          style={vscDarkPlus as any} // Ignore type errors
          language={match[1] || "plaintext"} // Fallback to plaintext
          PreTag="div"
          {...filteredProps} // Only pass filtered props
        >
          {String(children).replace(/\n$/, "")}
        </SyntaxHighlighter>
      ) : (
        <code className="bg-gray-800 px-1.5 py-0.5 rounded text-sm" {...props}>
          {children}
        </code>
      );
    },
  }}
>
  {m.content}
</ReactMarkdown>




                  </div>
                )}
              </div>
            ))
          )}
          {isGenerating && (
            <div className="flex justify-start">
              <div className="bg-gray-200 dark:bg-gray-700 px-6 py-3 rounded-full text-sm">
                Thinking...
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

{/*         {showScrollButton && (
          <button
            onClick={() => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })}
            className="fixed bottom-24 right-8 z-10 p-2 bg-white dark:bg-gray-800 rounded-full shadow-lg border"
          >
            Down Arrow
          </button>
        )} */}
                {showScrollButton && (
          <button
            onClick={() => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })}
            className="fixed bottom-28 right-6 z-50 p-2 bg-white dark:bg-gray-800 rounded-full shadow-xl border border-gray-300 dark:border-gray-600 hover:scale-110 transition-transform"
            aria-label="Scroll to bottom"
          >
            <ChevronDownIcon className="h-5 w-5 text-gray-700 dark:text-gray-300" />
          </button>
        )}
        
 {/*        <div className="flex-1 overflow-y-auto p-6 space-y-6">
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
        </div> */}






        {/* Input */}
        <div className="p-4 bg-white dark:bg-gray-800 border-t">
          <div className="max-w-4xl mx-auto flex gap-2">
            <textarea
              ref={inputRef}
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



{/*             <button
              onClick={send}
              disabled={loading}
              className="px-6 py-4 bg-gradient-to-l bg-green-600 text-white from-purple-600  rounded-xl font-medium disabled:opacity-50"
            >
              Send
            </button> */}
                        <button
              onClick={isGenerating ? stopGeneration : send}
              disabled={!input.trim() && !isGenerating}
              className="px-6 py-4 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-xl font-medium disabled:opacity-50 flex items-center gap-2"
            >
              {isGenerating ? "Stop" : "Send"}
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
                    content: `**Session Summary**:\n\`\`\`json\n${JSON.stringify(
                      summary,
                      null,
                      2
                    )}\n\`\`\``,
                  },
                ]);
              }}
              className="ml-2 px-3 py-1 bg-green-600 text-white text-x rounded-xl  bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-xl font-medium"
            >
              Force Summary
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
