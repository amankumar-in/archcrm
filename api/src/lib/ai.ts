// AI assist through DeepSeek's chat API (OpenAI-compatible). Used to draft messages from a record's own details.
import type { ZodType } from 'zod';
import { env } from '../env.js';
import { badRequest, HttpError } from './errors.js';

export const aiEnabled = () => Boolean(env.DEEPSEEK_API_KEY);

/** `json` asks for one JSON object; the instructions must say so and describe it. */
export async function chat(system: string, user: string, maxTokens = 600, options: { json?: boolean; temperature?: number } = {}) {
  if (!aiEnabled()) throw badRequest('AI assist is not set up yet.');
  const res = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.DEEPSEEK_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: env.DEEPSEEK_MODEL, max_tokens: maxTokens, temperature: options.temperature ?? 0.6, ...(options.json ? { response_format: { type: 'json_object' } } : {}), messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }),
    signal: AbortSignal.timeout(45_000),
  }).catch(() => {
    throw new HttpError(502, 'ai_failed', 'AI assist did not answer. Try again in a minute.');
  });
  const data = (await res.json().catch(() => null)) as { choices?: Array<{ message?: { content?: string } }>; error?: { message?: string } } | null;
  if (!res.ok) throw new HttpError(502, 'ai_failed', `AI assist did not answer: ${data?.error?.message ?? res.status}`);
  return (data?.choices?.[0]?.message?.content ?? '').trim();
}

/** Asks for JSON and checks its shape. An answer in the wrong shape is a failure the person is told about. */
export async function chatJson<T>(shape: ZodType<T>, system: string, user: string, maxTokens: number): Promise<T> {
  const text = await chat(system, user, maxTokens, { json: true, temperature: 0.2 });
  let data: unknown;
  try {
    data = JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ''));
  } catch {
    data = null;
  }
  const parsed = shape.safeParse(data);
  if (!parsed.success) throw new HttpError(502, 'ai_failed', 'AI assist gave an answer that could not be used. Try again.');
  return parsed.data;
}

/** Takes phone numbers and e-mail addresses out of text before it leaves ArchCRM. */
export const withoutContacts = (text: string) =>
  text.replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '[e-mail]').replace(/(?<![\d.,])(?:\+?91[\s-]*|0)?[6-9]\d(?:[\s-]?\d){8}(?!\d)/g, '[phone]');
