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

  // ENHANCED PROMPT - adds tag extraction
  const prompt = `
Extract from this conversation:

SUMMARY:
- overview: 1 sentence
- code: key files or snippets  
- decisions: what was decided
- tasks: pending items

TAGS:
- projects: mentioned project names
- technologies: languages, frameworks, tools
- topics: key discussion subjects
- categories: code, bug, decision, architecture, question

Return as JSON with "summary" and "tags" objects.

Messages:
${messages.map((m) => `${m.role}: ${m.content}`).join('\n')}
  `.trim();

  let resultContent = '{}';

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
      resultContent = data.choices?.[0]?.message?.content?.trim() || '{}';
    } else {
      throw new Error(`OpenRouter failed: ${res.status}`);
    }
  } catch (error) {
    console.error('OpenRouter failed → falling back to DeepSeek:', error);

    try {
      resultContent = await callDeepSeek(
        [{ role: 'user', content: prompt }], // Same enhanced prompt
        'deepseek-chat'
      );
    } catch (deepseekError) {
      console.error('DeepSeek fallback failed:', deepseekError);
      resultContent = JSON.stringify({
        summary: {
          overview: 'Failed to generate summary due to AI service errors.',
          code: '',
          decisions: '',
          tasks: '',
        },
        tags: {
          projects: [],
          technologies: [],
          topics: [],
          categories: []
        }
      });
    }
  }

  // Safe JSON parse
  interface Summary {
    overview: string;
    code: string;
    decisions: string;
    tasks: string;
  }

  interface Tags {
    projects: string[];
    technologies: string[];
    topics: string[];
    categories: string[];
  }

  interface Result {
    summary: Summary;
    tags: Tags;
  }

  let result: Result;
  try {
    result = JSON.parse(resultContent) as Result;
  } catch {
    // Fallback if AI doesn't return proper format
    result = {
      summary: {
        overview: resultContent || 'Summary generation failed.',
        code: '',
        decisions: '',
        tasks: '',
      },
      tags: {
        projects: [],
        technologies: [],
        topics: [],
        categories: []
      }
    };
  }

  // Log the result before saving
  console.log('Summary and tags to be saved:', JSON.stringify(result, null, 2));

  // Insert into Supabase - now includes tags
  const { error } = await supabaseAdmin.from('summaries').insert({
    user_id: userId,
    session_id: sessionId,
    content: result, // Now contains both summary AND tags
  });

  if (error) {
    console.error('Supabase insert error:', error);
    return NextResponse.json({ error: 'Failed to save summary' }, { status: 500 });
  }

  return NextResponse.json({ result });
}


/* import { supabaseAdmin } from '../../lib/supabase-server';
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
  interface Summary {
    overview: string;
    code: string;
    decisions: string;
    tasks: string;
  }
  let summary: Summary;
  try {
    summary = JSON.parse(summaryContent) as Summary;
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


 */