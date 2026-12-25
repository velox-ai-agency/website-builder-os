import { GoogleGenAI } from '@google/genai';

const DEFAULT_MODEL = 'gemini-helium';

function getClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export function hasGeminiKey(): boolean {
  const apiKey = process.env.GEMINI_API_KEY;
  return Boolean(apiKey && apiKey.trim() && apiKey !== 'MY_GEMINI_API_KEY');
}

export function sanitizeError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || 'Unknown error');
  return raw
    .replace(/AIza[0-9A-Za-z\-_]{20,}/g, '[redacted]')
    .replace(/key=[^&\s"']+/gi, 'key=[redacted]')
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [redacted]')
    .slice(0, 320);
}

export interface AskOptions {
  model?: string;
  systemInstruction?: string;
  signal?: AbortSignal;
  timeoutMs?: number;
}

export async function askText(prompt: string, opts: AskOptions = {}): Promise<string> {
  const ai = getClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  const model = opts.model && opts.model.startsWith('gemini-') ? opts.model : DEFAULT_MODEL;
  const interaction = await ai.interactions.create({
    model,
    input: prompt,
    system_instruction: opts.systemInstruction,
    store: false,
  });
  const text = (interaction as { output_text?: string }).output_text || '';
  if (!text.trim()) {
    throw new Error('Model returned an empty response.');
  }
  return text.trim();
}

export async function askJson<T>(
  prompt: string,
  schema: Record<string, unknown>,
  opts: AskOptions = {}
): Promise<T> {
  const ai = getClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  const model = opts.model && opts.model.startsWith('gemini-') ? opts.model : DEFAULT_MODEL;
  const interaction = await ai.interactions.create({
    model,
    input: prompt,
    system_instruction: opts.systemInstruction,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema,
    },
  } as Parameters<GoogleGenAI['interactions']['create']>[0]);

  const raw = ((interaction as { output_text?: string }).output_text || '').trim();
  if (!raw) throw new Error('Model returned empty JSON.');
  try {
    return JSON.parse(raw) as T;
  } catch {
    const start = raw.indexOf('{');
    const end = raw.lastIndexOf('}');
    if (start >= 0 && end > start) {
      return JSON.parse(raw.slice(start, end + 1)) as T;
    }
    const aStart = raw.indexOf('[');
    const aEnd = raw.lastIndexOf(']');
    if (aStart >= 0 && aEnd > aStart) {
      return JSON.parse(raw.slice(aStart, aEnd + 1)) as T;
    }
    throw new Error('Could not parse structured JSON from model output.');
  }
}

export function stripHtmlFence(raw: string): string {
  let s = raw.trim();
  const fenced = s.match(/```(?:html)?\s*([\s\S]*?)```/i);
  if (fenced) s = fenced[1].trim();
  const docIdx = s.toLowerCase().indexOf('<!doctype html');
  if (docIdx > 0) s = s.slice(docIdx);
  const htmlIdx = s.toLowerCase().indexOf('<html');
  if (docIdx < 0 && htmlIdx > 0) s = s.slice(htmlIdx);
  return s;
}
