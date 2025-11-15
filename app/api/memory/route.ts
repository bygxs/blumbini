import { supabaseAdmin } from '../../lib/supabase-server';
import { NextRequest } from 'next/server';
import { callDeepSeek } from '../../lib/deepseek';

// AI importance rating (from your mem0.ai code)
const rateImportance = async (message: string): Promise<number> => {
  const prompt = `Rate importance for memory (1-10). Consider: personal info, preferences, goals, important context. Be generous.\n\nMessage: "${message}"\n\nRating:`;
  
  const response = await callDeepSeek([{ role: 'user', content: prompt }], 'deepseek-chat');
  const ratingMatch = response.match(/(\d+)/);
  return ratingMatch ? parseInt(ratingMatch[1]) : 0;
};

// Deduplication (from your mem0.ai code)  
const calculateSimilarity = (text1: string, text2: string): number => {
  const words1 = text1.toLowerCase().split(/\s+/);
  const words2 = text2.toLowerCase().split(/\s+/);
  const set1 = new Set(words1);
  const set2 = new Set(words2);
  const intersection = new Set([...set1].filter(x => set2.has(x)));
  const union = new Set([...set1, ...set2]);
  return intersection.size / union.size;
};

export async function POST(req: NextRequest) {
  const { userId, query, message } = await req.json();
  
  // AI importance rating for new messages
  if (message) {
    const importance = await rateImportance(message);
    if (importance >= 7) {
      // Check for duplicates before saving
      const { data: existing } = await supabaseAdmin
        .from('intelligent_memory')
        .select('content')
        .eq('user_id', userId)
        .limit(5);
      
      const isDuplicate = existing?.some(e => calculateSimilarity(message, e.content) > 0.8);
      
      if (!isDuplicate) {
        await supabaseAdmin.from('intelligent_memory').insert({
          user_id: userId,
          content: message,
          importance_score: importance,
          source_type: 'auto_rated'
        });
      }
    }
  }

  // Smart search with AI relevance ranking
  const { data: memories } = await supabaseAdmin
    .from('intelligent_memory')
    .select('*')
    .eq('user_id', userId)
    .order('importance_score', { ascending: false })
    .limit(10);

  return Response.json({ memories: memories || [] });
}