'use client';
import { useState, useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase-client';
import { useRouter } from 'next/navigation';

export default function Chat() {
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [instructions, setInstructions] = useState('');
  const [editing, setEditing] = useState(false);
  const router = useRouter();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const load = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return router.push('/login');

      const { data: msgs } = await supabase.from('messages').select('role, content').eq('user_id', session.user.id);
      const { data: inst } = await supabase.from('instructions').select('content').eq('user_id', session.user.id).single();

      setMessages(msgs || []);
      setInstructions(inst?.content || 'You are a pair programming AI. Simplify.');
    };
    load();
  }, [router]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const saveInst = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    await supabase.from('instructions').upsert({ user_id: session?.user.id, content: instructions });
    setEditing(false);
  };

  const send = async () => {
    if (!input.trim() || loading) return;
    setLoading(true);
    const userMsg = input;
    setMessages(m => [...m, { role: 'user', content: userMsg }]);
    setInput('');

    const { data: { session } } = await supabase.auth.getSession();
    const res = await fetch('/api/chat', {
      method: 'POST',
      body: JSON.stringify({ message: userMsg, userId: session?.user.id }),
      headers: { 'Content-Type': 'application/json' }
    });
    const { reply } = await res.json();
    setMessages(m => [...m, { role: 'assistant', content: reply }]);
    setLoading(false);
  };

  const newChat = async () => {
    if (confirm('Start new chat?')) {
      const { data: { session } } = await supabase.auth.getSession();
      await supabase.from('messages').delete().eq('user_id', session?.user.id);
      setMessages([]);
    }
  };

  return (
    <div className="flex flex-col h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-black text-gray-900 dark:text-white">
      {/* Header */}
      <header className="border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4 flex justify-between items-center">
        <h1 className="text-xl font-semibold">Blumbini</h1>
        <div className="flex gap-2">
          <button onClick={newChat} className="px-3 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700">
            New Chat
          </button>
          <button onClick={() => setEditing(!editing)} className="px-3 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700">
            {editing ? 'Cancel' : 'Edit AI'}
          </button>
        </div>
      </header>

      {/* Instructions */}
      {editing && (
        <div className="p-4 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
          <textarea
            value={instructions}
            onChange={e => setInstructions(e.target.value)}
            className="w-full p-3 border rounded-lg dark:bg-gray-700 dark:border-gray-600 dark:text-white text-sm"
            rows={3}
          />
          <button onClick={saveInst} className="mt-2 px-4 py-1 bg-green-600 text-white text-sm rounded-lg">
            Save
          </button>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {messages.length === 0 ? (
          <p className="text-center text-gray-500 dark:text-gray-400">Start coding with AI.</p>
        ) : (
          messages.map((m, i) => (
            <div key={i} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-center'}>
              {m.role === 'user' ? (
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
            <div className="bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300 px-6 py-3 rounded-full text-sm">
              Thinking...
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-4 bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700">
        <div className="max-w-4xl mx-auto flex gap-2">
          <input
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && !e.shiftKey && send()}
            placeholder="Ask about code..."
            className="flex-1 p-4 border border-gray-300 dark:border-gray-600 rounded-xl bg-gray-50 dark:bg-gray-700 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
          <button
            onClick={send}
            disabled={loading}
            className="px-6 py-4 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-xl font-medium hover:from-purple-700 hover:to-pink-700 disabled:opacity-50"
          >
            Send
          </button>
        </div>
      </div>
    </div>
  );
}