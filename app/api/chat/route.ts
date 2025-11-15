import { supabaseAdmin } from '../../lib/supabase-server';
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

  // === INTELLIGENT MEMORY (LAYER 1) ===
  let memoryContext = '';
  const needsMemory = (history?.length ?? 0) === 0 || 
                     userMessage.toLowerCase().includes('remember') ||
                     userMessage.toLowerCase().includes('previous') ||
                     userMessage.includes('?');

  if (needsMemory) {
    try {
      const memoryRes = await fetch(`${req.headers.get('origin')}/api/memory`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, query: userMessage })
      });
      
      if (memoryRes.ok) {
        const { memories } = await memoryRes.json();
        memoryContext = memories?.map((m: any) => `[${m.importance_score}/10] ${m.content}`).join('\n') || '';
      }
    } catch (error) {
      // Fallback handled in memory API
    }
  }

  // Build messages
  const messages = [
    ...(memoryContext ? [{ role: 'system', content: `Relevant context:\n${memoryContext}\n\n` }] : []),
    { role: 'system', content: `${inst?.content || 'You are a pair programming AI. Simplify.'}\n\nPersonality: ${personalityPrompts[finalPersonality]}` },
    ...(history || []),
    { role: 'user', content: userMessage }
  ];

  // === STREAMING RESPONSE (like your mem0.ai code) ===
  const customStream = new ReadableStream({
    async start(controller) {
      let fullResponse = '';
      let provider = 'DeepSeek';

      try {
        // Try DeepSeek streaming first
        const deepseekRes = await fetch('https://api.deepseek.com/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${process.env.DEEPSEEK_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'deepseek-chat',
            messages,
            stream: true,
            max_tokens: 1024,
          }),
        });

        if (deepseekRes.ok) {
          const reader = deepseekRes.body?.getReader();
          const decoder = new TextDecoder();

          while (reader) {
            const { done, value } = await reader.read();
            if (done) break;

            const chunk = decoder.decode(value);
            const lines = chunk.split('\n');

            for (const line of lines) {
              if (line.startsWith('data: ') && line !== 'data: [DONE]') {
                try {
                  const data = JSON.parse(line.slice(6));
                  const token = data.choices?.[0]?.delta?.content;
                  if (token) {
                    fullResponse += token;
                    controller.enqueue(`data: ${JSON.stringify({ text: token })}\n\n`);
                  }
                } catch {}
              }
            }
          }
        } else {
          throw new Error('DeepSeek failed');
        }
      } catch (error) {
        // Fallback to OpenRouter (non-streaming)
        provider = 'OpenRouter';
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
            fullResponse = data.choices?.[0]?.message?.content || 'No response';
            // Send as single chunk for fallback
            controller.enqueue(`data: ${JSON.stringify({ text: fullResponse })}\n\n`);
          } else {
            throw new Error('OpenRouter failed');
          }
        } catch {
          fullResponse = 'Error: Both AI providers failed.';
          controller.enqueue(`data: ${JSON.stringify({ text: fullResponse })}\n\n`);
        }
      }

      // Save to database after stream completes
      try {
        await supabaseAdmin.from('messages').insert([
          { user_id: userId, session_id: sessionId, role: 'user', content: userMessage },
          { user_id: userId, session_id: sessionId, role: 'assistant', content: `[${provider}] ${fullResponse}` }
        ]);
      } catch (dbError) {
        console.error('Failed to save messages:', dbError);
      }

      controller.enqueue('data: [DONE]\n\n');
      controller.close();
    }
  });

  return new Response(customStream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}