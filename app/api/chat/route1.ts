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
    guide: "Short, no fluff, no nonsense. 1-3 sentences.",
    expert: "Senior dev tone, when about coding. Medium length (4-8 sentences). Explain why & best practices.",
    mentor: "Teaching style. Step-by-step. Longer (8+ sentences). Help user learn.",
    free: "Respond naturally. No length or style rules."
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

  // === MEMORY CHECK - ONLY LOAD IF NEEDED ===
  let memoryContext = '';
  const needsMemory = (history?.length ?? 0) === 0 || 
                     userMessage.toLowerCase().includes('remember') ||
                     userMessage.toLowerCase().includes('previous') ||
                     userMessage.includes('?');

  if (needsMemory) {
    // Load last 3 summaries
    const { data: pastSummaries } = await supabaseAdmin
      .from('summaries')
      .select('content')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(3);

    // Load rated messages
    const { data: ratedMessages } = await supabaseAdmin
      .from('message_ratings')
      .select('message_content, rating_type')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(5);

    const summaryContext = pastSummaries?.map(s => JSON.stringify(s.content)).join('\n') || '';
    const ratedContext = ratedMessages?.map(r => `[${r.rating_type.toUpperCase()}] ${r.message_content}`).join('\n') || '';
    
  memoryContext = `IMPORTANT USER-TAGGED CONTENT:\n${ratedContext}\n\nPast summaries:\n${summaryContext}\n\nContinue from here.`;

  // === ADD DEBUG LOGGING RIGHT HERE ===
  console.log("=== DATABASE MEMORY FETCH ===");
  console.log(`Rated messages count: ${ratedMessages?.length || 0}`);
  console.log(`Summaries count: ${pastSummaries?.length || 0}`);
  if ((ratedMessages?.length ?? 0) > 0) {
    console.log("Rated messages:", (ratedMessages ?? []).map(r => ({
      type: r.rating_type,
      content: r.message_content.slice(0, 100) + '...'
    })));
  }
  if ((pastSummaries?.length ?? 0) > 0) {
    console.log("Summaries:", (pastSummaries ?? []).map(s => ({
      overview: s.content.overview?.slice(0, 100) + '...'
    })));
  }
  console.log("==================");
}
// === END MEMORY CHECK ===

  // Final messages
  const messages = [
    ...(memoryContext ? [{ role: 'system', content: memoryContext }] : []),
    { role: 'system', content: `${inst?.content || 'You are a pair programming AI. Simplify.'}\n\nPersonality: ${personalityPrompts[finalPersonality]}` },
    ...(history || []),
    { role: 'user', content: userMessage }
  ];

  console.log("=== AI CONTEXT ===");
  console.log(`Memory loaded: ${!!memoryContext}`);
  console.log(`History messages: ${history?.length || 0}`);
  console.log("==================");

  let reply: string;
  let provider = 'DeepSeek';

  try {
    // Try DeepSeek first
    reply = await callDeepSeek(messages, model.includes('deepseek') ? model : 'deepseek-chat');
  } catch (deepError) {
    console.error('DeepSeek failed:', deepError);
    provider = 'OpenRouter';
    console.log('DeepSeek failed → using OpenRouter');

    try {
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ model, messages })
      });

      if (res.ok) {
        const data = await res.json();
        reply = data.choices?.[0]?.message?.content || 'No response';
      } else {
        throw new Error(`OpenRouter failed: ${res.status}`);
      }
    } catch (error) {
      console.error('OpenRouter failed:', error);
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