'use client';
import { useState } from 'react';
import { supabase } from '../lib/supabase-client';
import { useRouter } from 'next/navigation';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignup, setIsSignup] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

  const submit = async () => {
    setError('');
    if (!email || !password) return setError('Fill both');

    const { error } = isSignup
      ? await supabase.auth.signUp({ email, password })
      : await supabase.auth.signInWithPassword({ email, password });

    if (error) setError(error.message);
    else router.push('/chat');
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 dark:bg-gray-900 p-4">
      <div className="w-full max-w-md space-y-6 rounded-xl bg-white p-8 shadow-lg dark:bg-gray-800">
        <h1 className="text-center text-2xl font-bold text-gray-900 dark:text-white">
          {isSignup ? 'Sign Up' : 'Login'}
        </h1>
        <input type="email" placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)}
          className="w-full rounded-lg border border-gray-300 bg-white p-3 dark:border-gray-600 dark:bg-gray-700 dark:text-white" />
        <input type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && submit()}
          className="w-full rounded-lg border border-gray-300 bg-white p-3 dark:border-gray-600 dark:bg-gray-700 dark:text-white" />
        <button onClick={submit} className="w-full rounded-lg bg-black p-3 text-white dark:bg-white dark:text-black">
          {isSignup ? 'Create' : 'Enter'}
        </button>
        <p className="text-center text-sm">
          <button onClick={() => setIsSignup(!isSignup)} className="text-blue-600 dark:text-blue-400">
            {isSignup ? 'Login' : 'Sign Up'}
          </button>
        </p>
        {error && <p className="text-red-500 text-center">{error}</p>}
      </div>
    </div>
  );
}