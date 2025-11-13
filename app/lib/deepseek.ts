// lib/deepseek.ts
export async function callDeepSeek(messages: unknown[], model = 'deepseek-chat') {
  const res = await fetch('https://api.deepseek.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.DEEPSEEK_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.7,
    }),
  });

  if (!res.ok) throw new Error(`DeepSeek error: ${await res.text()}`);

  const data = await res.json();
  return data.choices[0].message.content;
}