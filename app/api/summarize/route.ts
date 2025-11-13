import { supabaseAdmin } from '../../lib/supabase-server';
import { NextRequest } from 'next/server';

export async function POST(req: NextRequest) {
  const { sessionId, userId, messages } = await req.json();

  if (!sessionId || !userId || !messages.length) {
    return Response.json({ error: 'Missing data' }, { status: 400 });
  }

  const prompt = `
Summarize this chat in JSON:
- overview: 1 sentence
- code: key files or snippets
- decisions: what was decided
- tasks: pending items

Messages:
${messages.map((m: any) => `${m.role}: ${m.content}`).join('\n')}
  `.trim();

  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'meta-llama/llama-4-maverick:free',
      messages: [{ role: 'user', content: prompt }],
      // Removed response_format — model doesn't support JSON mode
    }),
  });

  if (!res.ok) {
    console.error('OpenRouter error:', await res.text());
    return Response.json({ error: 'AI failed' }, { status: 500 });
  }

  const data = await res.json();

  // Safe parse — fallback if no JSON
  let summary;
  try {
    const content = data.choices?.[0]?.message?.content || 'Error: No content';
    summary = JSON.parse(content); // Try parse
  } catch (e) {
    // Fallback: use raw content as string
    summary = { overview: data.choices?.[0]?.message?.content || 'Summary failed', code: '', decisions: '', tasks: '' };
  }

  await supabaseAdmin.from('summaries').insert({
    user_id: userId,
    session_id: sessionId,
    content: summary
  });

  return Response.json({ summary });
}