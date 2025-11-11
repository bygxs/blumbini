import { redirect } from 'next/navigation';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export default async function Home() {
  // Get cookies from the request
  const cookieStore = await cookies();
  
  // Create a Supabase client
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll() { return cookieStore.getAll(); } } }
  );

  // Fetch the current session
  const { data: { session }, error } = await supabase.auth.getSession();
  
  // Handle errors if fetching the session failed
  if (error) {
    console.error("Error fetching session:", error);
    redirect('/login');
    return; // Prevent further execution
  }

  // Redirect based on session existence
  if (session) {
    redirect('/chat'); // If a session exists, redirect to chat
  } else {
    redirect('/login'); // If no session exists, redirect to login
  }
}
