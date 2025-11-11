import { supabaseAdmin } from '../../lib/supabase-server';
import { NextRequest } from 'next/server';

export async function POST(req: NextRequest) {
  const { message, userId } = await req.json();
  if (!supabaseAdmin) return Response.json({ error: 'No admin' }, { status: 500 });

  const { data: history } = await supabaseAdmin.from('messages').select('role, content').eq('user_id', userId).limit(20);
  const { data: inst } = await supabaseAdmin.from('instructions').select('content').eq('user_id', userId).single();

  const messages = [
    { role: 'system', content: inst?.content || 'You are a pair programming AI. Simplify.' },
    ...(history || []),
    { role: 'user', content: message }
  ];

  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ model: 'openai/gpt-4o-mini', messages }),
  });

  const data = await res.json();
  const reply = data.choices[0].message.content;

  await supabaseAdmin.from('messages').insert([
    { user_id: userId, role: 'user', content: message },
    { user_id: userId, role: 'assistant', content: reply }
  ]);

  return Response.json({ reply });
}