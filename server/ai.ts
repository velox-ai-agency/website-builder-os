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
  const provider = keys.activeAiProvider || 'llm';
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

export const DEFAULT_AI_TIMEOUT_MS = 240_000;
export const AI_IDLE_TIMEOUT_MS = 90_000;

export interface AskOptions {
  model?: string;
  systemInstruction?: string;
  signal?: AbortSignal;
  timeoutMs?: number;
  idleTimeoutMs?: number;
}

function createTimeoutError(): DOMException {
  return new DOMException('The operation was aborted due to timeout', 'TimeoutError');
}

function extractMessageContent(content: unknown): string {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map((c) => {
        if (typeof c === 'string') return c;
        if (c && typeof c === 'object' && 'text' in c) {
          return String((c as { text?: unknown }).text || '');
        }
        return '';
      })
      .join('');
  }
  return '';
}

function extractOpenAIJsonResponse(data: {
  choices?: { message?: { content?: unknown } }[];
  error?: { message?: string } | string;
}): string {
  if (data.error) {
    throw new Error(typeof data.error === 'string' ? data.error : data.error.message || 'Provider error');
  }
  const text = extractMessageContent(data.choices?.[0]?.message?.content);
  if (!text.trim()) {
    throw new Error('Provider returned an empty response.');
  }
  return text.trim();
}

const REPETITION_MIN_BLOCK = 200;
const REPETITION_MIN_REPEATS = 3;
const REPETITION_TAIL_WINDOW = 6000;
const REPETITION_CHECK_INTERVAL = 120;

/**
 * Detects a degenerate repetition loop near the tail of streamed model output:
 * a 200+ char non-trivial block repeating 3+ times consecutively, even when
 * trailing characters follow the repeated block.
 */
export function detectRepetitionLoop(text: string): number | null {
  const minLen = REPETITION_MIN_BLOCK * REPETITION_MIN_REPEATS;
  if (text.length < minLen) return null;

  const tail = text.length > REPETITION_TAIL_WINDOW ? text.slice(-REPETITION_TAIL_WINDOW) : text;
  const tLen = tail.length;
  const minEnd = Math.max(minLen, tLen - REPETITION_MIN_BLOCK);

  for (let end = tLen; end >= minEnd; end--) {
    const anchorStart = end - REPETITION_MIN_BLOCK;
    const anchor = tail.slice(anchorStart, end);
    let searchFrom = anchorStart - REPETITION_MIN_BLOCK;
    for (let tries = 0; tries < 6 && searchFrom >= 0; tries++) {
      const prevIdx = tail.lastIndexOf(anchor, searchFrom);
      if (prevIdx < 0) break;

      const period = anchorStart - prevIdx;
      if (period >= REPETITION_MIN_BLOCK && end >= period * REPETITION_MIN_REPEATS) {
        const b1 = tail.slice(end - period, end);
        const b2 = tail.slice(end - period * 2, end - period);
        const b3 = tail.slice(end - period * 3, end - period * 2);
        if (b1 === b2 && b2 === b3) {
          // Ignore trivial separator banners (e.g. repeated spaces, dashes, or equals)
          const trimmed = b1.trim();
          if (trimmed.length >= 60 && new Set(trimmed).size >= 6) {
            return period;
          }
        }
      }
      searchFrom = prevIdx - 1;
    }
  }
  return null;
}

const DEFAULT_FREQUENCY_PENALTY = 0.2;

async function callOpenAICompatible(opts: {
  baseUrl: string;
  apiKey?: string;
  model: string;
  prompt: string;
  systemInstruction?: string;
  jsonMode?: boolean;
  timeoutMs?: number;
  idleTimeoutMs?: number;
  signal?: AbortSignal;
}): Promise<string> {
  const endpoint = buildChatCompletionsUrl(opts.baseUrl);
  const messages: { role: 'system' | 'user'; content: string }[] = [];
  if (opts.systemInstruction) {
    messages.push({ role: 'system', content: opts.systemInstruction });
  }
  messages.push({ role: 'user', content: opts.prompt });

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'text/event-stream, application/json',
  };
  if (opts.apiKey && opts.apiKey.trim()) {
    headers['Authorization'] = `Bearer ${opts.apiKey.trim()}`;
  }

  const totalTimeoutMs = opts.timeoutMs ?? DEFAULT_AI_TIMEOUT_MS;
  const idleTimeoutMs = opts.idleTimeoutMs ?? Math.min(AI_IDLE_TIMEOUT_MS, totalTimeoutMs);
  const controller = new AbortController();
  let totalTimer: ReturnType<typeof setTimeout> | undefined;
  let idleTimer: ReturnType<typeof setTimeout> | undefined;
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;

  const resetIdleTimer = () => {
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      controller.abort(createTimeoutError());
    }, idleTimeoutMs);
  };

  const onExternalAbort = () => {
    controller.abort(opts.signal?.reason ?? new DOMException('The operation was aborted', 'AbortError'));
  };

  if (opts.signal) {
    if (opts.signal.aborted) {
      throw opts.signal.reason ?? new DOMException('The operation was aborted', 'AbortError');
    }
    opts.signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  totalTimer = setTimeout(() => {
    controller.abort(createTimeoutError());
  }, totalTimeoutMs);
  resetIdleTimer();

  const doRequest = async (withJsonFormat: boolean, withFrequencyPenalty: boolean) => {
    resetIdleTimer();
    const body: Record<string, unknown> = {
      model: opts.model,
      messages,
      stream: true,
    };
    if (withFrequencyPenalty) {
      body.frequency_penalty = DEFAULT_FREQUENCY_PENALTY;
    }
    if (withJsonFormat) {
      body.response_format = { type: 'json_object' };
    }
    return fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  };

  try {
    let withJsonFormat = Boolean(opts.jsonMode);
    let withFrequencyPenalty = true;
    let res = await doRequest(withJsonFormat, withFrequencyPenalty);
    let errText = '';
    // Some OpenAI-compatible servers reject response_format or frequency_penalty with 400/422
    for (let retry = 0; retry < 2 && !res.ok && (res.status === 400 || res.status === 422); retry++) {
      errText = await res.text().catch(() => '');
      const lower = errText.toLowerCase();
      if (withFrequencyPenalty && (lower.includes('frequency_penalty') || lower.includes('frequency penalty'))) {
        withFrequencyPenalty = false;
      } else if (withJsonFormat) {
        withJsonFormat = false;
      } else if (withFrequencyPenalty) {
        withFrequencyPenalty = false;
      } else {
        break;
      }
      errText = '';
      res = await doRequest(withJsonFormat, withFrequencyPenalty);
    }
    if (!res.ok) {
      if (!errText) errText = await res.text().catch(() => '');
      throw new Error(`Endpoint HTTP ${res.status}${errText ? `: ${sanitizeError(errText)}` : ''}`);
    }

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    // Plain non-SSE JSON response (provider ignored stream: true)
    if (contentType.includes('application/json') || !res.body) {
      resetIdleTimer();
      const data = (await res.json()) as {
        choices?: { message?: { content?: unknown } }[];
        error?: { message?: string } | string;
      };
      return extractOpenAIJsonResponse(data);
    }

    reader = res.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let lineBuf = '';
    let rawAccum = '';
    let streamedText = '';
    let lastLoopCheckLen = 0;
    let sawSseData = false;

    const processLine = (rawLine: string) => {
      const trimmed = rawLine.trim();
      if (!trimmed || !trimmed.startsWith('data:')) return;
      sawSseData = true;
      const payload = trimmed.slice(5).trim();
      if (!payload || payload === '[DONE]') return;

      let parsed: {
        choices?: {
          delta?: { content?: unknown };
          message?: { content?: unknown };
        }[];
        error?: { message?: string } | string;
      };
      try {
        parsed = JSON.parse(payload);
      } catch {
        // Ignore non-JSON keepalive payloads
        return;
      }

      if (parsed.error) {
        throw new Error(typeof parsed.error === 'string' ? parsed.error : parsed.error.message || 'Provider error');
      }

      const deltaContent = parsed.choices?.[0]?.delta?.content;
      if (deltaContent !== undefined && deltaContent !== null) {
        streamedText += extractMessageContent(deltaContent);
        return;
      }
      const msgContent = parsed.choices?.[0]?.message?.content;
      if (msgContent !== undefined && msgContent !== null) {
        streamedText += extractMessageContent(msgContent);
      }
    };

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      resetIdleTimer();
      const chunk = decoder.decode(value, { stream: true });
      if (!sawSseData) rawAccum += chunk;
      lineBuf += chunk;
      const lines = lineBuf.split(/\r?\n/);
      lineBuf = lines.pop() ?? '';
      for (const line of lines) {
        processLine(line);
      }
      if (streamedText.length - lastLoopCheckLen >= REPETITION_CHECK_INTERVAL) {
        lastLoopCheckLen = streamedText.length;
        const loopPeriod = detectRepetitionLoop(streamedText);
        if (loopPeriod !== null) {
          const loopErr = new Error(
            `Model output entered a repetition loop (${loopPeriod}-char block repeated 3x); aborting stream for failover.`
          );
          controller.abort(loopErr);
          throw loopErr;
        }
      }
    }

    const tail = decoder.decode();
    if (tail) {
      if (!sawSseData) rawAccum += tail;
      lineBuf += tail;
    }
    if (lineBuf) processLine(lineBuf);

    if (!sawSseData && !streamedText.trim() && rawAccum.trim()) {
      let data: {
        choices?: { message?: { content?: unknown } }[];
        error?: { message?: string } | string;
      } | null = null;
      try {
        data = JSON.parse(rawAccum.trim());
      } catch {
        data = null;
      }
      if (data) {
        return extractOpenAIJsonResponse(data);
      }
    }

    if (!streamedText.trim()) {
      throw new Error('Provider returned an empty response.');
    }
    return streamedText.trim();
  } catch (err) {
    if (controller.signal.aborted && controller.signal.reason) {
      throw controller.signal.reason;
    }
    throw err;
  } finally {
    if (totalTimer) clearTimeout(totalTimer);
    if (idleTimer) clearTimeout(idleTimer);
    if (opts.signal) opts.signal.removeEventListener('abort', onExternalAbort);
    if (reader) {
      reader.cancel().catch(() => {});
    }
  }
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
  const primary: AiProviderId = keys.activeAiProvider || 'llm';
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
      idleTimeoutMs: opts.idleTimeoutMs,
      signal: opts.signal,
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
      idleTimeoutMs: opts.idleTimeoutMs,
      signal: opts.signal,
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
      idleTimeoutMs: opts.idleTimeoutMs,
      signal: opts.signal,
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
