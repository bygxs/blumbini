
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

  // Only process substantial conversations
  if (messages.length < 4) {
    return NextResponse.json({ error: 'Conversation too short' }, { status: 200 });
  }

  // INTELLIGENT STRUCTURED SUMMARY PROMPT
  const prompt = `
Extract the key information from this conversation for future AI context.
Focus on: main topics discussed, decisions made, action items, and project context.
Keep it concise but meaningful.

Return as structured text:

TOPICS: [main subjects]
DECISIONS: [conclusions reached]  
ACTIONS: [next steps]
CONTEXT: [what we were working on]
INSIGHTS: [key realizations]

Also extract tags:
- projects: mentioned project names
- technologies: languages, frameworks, tools  
- categories: code, bug, decision, architecture, question

Return as JSON with "summary" and "tags" objects.

Conversation:
${messages.map((m) => `${m.role}: ${m.content}`).join('\n\n')}
  `.trim();

  let resultContent = '{}';

  try {
    // Try OpenRouter first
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
        [{ role: 'user', content: prompt }],
        'deepseek-chat'
      );
    } catch (deepseekError) {
      console.error('DeepSeek fallback failed:', deepseekError);
      resultContent = JSON.stringify({
        summary: {
          topics: 'Failed to generate summary',
          decisions: '',
          actions: '', 
          context: '',
          insights: ''
        },
        tags: {
          projects: [],
          technologies: [],
          categories: []
        }
      });
    }
  }

  // Safe JSON parse
  interface StructuredSummary {
    topics: string;
    decisions: string;
    actions: string;
    context: string;
    insights: string;
  }

  interface Tags {
    projects: string[];
    technologies: string[];
    categories: string[];
  }

  interface Result {
    summary: StructuredSummary;
    tags: Tags;
  }

  let result: Result;
  try {
    result = JSON.parse(resultContent) as Result;
  } catch {
    // Fallback if AI doesn't return proper format
    result = {
      summary: {
        topics: 'Summary generation failed',
        decisions: '',
        actions: '',
        context: '',
        insights: ''
      },
      tags: {
        projects: [],
        technologies: [],
        categories: []
      }
    };
  }

  console.log('Structured summary and tags:', JSON.stringify(result, null, 2));

  // Save to summaries table
  const { error } = await supabaseAdmin.from('summaries').insert({
    user_id: userId,
    session_id: sessionId,
    content: result,
  });

  if (error) {
    console.error('Supabase insert error:', error);
    return NextResponse.json({ error: 'Failed to save summary' }, { status: 500 });
  }

  // ALSO SAVE TO INTELLIGENT MEMORY LAYER
  if (result.summary.topics && result.summary.topics.length > 10) {
    try {
      const summaryText = `TOPICS: ${result.summary.topics}\nDECISIONS: ${result.summary.decisions}\nACTIONS: ${result.summary.actions}\nCONTEXT: ${result.summary.context}\nINSIGHTS: ${result.summary.insights}`;
      
      await supabaseAdmin.from('intelligent_memory').insert({
        user_id: userId,
        content: summaryText,
        tags: result.tags,
        importance_score: 8, // High importance for structured summaries
        source_type: 'structured_summary'
      });
      console.log('✅ Saved structured summary to intelligent_memory');
    } catch (memoryError) {
      console.error('Failed to save to intelligent_memory:', memoryError);
    }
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

  // === NEW: ALSO SAVE TO INTELLIGENT MEMORY LAYER ===
  if (result.tags && result.summary.overview && result.summary.overview.length > 10) {
    try {
      await supabaseAdmin.from('intelligent_memory').insert({
        user_id: userId,
        content: result.summary.overview,
        tags: result.tags,
        importance_score: 7, // Default medium importance for summaries
        source_type: 'auto_summary'
      });
      console.log('✅ Saved to intelligent_memory layer');
    } catch (memoryError) {
      console.error('Failed to save to intelligent_memory:', memoryError);
      // Don't fail the whole request if intelligent memory save fails
    }
  }

  return NextResponse.json({ result });
} */