import { supabaseAdmin } from '../../lib/supabase-server';
import { callDeepSeek } from '../../lib/deepseek';
import { NextRequest } from 'next/server';

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { message: userMessage, userId, sessionId, personality } = body;

  if (!sessionId || !userId) {
    return Response.json({ error: 'Missing session or user' }, { status: 400 });
  }

  // Get session model + personality
  const { data: session } = await supabaseAdmin
    .from('chat_sessions')
    .select('model, personality')
    .eq('id', sessionId)
    .single();

  const model = session?.model || 'meta-llama/llama-4-maverick:free';
  const finalPersonality = personality || session?.personality || 'guide';

  const personalityPrompts: Record<string, string> = {
    guide: "Short, no fluff, no nonsense. 1-3 sentences. Direct answers.ask clarifying questions if needed.",
    expert: "Senior dev tone, when about coding. Medium length (4-8 sentences). Explain why & best practices.Ask clarifying questions if needed.",
    mentor: "Teaching style. Step-by-step. Longer (8+ sentences). Help user learn.Ask clarifying questions if needed.",
    free: "Respond naturally. No length or style rules. Ask clarifying questions if needed."
  };

  // Load history + instructions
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

  // Load last 3 summaries
  const { data: pastSummaries } = await supabaseAdmin
    .from('summaries')
    .select('content')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(3);

  const summaryContext = pastSummaries
    ?.map(s => JSON.stringify(s.content))
    .join('\n') || '';

  // Final messages
  const messages = [
    { role: 'system', content: `Past session summaries:\n${summaryContext}\n\nContinue from here.` },
    { role: 'system', content: `${inst?.content || 'You are a pair programming AI. Simplify.'}\n\nPersonality: ${personalityPrompts[finalPersonality]}` },
    ...(history || []),
    { role: 'user', content: userMessage }
  ];

  let reply: string;
  let provider = 'OpenRouter';

  try {
    // Try OpenRouter
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'http://localhost:3000',
        'X-Title': 'Blumbini',
      },
      body: JSON.stringify({ model, messages })
    });

    if (res.ok) {
      const data = await res.json();
      reply = data.choices?.[0]?.message?.content || 'No response';
    } else {
      throw new Error('OpenRouter failed');
    }
  } catch (error) {
    provider = 'DeepSeek';
    console.log('OpenRouter failed → using DeepSeek');
    try {
      reply = await callDeepSeek(messages, model.includes('deepseek') ? model : 'deepseek-chat');
    } catch (deepError) {
      console.error('DeepSeek failed:', deepError);
      reply = 'Error: Both AI providers failed.';
    }
  }

  // Save messages
  await supabaseAdmin.from('messages').insert([
    { user_id: userId, session_id: sessionId, role: 'user', content: userMessage },
    { user_id: userId, session_id: sessionId, role: 'assistant', content: `[${provider}] ${reply}` }
  ]);

  return Response.json({ reply });
}