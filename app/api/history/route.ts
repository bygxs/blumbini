import { supabaseAdmin } from '../../lib/supabase-server';
import { NextRequest } from 'next/server';

export async function POST(req: NextRequest) {
  const { userId, search } = await req.json();
  
  // Fixed search - use ilike for simple text matching
  const { data: history } = await supabaseAdmin
    .from('complete_history')
    .select('message_content, role, created_at')
    .eq('user_id', userId)
    .ilike('message_content', `%${search}%`) // Simple text search
    .order('created_at', { ascending: false })
    .limit(10);

  console.log("=== HISTORY SEARCH DEBUG ===");
  console.log(`Search: ${search}`);
  console.log(`Found: ${history?.length || 0} history items`);
  console.log("==================");

  return Response.json({ history: history || [] });
}