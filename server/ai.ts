import { GoogleGenAI } from '@google/genai';
import { getKeys } from './store.ts';

const DEFAULT_MODEL = 'gemini-helium';

export type AiProviderId = 'gemini' | 'llm' | 'hermes';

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

export function validateHttpBaseUrl(raw: string): string {
  const clean = String(raw || '').trim().replace(/\/+$/, '');
  if (!clean) throw new Error('Base URL is required.');
  let parsed: URL;
  try {
    parsed = new URL(clean);
  } catch {
    throw new Error('Enter a valid http:// or https:// base URL.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Base URL must start with http:// or https://.');
  }
  return clean;
}

function buildChatCompletionsUrl(baseUrl: string): string {
  const clean = baseUrl.replace(/\/+$/, '');
  if (clean.endsWith('/chat/completions')) return clean;
  if (clean.endsWith('/v1')) return `${clean}/chat/completions`;
  return `${clean}/v1/chat/completions`;
}

export function getActiveAiProvider(): { provider: AiProviderId; model: string; label: string } {
  const keys = getKeys();
  const provider = keys.activeAiProvider || 'gemini';
  if (provider === 'hermes' && (keys.hermesBaseUrl || 'http://127.0.0.1:8642/v1')) {
    return {
      provider: 'hermes',
      model: keys.hermesModel || 'hermes-agent',
      label: 'Hermes-Agent',
    };
  }
  if (provider === 'llm' && keys.llmBaseUrl) {
    return {
      provider: 'llm',
      model: keys.llmModel || 'default',
      label: 'Custom LLM',
    };
  }
  return {
    provider: 'gemini',
    model: DEFAULT_MODEL,
    label: 'Gemini',
  };
}

export function sanitizeError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || 'Unknown error');
  return raw
    .replace(/AIza[0-9A-Za-z\-_]{20,}/g, '[redacted]')
    .replace(/sk-[A-Za-z0-9\-_]{16,}/g, '[redacted]')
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

async function callOpenAICompatible(opts: {
  baseUrl: string;
  apiKey?: string;
  model: string;
  prompt: string;
  systemInstruction?: string;
  jsonMode?: boolean;
  timeoutMs?: number;
}): Promise<string> {
  const endpoint = buildChatCompletionsUrl(opts.baseUrl);
  const messages: { role: 'system' | 'user'; content: string }[] = [];
  if (opts.systemInstruction) {
    messages.push({ role: 'system', content: opts.systemInstruction });
  }
  messages.push({ role: 'user', content: opts.prompt });

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (opts.apiKey && opts.apiKey.trim()) {
    headers['Authorization'] = `Bearer ${opts.apiKey.trim()}`;
  }

  const doRequest = async (withJsonFormat: boolean) => {
    const body: Record<string, unknown> = {
      model: opts.model,
      messages,
      stream: false,
    };
    if (withJsonFormat) {
      body.response_format = { type: 'json_object' };
    }
    const r = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(opts.timeoutMs || 90000),
    });
    return r;
  };

  let res = await doRequest(Boolean(opts.jsonMode));
  // Some OpenAI-compatible servers / local agents reject response_format: json_object
  if (!res.ok && opts.jsonMode && (res.status === 400 || res.status === 422)) {
    res = await doRequest(false);
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Endpoint HTTP ${res.status}${errText ? `: ${sanitizeError(errText)}` : ''}`);
  }
  const data = (await res.json()) as {
    choices?: { message?: { content?: string | { text?: string }[] } }[];
    error?: { message?: string } | string;
  };
  if (data.error) {
    throw new Error(typeof data.error === 'string' ? data.error : data.error.message || 'Provider error');
  }
  const content = data.choices?.[0]?.message?.content;
  const text = Array.isArray(content)
    ? content.map((c) => (typeof c === 'string' ? c : c.text || '')).join('')
    : String(content || '');
  if (!text.trim()) {
    throw new Error('Provider returned an empty response.');
  }
  return text.trim();
}

export async function testOpenAICompatible(opts: {
  baseUrl: string;
  apiKey?: string;
  model: string;
}): Promise<{ ok: boolean; message: string }> {
  const cleanBase = validateHttpBaseUrl(opts.baseUrl);
  const headers: Record<string, string> = {};
  if (opts.apiKey && opts.apiKey.trim()) {
    headers['Authorization'] = `Bearer ${opts.apiKey.trim()}`;
  }
  // Try lightweight GET /models first
  const modelsUrl = cleanBase.endsWith('/v1') ? `${cleanBase}/models` : `${cleanBase}/v1/models`;
  try {
    const r = await fetch(modelsUrl, { headers, signal: AbortSignal.timeout(8000) });
    if (r.ok) {
      return { ok: true, message: `Connected (${modelsUrl})` };
    }
    if (r.status === 401 || r.status === 403) {
      return { ok: false, message: `Auth rejected (HTTP ${r.status}). Check your API key.` };
    }
  } catch {
    // Fall through to tiny chat completion check
  }

  try {
    await callOpenAICompatible({
      baseUrl: cleanBase,
      apiKey: opts.apiKey,
      model: opts.model,
      prompt: 'Reply with OK.',
      timeoutMs: 12000,
    });
    return { ok: true, message: `Connected and verified model "${opts.model}".` };
  } catch (err) {
    return { ok: false, message: sanitizeError(err) };
  }
}

function buildModelsUrl(baseUrl: string): string {
  const clean = baseUrl.replace(/\/+$/, '');
  if (clean.endsWith('/chat/completions')) {
    return clean.replace(/\/chat\/completions$/, '/models');
  }
  if (clean.endsWith('/models')) return clean;
  if (clean.endsWith('/v1')) return `${clean}/models`;
  return `${clean}/v1/models`;
}

export async function listOpenAICompatibleModels(opts: {
  baseUrl: string;
  apiKey?: string;
  timeoutMs?: number;
}): Promise<string[]> {
  const cleanBase = validateHttpBaseUrl(opts.baseUrl);
  const modelsUrl = buildModelsUrl(cleanBase);
  const headers: Record<string, string> = {};
  if (opts.apiKey && opts.apiKey.trim()) {
    headers['Authorization'] = `Bearer ${opts.apiKey.trim()}`;
  }
  const r = await fetch(modelsUrl, {
    headers,
    signal: AbortSignal.timeout(opts.timeoutMs || 8000),
  });
  if (!r.ok) {
    const errText = await r.text().catch(() => '');
    throw new Error(`HTTP ${r.status} fetching models${errText ? `: ${sanitizeError(errText)}` : ''}`);
  }
  const json = (await r.json()) as {
    data?: { id?: string }[];
    models?: ({ id?: string; name?: string } | string)[];
  };
  const set = new Set<string>();
  if (Array.isArray(json.data)) {
    for (const item of json.data) {
      if (item && typeof item.id === 'string' && item.id.trim()) set.add(item.id.trim());
    }
  }
  if (Array.isArray(json.models)) {
    for (const item of json.models) {
      if (typeof item === 'string' && item.trim()) set.add(item.trim());
      else if (item && typeof item === 'object') {
        const id = item.id || item.name;
        if (typeof id === 'string' && id.trim()) set.add(id.trim());
      }
    }
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

function getProviderOrder(): AiProviderId[] {
  const keys = getKeys();
  const primary: AiProviderId = keys.activeAiProvider || 'gemini';
  const configured: AiProviderId[] = [];
  if (hasGeminiKey()) configured.push('gemini');
  if (keys.llmBaseUrl && keys.llmBaseUrl.trim()) configured.push('llm');
  if (keys.hermesBaseUrl && keys.hermesBaseUrl.trim()) configured.push('hermes');

  const ordered: AiProviderId[] = [];
  if (configured.includes(primary)) ordered.push(primary);
  for (const p of configured) {
    if (!ordered.includes(p)) ordered.push(p);
  }
  // If nothing passed availability checks, still try primary so error messaging is clear
  if (ordered.length === 0) ordered.push(primary);
  return ordered;
}

async function callSingleText(provider: AiProviderId, prompt: string, opts: AskOptions): Promise<string> {
  const keys = getKeys();
  if (provider === 'hermes') {
    const baseUrl = keys.hermesBaseUrl || 'http://127.0.0.1:8642/v1';
    return callOpenAICompatible({
      baseUrl,
      apiKey: keys.hermesApiKey,
      model: keys.hermesModel || 'hermes-agent',
      prompt,
      systemInstruction: opts.systemInstruction,
      timeoutMs: opts.timeoutMs,
    });
  }
  if (provider === 'llm') {
    if (!keys.llmBaseUrl) throw new Error('Custom LLM base URL is not configured.');
    return callOpenAICompatible({
      baseUrl: keys.llmBaseUrl,
      apiKey: keys.llmApiKey,
      model: keys.llmModel || 'gpt-4o-mini',
      prompt,
      systemInstruction: opts.systemInstruction,
      timeoutMs: opts.timeoutMs,
    });
  }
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

export async function askText(prompt: string, opts: AskOptions = {}): Promise<string> {
  const order = getProviderOrder();
  const errors: string[] = [];
  for (let i = 0; i < order.length; i++) {
    const provider = order[i];
    try {
      return await callSingleText(provider, prompt, opts);
    } catch (err) {
      const msg = sanitizeError(err);
      errors.push(`${provider}: ${msg}`);
      if (i < order.length - 1) {
        console.warn(`[ai] ${provider} failed (${msg}); failing over to ${order[i + 1]}`);
      }
    }
  }
  throw new Error(errors.length > 1 ? `All AI providers failed (${errors.join(' | ')})` : errors[0] || 'AI request failed.');
}

async function callSingleJson(
  provider: AiProviderId,
  prompt: string,
  schema: Record<string, unknown>,
  opts: AskOptions
): Promise<string> {
  const keys = getKeys();
  if (provider === 'hermes' || provider === 'llm') {
    const baseUrl = provider === 'hermes' ? keys.hermesBaseUrl || 'http://127.0.0.1:8642/v1' : keys.llmBaseUrl;
    if (!baseUrl) throw new Error(`${provider === 'hermes' ? 'Hermes-Agent' : 'Custom LLM'} base URL is not configured.`);
    const sys = `${opts.systemInstruction || 'You are a helpful assistant.'}\nReturn ONLY valid JSON matching this schema (no markdown fences, no commentary):\n${JSON.stringify(schema)}`;
    return callOpenAICompatible({
      baseUrl,
      apiKey: provider === 'hermes' ? keys.hermesApiKey : keys.llmApiKey,
      model: provider === 'hermes' ? keys.hermesModel || 'hermes-agent' : keys.llmModel || 'gpt-4o-mini',
      prompt,
      systemInstruction: sys,
      jsonMode: true,
      timeoutMs: opts.timeoutMs,
    });
  }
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
  return ((interaction as { output_text?: string }).output_text || '').trim();
}

function parseJsonResponse<T>(raw: string): T {
  if (!raw) throw new Error('Model returned empty JSON.');
  const stripped = raw.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
  try {
    return JSON.parse(stripped) as T;
  } catch {
    const start = stripped.indexOf('{');
    const end = stripped.lastIndexOf('}');
    if (start >= 0 && end > start) {
      return JSON.parse(stripped.slice(start, end + 1)) as T;
    }
    const aStart = stripped.indexOf('[');
    const aEnd = stripped.lastIndexOf(']');
    if (aStart >= 0 && aEnd > aStart) {
      return JSON.parse(stripped.slice(aStart, aEnd + 1)) as T;
    }
    throw new Error('Could not parse structured JSON from model output.');
  }
}

export async function askJson<T>(
  prompt: string,
  schema: Record<string, unknown>,
  opts: AskOptions = {}
): Promise<T> {
  const order = getProviderOrder();
  const errors: string[] = [];
  for (let i = 0; i < order.length; i++) {
    const provider = order[i];
    try {
      const raw = await callSingleJson(provider, prompt, schema, opts);
      return parseJsonResponse<T>(raw);
    } catch (err) {
      const msg = sanitizeError(err);
      errors.push(`${provider}: ${msg}`);
      if (i < order.length - 1) {
        console.warn(`[ai] ${provider} JSON failed (${msg}); failing over to ${order[i + 1]}`);
      }
    }
  }
  throw new Error(errors.length > 1 ? `All AI providers failed (${errors.join(' | ')})` : errors[0] || 'AI JSON request failed.');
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
