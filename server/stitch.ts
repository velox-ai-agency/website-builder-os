/**
 * Google Stitch remote MCP client (https://stitch.googleapis.com/mcp).
 * Uses standard JSON-RPC 2.0 `tools/call` over Streamable HTTP with X-Goog-Api-Key
 * so credentials remain strictly server-side and zero heavy SDK dependencies are needed.
 */

const STITCH_MCP_URL = 'https://stitch.googleapis.com/mcp';
export const STITCH_GENERATE_TIMEOUT_MS = 240_000;

function redactKey(text: string, apiKey?: string): string {
  let out = String(text || '');
  if (apiKey && apiKey.length >= 6) {
    out = out.split(apiKey).join('[redacted]');
  }
  return out.replace(/AIza[A-Za-z0-9_-]{16,}/g, '[redacted]').replace(/sk-[A-Za-z0-9_-]{12,}/g, '[redacted]');
}

function cleanProjectId(raw?: string): string {
  return String(raw || '')
    .trim()
    .replace(/^projects\//i, '')
    .replace(/[^a-zA-Z0-9._-]/g, '');
}

async function parseMcpResponse(res: Response, apiKey: string): Promise<Record<string, unknown>> {
  const ct = res.headers.get('content-type') || '';
  const raw = await res.text();
  if (!res.ok) {
    throw new Error(`Google Stitch HTTP ${res.status}: ${redactKey(raw.slice(0, 260), apiKey)}`);
  }

  let jsonText = raw;
  if (ct.includes('text/event-stream')) {
    const dataLines = raw
      .split(/\r?\n/)
      .filter((l) => l.startsWith('data:'))
      .map((l) => l.slice(5).trim())
      .filter((l) => l && l !== '[DONE]');
    jsonText = dataLines[dataLines.length - 1] || '';
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(jsonText) as Record<string, unknown>;
  } catch {
    throw new Error(`Unexpected response from Google Stitch: ${redactKey(raw.slice(0, 200), apiKey)}`);
  }

  if (parsed.error && typeof parsed.error === 'object') {
    const errObj = parsed.error as { message?: string; code?: number };
    throw new Error(`Google Stitch error: ${redactKey(errObj.message || JSON.stringify(errObj), apiKey)}`);
  }

  const result = (parsed.result || parsed) as Record<string, unknown>;
  if (result.isError) {
    const content = Array.isArray(result.content) ? result.content : [];
    const msg = content
      .map((c) => (c && typeof c === 'object' && 'text' in c ? String((c as { text: unknown }).text) : ''))
      .filter(Boolean)
      .join(' ');
    throw new Error(`Google Stitch tool error: ${redactKey(msg || 'Unknown error', apiKey)}`);
  }

  return result;
}

function extractPayload(result: Record<string, unknown>): unknown {
  if (result.structuredContent !== undefined) return result.structuredContent;
  const content = Array.isArray(result.content) ? result.content : [];
  for (const item of content) {
    if (item && typeof item === 'object' && 'text' in item) {
      const text = String((item as { text: unknown }).text || '').trim();
      if (!text) continue;
      try {
        return JSON.parse(text);
      } catch {
        return { text };
      }
    }
  }
  return result;
}

export async function callStitchMcp(
  apiKey: string,
  toolName: string,
  args: Record<string, unknown>,
  timeoutMs = 25000
): Promise<unknown> {
  const key = apiKey.trim();
  if (!key) throw new Error('Google Stitch API key is required.');

  const res = await fetch(STITCH_MCP_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      'X-Goog-Api-Key': key,
    },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: Date.now(),
      method: 'tools/call',
      params: {
        name: toolName,
        arguments: args,
      },
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });

  const result = await parseMcpResponse(res, key);
  return extractPayload(result);
}

export async function verifyStitchApiKey(apiKey: string): Promise<{ ok: boolean; projectCount: number; message: string }> {
  const payload = (await callStitchMcp(apiKey, 'list_projects', {}, 20000)) as Record<string, unknown> | unknown[];
  const projects = Array.isArray(payload)
    ? payload
    : Array.isArray((payload as Record<string, unknown>)?.projects)
      ? ((payload as Record<string, unknown>).projects as unknown[])
      : [];
  return {
    ok: true,
    projectCount: projects.length,
    message: `Connected to Google Stitch (${projects.length} project${projects.length === 1 ? '' : 's'})`,
  };
}

function findDeep(obj: unknown, predicate: (k: string, v: unknown) => boolean, depth = 0): unknown {
  if (!obj || typeof obj !== 'object' || depth > 8) return undefined;
  if (Array.isArray(obj)) {
    for (const item of obj) {
      const hit = findDeep(item, predicate, depth + 1);
      if (hit !== undefined) return hit;
    }
    return undefined;
  }
  const rec = obj as Record<string, unknown>;
  for (const [k, v] of Object.entries(rec)) {
    if (predicate(k, v)) return v;
  }
  for (const v of Object.values(rec)) {
    const hit = findDeep(v, predicate, depth + 1);
    if (hit !== undefined) return hit;
  }
  return undefined;
}

function extractAssetUrl(node: unknown): string | undefined {
  if (!node) return undefined;
  if (typeof node === 'string' && /^https:\/\//i.test(node.trim())) return node.trim();
  if (typeof node === 'object') {
    const r = node as Record<string, unknown>;
    for (const key of ['downloadUrl', 'download_url', 'uri', 'url']) {
      const val = r[key];
      if (typeof val === 'string' && /^https:\/\//i.test(val.trim())) return val.trim();
    }
  }
  return undefined;
}

function extractInlineHtml(node: unknown): string | undefined {
  if (!node) return undefined;
  if (typeof node === 'string' && (node.includes('<html') || node.includes('<body') || node.includes('<!doctype'))) {
    return node;
  }
  if (typeof node === 'object') {
    const r = node as Record<string, unknown>;
    for (const key of ['content', 'html', 'code', 'text']) {
      const val = r[key];
      if (typeof val === 'string' && (val.includes('<html') || val.includes('<body') || val.includes('<!doctype') || val.includes('<div'))) {
        return val;
      }
    }
  }
  return undefined;
}

export interface StitchGenerateResult {
  projectId: string;
  screenId?: string;
  html: string;
  screenshotBuffer?: Buffer;
  screenshotMime?: string;
}

export async function generateWithStitch(opts: {
  apiKey: string;
  projectId?: string;
  title: string;
  prompt: string;
  deviceType?: 'DESKTOP' | 'MOBILE';
  modelId?: string;
}): Promise<StitchGenerateResult> {
  const apiKey = opts.apiKey.trim();
  let projectId = cleanProjectId(opts.projectId);

  if (!projectId) {
    const created = (await callStitchMcp(
      apiKey,
      'create_project',
      { title: opts.title.slice(0, 80) || 'Website Builder OS Project' },
      25000
    )) as Record<string, unknown>;
    const rawId =
      findDeep(created, (k, v) => (k === 'name' || k === 'projectId' || k === 'id') && typeof v === 'string' && v.trim().length > 0);
    projectId = cleanProjectId(typeof rawId === 'string' ? rawId : '');
    if (!projectId) {
      throw new Error('Google Stitch did not return a project ID.');
    }
  }

  const genArgs: Record<string, unknown> = {
    projectId,
    prompt: opts.prompt.slice(0, 6000),
    deviceType: opts.deviceType || 'DESKTOP',
  };
  if (opts.modelId && opts.modelId.trim()) {
    genArgs.modelId = opts.modelId.trim();
  }

  const generated = await callStitchMcp(apiKey, 'generate_screen_from_text', genArgs, STITCH_GENERATE_TIMEOUT_MS);

  const screenIdVal = findDeep(
    generated,
    (k, v) => (k === 'screenId' || k === 'id') && typeof v === 'string' && v.trim().length > 0
  );
  const screenId = typeof screenIdVal === 'string' ? screenIdVal.replace(/^.*\/screens\//i, '') : undefined;

  const htmlNode = findDeep(generated, (k) => k === 'htmlCode' || k === 'html_code');
  const screenshotNode = findDeep(generated, (k) => k === 'screenshot');

  let html = extractInlineHtml(htmlNode) || '';
  const htmlUrl = extractAssetUrl(htmlNode);
  if (!html && htmlUrl) {
    const htmlRes = await fetch(htmlUrl, { signal: AbortSignal.timeout(30000) });
    if (!htmlRes.ok) {
      throw new Error(`Could not download Google Stitch HTML (${htmlRes.status}).`);
    }
    html = await htmlRes.text();
  }

  if (!html || (!html.toLowerCase().includes('<html') && !html.toLowerCase().includes('<body') && !html.toLowerCase().includes('<div'))) {
    throw new Error('Google Stitch returned a screen without downloadable HTML code.');
  }

  let screenshotBuffer: Buffer | undefined;
  let screenshotMime: string | undefined;
  const screenshotUrl = extractAssetUrl(screenshotNode);
  if (screenshotUrl) {
    try {
      const imgRes = await fetch(screenshotUrl, { signal: AbortSignal.timeout(25000) });
      if (imgRes.ok) {
        screenshotBuffer = Buffer.from(await imgRes.arrayBuffer());
        screenshotMime = imgRes.headers.get('content-type') || 'image/png';
      }
    } catch {
      // Screenshot is optional; keep HTML output
    }
  }

  return {
    projectId,
    screenId,
    html,
    screenshotBuffer,
    screenshotMime,
  };
}
