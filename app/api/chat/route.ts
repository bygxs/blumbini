import { supabaseAdmin } from '../../lib/supabase-server';
import { NextRequest } from 'next/server';

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { message: userMessage, userId, sessionId } = body;

  if (!sessionId || !userId) {
    return Response.json({ error: 'Missing session or user' }, { status: 400 });
  }

  // Get session + model
  const { data: session } = await supabaseAdmin
    .from('chat_sessions')
    .select('model')
    .eq('id', sessionId)
    .single();

  const model = session?.model || 'deepseek/deepseek-chat-v3.1:free';

  // History + instructions
  const { data: history } = await supabaseAdmin
    .from('messages')
    .select('role, content')
    .eq('session_id', sessionId)
    .order('created_at', { ascending: true })
    .limit(20);

  const { data: inst } = await supabaseAdmin
    .from('instructions')
    .select('content')
    .eq('user_id', userId)
    .single();

  const messages = [
    { role: 'system', content: inst?.content || 'You are a pair programming AI. Simplify.' },
    ...(history || []),
    { role: 'user', content: userMessage }
  ];

  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'http://localhost:3000',
      'X-Title': 'Blumbini',
    },
    body: JSON.stringify({ model, messages }),
  });

  const data = await res.json();
  const reply = data.choices?.[0]?.message?.content || 'Error: No response';

  // Save messages
  await supabaseAdmin.from('messages').insert([
    { user_id: userId, session_id: sessionId, role: 'user', content: userMessage },
    { user_id: userId, session_id: sessionId, role: 'assistant', content: reply }
  ]);

  return Response.json({ reply });
}