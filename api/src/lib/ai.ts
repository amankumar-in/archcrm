// AI assist through DeepSeek's chat API (OpenAI-compatible). Used to draft messages from a record's own details.
import { env } from '../env.js';
import { badRequest, HttpError } from './errors.js';

export const aiEnabled = () => Boolean(env.DEEPSEEK_API_KEY);

export async function chat(system: string, user: string, maxTokens = 600) {
  if (!aiEnabled()) throw badRequest('AI assist is not set up yet.');
  const res = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.DEEPSEEK_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: env.DEEPSEEK_MODEL, max_tokens: maxTokens, temperature: 0.6, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }),
    signal: AbortSignal.timeout(45_000),
  });
  const data = (await res.json().catch(() => null)) as { choices?: Array<{ message?: { content?: string } }>; error?: { message?: string } } | null;
  if (!res.ok) throw new HttpError(502, 'ai_failed', `AI assist did not answer: ${data?.error?.message ?? res.status}`);
  return (data?.choices?.[0]?.message?.content ?? '').trim();
}
