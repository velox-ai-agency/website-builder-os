import type {
  AppBootstrap,
  Run,
  WebsiteBuild,
  ClientRecord,
  ClientMissionState,
  ConnectionItem,
  SettingsState,
  TrashItem,
  StoryData,
  VenariMessage,
  UiLang,
} from '../types';

const LANG_INDEX: Record<UiLang, number> = {
  en: -1,
  fr: 0,
  es: 1,
  de: 2,
  pt: 3,
  it: 4,
};

let i18nDict: Record<string, string[]> = {};
let i18nLoaded = false;

export async function loadI18n(): Promise<void> {
  if (i18nLoaded) return;
  try {
    const r = await fetch('/live/i18n.json');
    if (r.ok) {
      i18nDict = (await r.json()) as Record<string, string[]>;
      i18nLoaded = true;
    }
  } catch {
    // stay in English fallback
  }
}

export function tr(key: string, lang: UiLang = 'en'): string {
  if (lang === 'en') return key;
  const idx = LANG_INDEX[lang];
  const entry = i18nDict[key];
  if (entry && idx >= 0 && entry[idx]) return entry[idx];
  return key;
}

async function req<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  const text = await res.text();
  let json: unknown = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    throw new Error(text || `HTTP ${res.status}`);
  }
  if (!res.ok) {
    const errMsg =
      typeof json === 'object' && json && 'error' in json
        ? String((json as { error: string }).error)
        : `Request failed (${res.status})`;
    throw new Error(errMsg);
  }
  return json as T;
}

export const api = {
  bootstrap: () => req<AppBootstrap>('/api/bootstrap'),
  saveSettings: (patch: Partial<SettingsState>) =>
    req<SettingsState>('/api/settings', { method: 'POST', body: JSON.stringify(patch) }),
  saveModel: (model: string) =>
    req<SettingsState>('/api/model', { method: 'POST', body: JSON.stringify({ model }) }),
  checkUpdate: () => req<{ version: string; upToDate: boolean; checkedAt: string }>('/api/update'),

  // Connections
  connections: () => req<{ connections: ConnectionItem[] }>('/api/connections'),
  saveSerpKey: (key: string) =>
    req<{ ok: boolean; connections: ConnectionItem[] }>('/api/serpapi/key', { method: 'POST', body: JSON.stringify({ key }) }),
  saveNetlifyKey: (key: string) =>
    req<{ ok: boolean; connections: ConnectionItem[] }>('/api/netlify/key', { method: 'POST', body: JSON.stringify({ key }) }),
  saveHiggsfieldKey: (key: string) =>
    req<{ ok: boolean; connections: ConnectionItem[] }>('/api/higgsfield/key', { method: 'POST', body: JSON.stringify({ key }) }),
  toggleGoogleFlow: (connected: boolean, url?: string) =>
    req<{ ok: boolean; connections: ConnectionItem[] }>('/api/google-flow/toggle', { method: 'POST', body: JSON.stringify({ connected, url }) }),
  checkGoogleFlow: (bin?: string) =>
    req<{ ok: boolean; gflow: { installed: boolean; authenticated: boolean; bin: string; detail: string }; connections: ConnectionItem[] }>(
      '/api/google-flow/check',
      { method: 'POST', body: JSON.stringify({ bin }) }
    ),
  setDefaultImageProvider: (provider: 'google-flow' | 'higgsfield') =>
    req<{ ok: boolean; connections: ConnectionItem[] }>('/api/image-provider/default', { method: 'POST', body: JSON.stringify({ provider }) }),
  setDefaultAiProvider: (provider: 'gemini' | 'llm' | 'hermes') =>
    req<{ ok: boolean; settings: SettingsState; connections: ConnectionItem[] }>('/api/ai-provider/default', {
      method: 'POST',
      body: JSON.stringify({ provider }),
    }),
  saveLlmConfig: (payload: { baseUrl?: string; model?: string; apiKey?: string; clear?: boolean; clearKey?: boolean; test?: boolean; setDefault?: boolean }) =>
    req<{ ok: boolean; test?: { ok: boolean; message: string }; connections: ConnectionItem[] }>('/api/llm/config', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  testLlm: () =>
    req<{ ok: boolean; test: { ok: boolean; message: string }; connections: ConnectionItem[] }>('/api/llm/test', { method: 'POST' }),
  fetchLlmModels: (payload: { baseUrl?: string; apiKey?: string }) =>
    req<{ ok: boolean; models: string[] }>('/api/llm/models', { method: 'POST', body: JSON.stringify(payload) }),
  saveHermesConfig: (payload: { baseUrl?: string; model?: string; apiKey?: string; clear?: boolean; clearKey?: boolean; test?: boolean; setDefault?: boolean }) =>
    req<{ ok: boolean; test?: { ok: boolean; message: string }; connections: ConnectionItem[] }>('/api/hermes/config', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  testHermes: () =>
    req<{ ok: boolean; test: { ok: boolean; message: string }; connections: ConnectionItem[] }>('/api/hermes/test', { method: 'POST' }),
  fetchHermesModels: (payload: { baseUrl?: string; apiKey?: string }) =>
    req<{ ok: boolean; models: string[] }>('/api/hermes/models', { method: 'POST', body: JSON.stringify(payload) }),
  saveCloudflareConfig: (payload: { accountId?: string; token?: string; project?: string; clear?: boolean; setDefault?: boolean }) =>
    req<{ ok: boolean; connections: ConnectionItem[] }>('/api/cloudflare/config', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  setDefaultPublishProvider: (provider: 'cloudflare' | 'netlify') =>
    req<{ ok: boolean; connections: ConnectionItem[] }>('/api/publish-provider/default', {
      method: 'POST',
      body: JSON.stringify({ provider }),
    }),
  saveStitchConfig: (payload: { apiKey?: string; projectId?: string; modelId?: string; useByDefault?: boolean; clear?: boolean }) =>
    req<{ ok: boolean; verified?: { ok: boolean; projectCount: number; message: string }; connections: ConnectionItem[] }>('/api/stitch/config', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  testStitch: () =>
    req<{ ok: boolean; verified: { ok: boolean; projectCount: number; message: string }; connections: ConnectionItem[] }>('/api/stitch/test', {
      method: 'POST',
    }),
  setStitchDefault: (enabled: boolean) =>
    req<{ ok: boolean; connections: ConnectionItem[] }>('/api/stitch/default', {
      method: 'POST',
      body: JSON.stringify({ enabled }),
    }),
  saveC21Key: (key: string) =>
    req<{ ok: boolean; connections: ConnectionItem[] }>('/api/components/key', { method: 'POST', body: JSON.stringify({ key }) }),
  toggleMobbin: (connected: boolean) =>
    req<{ ok: boolean; connections: ConnectionItem[] }>('/api/mobbin/toggle', { method: 'POST', body: JSON.stringify({ connected }) }),
  saveTailnet: (url: string) =>
    req<{ ok: boolean; connections: ConnectionItem[] }>('/api/tailnet', { method: 'POST', body: JSON.stringify({ url }) }),

  // Uploads
  uploadInspiration: (dataUrl: string, name: string) =>
    req<{ ok: boolean; url: string; name: string }>('/api/inspiration/upload', {
      method: 'POST',
      body: JSON.stringify({ dataUrl, name }),
    }),

  // Runs
  listRuns: () => req<{ runs: Run[] }>('/api/runs'),
  getRun: (id: string) => req<{ run: Run }>(`/api/runs/${encodeURIComponent(id)}`),
  createRun: (payload: Record<string, unknown>) =>
    req<{ run: Run }>('/api/runs', { method: 'POST', body: JSON.stringify(payload) }),
  updateRun: (id: string, patch: Record<string, unknown>) =>
    req<{ run: Run }>(`/api/runs/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  searchRun: (id: string, opts?: { more?: boolean; extraNote?: string }) =>
    req<{ run: Run }>(`/api/runs/${encodeURIComponent(id)}/search`, { method: 'POST', body: JSON.stringify(opts || {}) }),
  stopRun: (id: string) => req<{ run: Run }>(`/api/runs/${encodeURIComponent(id)}/stop`, { method: 'POST' }),
  uploadFind: (id: string, payload: { dataUrl: string; name: string; title?: string; url?: string }) =>
    req<{ run: Run }>(`/api/runs/${encodeURIComponent(id)}/finds/upload`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  startQuestions: (id: string, round = 1) =>
    req<{ run: Run }>(`/api/runs/${encodeURIComponent(id)}/questions`, {
      method: 'POST',
      body: JSON.stringify({ round }),
    }),
  startBrief: (id: string) => req<{ run: Run }>(`/api/runs/${encodeURIComponent(id)}/brief`, { method: 'POST' }),
  startBuild: (id: string, payload: Record<string, unknown>) =>
    req<{ build: WebsiteBuild; run: Run }>(`/api/runs/${encodeURIComponent(id)}/build`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteRun: (id: string) => req<{ ok: boolean }>(`/api/runs/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  bulkDeleteRuns: (ids: string[]) =>
    req<{ ok: boolean; count: number }>('/api/runs/bulk-delete', { method: 'POST', body: JSON.stringify({ ids }) }),

  // Websites
  listWebsites: () => req<{ websites: WebsiteBuild[]; savedDesigns: { id: string; buildId: string; savedAt: string }[] }>('/api/websites'),
  stopWebsite: (id: string) => req<{ build: WebsiteBuild }>(`/api/websites/${encodeURIComponent(id)}/stop`, { method: 'POST' }),
  resumeWebsite: (id: string) => req<{ build: WebsiteBuild }>(`/api/websites/${encodeURIComponent(id)}/resume`, { method: 'POST' }),
  reviewWebsite: (id: string) => req<{ suggestions: WebsiteBuild['suggestions']; build: WebsiteBuild }>(`/api/websites/${encodeURIComponent(id)}/review`, { method: 'POST' }),
  publishWebsite: (id: string, provider?: 'cloudflare' | 'netlify') =>
    req<{ ok: boolean; mode: 'local' | 'netlify' | 'cloudflare'; previewUrl?: string; netlifyUrl?: string; cloudflareUrl?: string; message?: string; build?: WebsiteBuild }>(
      `/api/websites/${encodeURIComponent(id)}/publish`,
      { method: 'POST', body: JSON.stringify({ provider }) }
    ),
  attachCloudflareDomain: (id: string, domain: string) =>
    req<{ ok: boolean; domain: string; status: string; cnameTarget: string; build: WebsiteBuild }>(
      `/api/websites/${encodeURIComponent(id)}/domain`,
      { method: 'POST', body: JSON.stringify({ domain }) }
    ),
  unlinkWebsite: (id: string) => req<{ ok: boolean; build: WebsiteBuild }>(`/api/websites/${encodeURIComponent(id)}/unlink`, { method: 'POST' }),
  toggleSaveDesign: (buildId: string) =>
    req<{ savedDesigns: { id: string; buildId: string; savedAt: string }[]; saved: boolean }>('/api/designs/save', {
      method: 'POST',
      body: JSON.stringify({ buildId }),
    }),
  writeEmail: (payload: { buildId: string; recipientName?: string; price?: string; currency?: string; cadence?: string; note?: string; link?: string; saveToClientId?: string }) =>
    req<{ subject: string; body: string; savedClient?: ClientRecord }>('/api/websites/email', { method: 'POST', body: JSON.stringify(payload) }),
  getStory: (id: string) => req<{ story: StoryData }>(`/api/websites/${encodeURIComponent(id)}/story`),
  optimizeWebsiteSeo: (id: string, payload?: { filesOnly?: boolean; keyword?: string; location?: string }) =>
    req<{ ok: boolean; build: WebsiteBuild; seoReport: import('../types').SeoAuditReport }>(
      `/api/websites/${encodeURIComponent(id)}/seo`,
      { method: 'POST', body: JSON.stringify(payload || {}) }
    ),
  deleteWebsite: (id: string) => req<{ ok: boolean }>(`/api/websites/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  bulkDeleteWebsites: (ids: string[]) =>
    req<{ ok: boolean; count: number }>('/api/websites/bulk-delete', { method: 'POST', body: JSON.stringify({ ids }) }),

  // Trash
  listTrash: () => req<{ runs: TrashItem[]; websites: TrashItem[] }>('/api/trash'),
  restoreTrash: (kind: 'run' | 'website', id: string) =>
    req<{ ok: boolean; trash: { runs: TrashItem[]; websites: TrashItem[] } }>('/api/trash/restore', {
      method: 'POST',
      body: JSON.stringify({ kind, id }),
    }),
  deleteTrashForever: (kind: 'run' | 'website', id: string) =>
    req<{ ok: boolean; trash: { runs: TrashItem[]; websites: TrashItem[] } }>(`/api/trash/${kind}/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  // Places & Clients
  countries: () => req<{ countries: { code: string; name: string }[] }>('/api/places/countries'),
  towns: (country: string, q: string, limit = 12) =>
    req<{ towns: { name: string; region: string; pop: number }[] }>(
      `/api/places/towns?country=${encodeURIComponent(country)}&q=${encodeURIComponent(q)}&limit=${limit}`
    ),
  clients: () => req<{ clients: ClientRecord[]; mission: ClientMissionState }>('/api/clients'),
  startMission: (payload: { businessType: string; country: string; city: string; pages: number }) =>
    req<{ mission: ClientMissionState; clients: ClientRecord[] }>('/api/clients/mission', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  designForClient: (id: string, reuseBuildId?: string) =>
    req<{ client: ClientRecord; run?: Run; build?: WebsiteBuild }>(`/api/clients/${encodeURIComponent(id)}/design`, {
      method: 'POST',
      body: JSON.stringify(reuseBuildId ? { reuseBuildId } : {}),
    }),
  updateClient: (id: string, patch: { pipelineStage?: ClientRecord['pipelineStage']; emailStatus?: ClientRecord['emailStatus']; email?: string }) =>
    req<{ client: ClientRecord }>(`/api/clients/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  // Venari Chat
  venariGet: () => req<{ messages: VenariMessage[] }>('/api/venari'),
  venariSend: (text: string, ctx?: { runId?: string; tab?: string }) =>
    req<{ messages: VenariMessage[] }>('/api/venari/send', { method: 'POST', body: JSON.stringify({ text, ...ctx }) }),
  venariNew: () => req<{ messages: VenariMessage[] }>('/api/venari/new', { method: 'POST' }),
};

export function relTime(iso?: string): string {
  if (!iso) return '';
  const diff = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diff < 10) return 'just now';
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export function formatElapsed(iso?: string): string {
  if (!iso) return '0:00';
  const secs = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}

export function safeExternalUrl(url?: string): string | undefined {
  if (!url) return undefined;
  try {
    const u = new URL(url, window.location.origin);
    if (u.protocol === 'http:' || u.protocol === 'https:') return u.href;
    return undefined;
  } catch {
    return undefined;
  }
}
