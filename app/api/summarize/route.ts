import { supabaseAdmin } from '../../lib/supabase-server';
import { NextRequest, NextResponse } from 'next/server';
import { callDeepSeek } from '../../lib/deepseek';

interface ChatMessage {
  role: string;
  content: string;
}

interface RequestBody {
  sessionId: string;
  userId: string;
  messages: ChatMessage[];
}

export async function POST(req: NextRequest) {
  // Parse once, reuse everywhere
  let body: RequestBody;
  try {
    body = (await req.json()) as RequestBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const { sessionId, userId, messages } = body;

  if (!sessionId || !userId || !messages?.length) {
    return NextResponse.json({ error: 'Missing data' }, { status: 400 });
  }

  const prompt = `
Summarize this chat in JSON:
- overview: 1 sentence
- code: key files or snippets
- decisions: what was decided
- tasks: pending items

Messages:
${messages.map((m) => `${m.role}: ${m.content}`).join('\n')}
  `.trim();

  let summaryContent = '{}';

  // Try OpenRouter
  try {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'meta-llama/llama-4-maverick:free',
        messages: [{ role: 'user', content: prompt }],
      }),
    });

    if (res.ok) {
      const data = await res.json();
      summaryContent = data.choices?.[0]?.message?.content?.trim() || '{}';
    } else {
      throw new Error(`OpenRouter failed: ${res.status}`);
    }
  } catch (error) {
    console.error('OpenRouter failed → falling back to DeepSeek:', error);

    // Rebuild prompt from cached body
    const fallbackPrompt = `
Summarize this chat in JSON:
- overview: 1 sentence
- code: key files or snippets
- decisions: what was decided
- tasks: pending items

Messages:
${messages.map((m) => `${m.role}: ${m.content}`).join('\n')}
    `.trim();

    try {
      summaryContent = await callDeepSeek(
        [{ role: 'user', content: fallbackPrompt }],
        'deepseek-chat'
      );
    } catch (deepseekError) {
      console.error('DeepSeek fallback failed:', deepseekError);
      summaryContent = JSON.stringify({
        overview: 'Failed to generate summary due to AI service errors.',
        code: '',
        decisions: '',
        tasks: '',
      });
    }
  }

  // Safe JSON parse
  let summary: any;
  try {
    summary = JSON.parse(summaryContent);
  } catch {
    summary = {
      overview: summaryContent || 'Summary generation failed.',
      code: '',
      decisions: '',
      tasks: '',
    };
  }

  // Insert into Supabase — body is in scope!
  const { error } = await supabaseAdmin.from('summaries').insert({
    user_id: userId,
    session_id: sessionId,
    content: summary,
  });

  if (error) {
    console.error('Supabase insert error:', error);
    return NextResponse.json({ error: 'Failed to save summary' }, { status: 500 });
  }

  return NextResponse.json({ summary });
}


/* import { supabaseAdmin } from '../../lib/supabase-server';
import { NextRequest } from 'next/server';


  import { callDeepSeek } from '../../lib/deepseek';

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
${messages.map((m: unknown) => {
  const msg = m as { role: string; content: string };
  return `${msg.role}: ${msg.content}`;
}).join('\n')}
  `.trim();




// ... inside POST

let summaryContent: string;

try {
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'meta-llama/llama-4-maverick:free',
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  if (res.ok) {
    const data = await res.json();
    summaryContent = data.choices?.[0]?.message?.content || '{}';
  } else {
    throw new Error('OpenRouter failed');
  }
} catch {
  console.log('OpenRouter failed → using DeepSeek for summary');
  summaryContent = await callDeepSeek([
    { role: 'user', content: prompt }
  ], 'deepseek-chat');
}

// Parse safely
/*
let summary;
try {
  summary = JSON.parse(summaryContent);
} catch {
  summary = { overview: summaryContent, code: '', decisions: '', tasks: '' };
}

/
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
  } */



/*


  // Safe parse — fallback if no JSON
  let summary;
  try {
    summary = JSON.parse(summaryContent); // Try parse
  } catch (e) {
    // Fallback: use raw content as string
    summary = { overview: summaryContent || 'Summary failed', code: '', decisions: '', tasks: '' };
  }

  await supabaseAdmin.from('summaries').insert({
    user_id: userId,
    session_id: sessionId,
    content: summary
  });

  return Response.json({ summary });
} */