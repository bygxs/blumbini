import { supabaseAdmin } from '../../lib/supabase-server';
import { NextRequest } from 'next/server';

export async function POST(req: NextRequest) {
  const { userId, sessionId, messageContent, ratingType } = await req.json();

  if (!userId || !sessionId || !messageContent || !ratingType) {
    return Response.json({ error: 'Missing data' }, { status: 400 });
  }

  const { error } = await supabaseAdmin
    .from('message_ratings')
    .insert({
      user_id: userId,
      session_id: sessionId,
      message_content: messageContent,
      rating_type: ratingType
    });

  if (error) {
    console.error('Rating save error:', error);
    return Response.json({ error: 'Failed to save rating' }, { status: 500 });
  }

  return Response.json({ success: true });
}