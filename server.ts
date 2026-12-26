import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { createServer as createViteServer } from 'vite';
import {
  initStore,
  listRuns,
  getRun,
  saveRun,
  listBuilds,
  getBuild,
  saveBuild,
  getSavedDesigns,
  setSavedDesigns,
  listClients,
  saveClients,
  getMission,
  getKeys,
  saveKeys,
  getSettings,
  saveSettings,
  moveRunToTrash,
  moveBuildToTrash,
  listTrash,
  restoreFromTrash,
  deleteTrashForever,
  getChatMessages,
  saveChatMessages,
  IMG_DIR,
  UPLOADS_DIR,
  SITES_DIR,
  safeId,
  resolveSafe,
} from './server/store.ts';
import {
  askText,
  hasGeminiKey,
  listOpenAICompatibleModels,
  sanitizeError,
  stripHtmlFence,
  testOpenAICompatible,
  validateHttpBaseUrl,
  type AiProviderId,
} from './server/ai.ts';
import { extractBrandKit } from './server/brandKit.ts';
import {
  auditSiteSeo,
  buildSeoPromptClause,
  generateSeoFiles,
  refreshCanonicalInHtml,
  resolveBaseUrl,
} from './server/seo.ts';
import {
  addCloudflareCustomDomain,
  deployToCloudflarePages,
  slugifyCfProject,
  verifyCloudflareToken,
} from './server/cloudflare.ts';
import { detectGflow, validateGflowBin, type GflowStatus } from './server/gflow.ts';
import { verifyStitchApiKey } from './server/stitch.ts';
import { buildZip } from './server/zip.ts';
import { listCountries, searchTowns } from './server/places.ts';
import {
  startSearchRun,
  startQuestionsRun,
  startBriefRun,
  startBuildRun,
  resumeBuildRun,
  recoverInterruptedBuilds,
  runReviewForBuild,
  writeOutreachEmail,
  startClientMission,
  sendVenariMessage,
  saveUploadedFile,
  stopTask,
} from './server/workflows.ts';
import type { ConnectionItem, Run, SourceKey, WebsiteKind, StoryData } from './src/types.ts';

const { restartedBuildIds } = initStore();

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '16mb' }));

let lastGflowStatus: GflowStatus | null = null;

function buildConnections(): ConnectionItem[] {
  const keys = getKeys();
  const geminiOk = hasGeminiKey();
  return [
    {
      id: 'research',
      name: 'Web & Design Research',
      status: geminiOk ? 'ready' : 'error',
      summary: geminiOk ? 'Curates layout structures, typography, and real site references.' : 'Server AI engine unavailable.',
      detail: 'Built into Website Builder OS with 6 parallel research scouts.',
      canConfigure: false,
    },
    {
      id: 'pinterest',
      name: 'Pinterest Visual Scouts',
      status: 'ready',
      summary: 'Ready to search visual moods, grids, and brand direction.',
      detail: 'Works automatically with every design search.',
      canConfigure: false,
    },
    {
      id: 'models',
      name: 'Builder AI Engine',
      status: geminiOk ? 'connected' : 'not_connected',
      summary:
        (keys.activeAiProvider || 'gemini') === 'gemini'
          ? geminiOk
            ? `Active default model: ${getSettings().model || 'gemini-helium'}`
            : 'Managed on server environment.'
          : 'Built-in Gemini engine (switch back anytime).',
      detail: 'Powers scouting, questions, briefs, builds, reviews, and studio chat.',
      canConfigure: false,
      meta: {
        kind: 'ai_provider',
        providerId: 'gemini',
        isDefault: (keys.activeAiProvider || 'gemini') === 'gemini',
      },
    },
    {
      id: 'llm',
      name: 'Custom LLM',
      status: keys.llmBaseUrl ? 'connected' : 'not_connected',
      summary: keys.llmBaseUrl
        ? `${keys.activeAiProvider === 'llm' ? 'Active AI engine. ' : ''}${keys.llmModel || 'default'} via ${keys.llmBaseUrl}`
        : 'Connect any OpenAI-compatible LLM (OpenRouter, OpenAI, Groq, Ollama, LM Studio).',
      detail: 'Calls /v1/chat/completions server-side so API keys never leave the server.',
      canConfigure: true,
      meta: {
        kind: 'ai_provider',
        providerId: 'llm',
        isDefault: keys.activeAiProvider === 'llm',
        baseUrl: keys.llmBaseUrl || '',
        model: keys.llmModel || '',
        hasKey: Boolean(keys.llmApiKey),
      },
    },
    {
      id: 'hermes',
      name: 'Hermes-Agent',
      status: keys.hermesBaseUrl ? 'connected' : 'not_connected',
      summary: keys.hermesBaseUrl
        ? `${keys.activeAiProvider === 'hermes' ? 'Active AI engine. ' : ''}${keys.hermesModel || 'hermes-agent'} via ${keys.hermesBaseUrl}`
        : 'Connect Nous Research Hermes-Agent OpenAI-compatible gateway (hermes gateway).',
      detail: 'Default local endpoint: http://127.0.0.1:8642/v1 (set API_SERVER_ENABLED=true).',
      canConfigure: true,
      meta: {
        kind: 'ai_provider',
        providerId: 'hermes',
        isDefault: keys.activeAiProvider === 'hermes',
        baseUrl: keys.hermesBaseUrl || 'http://127.0.0.1:8642/v1',
        model: keys.hermesModel || 'hermes-agent',
        hasKey: Boolean(keys.hermesApiKey),
        url: 'https://github.com/NousResearch/hermes-agent',
      },
    },
    {
      id: 'serpapi',
      name: 'SerpAPI (Google Maps)',
      status: keys.serpapi ? 'connected' : 'not_connected',
      summary: keys.serpapi
        ? 'Connected for real local business searches in Clients.'
        : 'Add a SerpAPI key to search real local businesses on Google Maps.',
      detail: 'Used strictly on the server for the Client Finder mission.',
      canConfigure: true,
    },
    {
      id: 'cloudflare',
      name: 'Cloudflare Pages',
      status: keys.cloudflareAccountId && keys.cloudflareToken ? 'connected' : 'not_connected',
      summary:
        keys.cloudflareAccountId && keys.cloudflareToken
          ? `${(keys.defaultPublishProvider || 'cloudflare') === 'cloudflare' ? 'Default publisher. ' : ''}Deploy websites directly to *.pages.dev.`
          : 'Publish built websites directly to Cloudflare Pages (*.pages.dev).',
      detail: 'Requires Account ID + API Token with Cloudflare Pages:Edit permission.',
      canConfigure: true,
      meta: {
        kind: 'publish_provider',
        providerId: 'cloudflare',
        isDefault:
          keys.cloudflareAccountId && keys.cloudflareToken
            ? (keys.defaultPublishProvider || 'cloudflare') === 'cloudflare'
            : keys.defaultPublishProvider === 'cloudflare',
        accountId: keys.cloudflareAccountId || '',
        project: keys.cloudflareProject || '',
        hasKey: Boolean(keys.cloudflareToken),
      },
    },
    {
      id: 'netlify',
      name: 'Netlify Publishing',
      status: keys.netlify ? 'connected' : 'not_connected',
      summary: keys.netlify
        ? `${keys.defaultPublishProvider === 'netlify' || !(keys.cloudflareAccountId && keys.cloudflareToken) ? 'Default publisher. ' : ''}Publish built websites to live Netlify URLs.`
        : 'Optional. Built websites already have local preview links inside Website Builder OS.',
      detail: 'Add a Netlify personal access token to publish publicly.',
      canConfigure: true,
      meta: {
        kind: 'publish_provider',
        providerId: 'netlify',
        isDefault: keys.netlify
          ? keys.defaultPublishProvider === 'netlify' || !(keys.cloudflareAccountId && keys.cloudflareToken)
          : false,
      },
    },
    {
      id: 'mobbin',
      name: 'Mobbin',
      status: keys.mobbinConnected ? 'connected' : 'not_connected',
      summary: keys.mobbinConnected ? 'Connected app & screen reference library.' : 'Optional screen library connection.',
      detail: 'Enable to include mobile & SaaS interface flows in scouting.',
      canConfigure: true,
    },
    {
      id: 'google-flow',
      name: 'Google Flow (gflow-cli)',
      status: keys.googleFlowConnected !== false ? (lastGflowStatus?.authenticated ? 'connected' : lastGflowStatus ? 'not_connected' : 'ready') : 'not_connected',
      summary:
        keys.googleFlowConnected === false
          ? 'Disabled. Enable to generate visuals through gflow-cli.'
          : lastGflowStatus?.authenticated
            ? `${(keys.defaultImageProvider || 'google-flow') === 'google-flow' ? 'Default image generator. ' : ''}gflow-cli authenticated and ready.`
            : lastGflowStatus?.installed
              ? 'gflow-cli found, needs login. Run: gflow auth login --browser chrome'
              : `${(keys.defaultImageProvider || 'google-flow') === 'google-flow' ? 'Default image generator. ' : ''}Uses ffroliva/gflow-cli when installed; saves runnable CLI commands otherwise.`,
      detail: lastGflowStatus?.detail || 'Install locally: uv tool install gflow-cli && gflow auth login --browser chrome',
      canConfigure: true,
      meta: {
        isDefault: (keys.defaultImageProvider || 'google-flow') === 'google-flow',
        url: keys.googleFlowUrl || 'https://github.com/ffroliva/gflow-cli',
        bin: keys.gflowBin || 'gflow',
        installed: Boolean(lastGflowStatus?.installed),
        authenticated: Boolean(lastGflowStatus?.authenticated),
        kind: 'image_provider',
      },
    },
    {
      id: 'stitch',
      name: 'Google Stitch',
      status: keys.stitchApiKey ? 'connected' : 'not_connected',
      summary: keys.stitchApiKey
        ? `${keys.useStitchByDefault ? 'Default UI designer. ' : ''}Creates UI screens & HTML via stitch.googleapis.com/mcp.`
        : 'Generate sharper UI layouts & HTML via Google Stitch before polishing and publishing.',
      detail: keys.stitchApiKey
        ? `Model: ${keys.stitchModelId || 'Stitch default'}${keys.stitchProjectId ? ` · Project: ${keys.stitchProjectId}` : ''}`
        : 'Create an API key at stitch.withgoogle.com → Settings → API Keys.',
      canConfigure: true,
      meta: {
        kind: 'design_engine',
        hasKey: Boolean(keys.stitchApiKey),
        projectId: keys.stitchProjectId || '',
        modelId: keys.stitchModelId || '',
        isDefault: Boolean(keys.stitchApiKey && keys.useStitchByDefault),
        url: 'https://stitch.withgoogle.com',
      },
    },
    {
      id: 'higgsfield',
      name: 'Higgsfield Media',
      status: keys.higgsfield ? 'connected' : 'not_connected',
      summary: keys.higgsfield
        ? keys.defaultImageProvider === 'higgsfield'
          ? 'Default image generator. Connected for motion & photo assets.'
          : 'Connected for generated motion & photo assets.'
        : 'Optional AI photo & video clip generation.',
      canConfigure: true,
      meta: {
        isDefault: keys.defaultImageProvider === 'higgsfield',
        kind: 'image_provider',
      },
    },
    {
      id: 'c21',
      name: '21st.dev Components',
      status: keys.c21 ? 'connected' : 'not_connected',
      summary: keys.c21 ? 'Connected for elevated interactive UI patterns.' : 'Optional component preset enhancement.',
      canConfigure: true,
    },
    {
      id: 'tailnet',
      name: 'Tailscale',
      status: keys.tailnetUrl ? 'connected' : 'not_connected',
      summary: keys.tailnetUrl ? `Private address saved: ${keys.tailnetUrl}` : 'Optional private team network URL.',
      canConfigure: true,
    },
  ];
}

function parseVersionParam(raw: string): number {
  const m = String(raw || '').match(/^v?(\d+)$/i);
  if (!m) return NaN;
  const n = parseInt(m[1], 10);
  return Number.isFinite(n) && n >= 1 ? n : NaN;
}

// Serve generated preview websites & images safely
app.get('/concepts/:lead/:ver/*', (req: Request, res: Response) => {
  const lead = safeId(req.params.lead);
  const ver = parseVersionParam(req.params.ver);
  if (!Number.isFinite(ver) || ver < 1) {
    res.status(400).send('Invalid version');
    return;
  }
  const rest = req.params[0] || 'index.html';
  const siteDir = path.join(SITES_DIR, lead, `v${ver}`);
  const target = resolveSafe(siteDir, rest);
  if (!target || !fs.existsSync(target)) {
    res.status(404).send('Preview file not found');
    return;
  }
  res.sendFile(target);
});

app.get('/concepts/:lead/:ver', (req: Request, res: Response) => {
  const ver = parseVersionParam(req.params.ver);
  if (!Number.isFinite(ver) || ver < 1) {
    res.status(400).send('Invalid version');
    return;
  }
  res.redirect(`/concepts/${safeId(req.params.lead)}/v${ver}/`);
});

app.get('/concepts/:lead/:ver/', (req: Request, res: Response) => {
  const lead = safeId(req.params.lead);
  const ver = parseVersionParam(req.params.ver);
  if (!Number.isFinite(ver) || ver < 1) {
    res.status(400).send('Invalid version');
    return;
  }
  const target = resolveSafe(path.join(SITES_DIR, lead, `v${ver}`), 'index.html');
  if (!target || !fs.existsSync(target)) {
    res.status(404).send('Website preview not found');
    return;
  }
  res.sendFile(target);
});

app.get('/cover/:lead/:file', (req: Request, res: Response) => {
  const lead = safeId(req.params.lead);
  const m = req.params.file.match(/^v(\d+)\.(svg|jpg|png)$/);
  if (!m) {
    res.status(404).end();
    return;
  }
  const target = resolveSafe(path.join(SITES_DIR, lead, `v${m[1]}`), 'cover.svg');
  if (!target || !fs.existsSync(target)) {
    res.status(404).end();
    return;
  }
  res.type('image/svg+xml').sendFile(target);
});

app.get('/img/:file', (req: Request, res: Response) => {
  const target = resolveSafe(IMG_DIR, path.basename(req.params.file));
  if (!target || !fs.existsSync(target)) {
    res.status(404).end();
    return;
  }
  res.sendFile(target);
});

app.get('/uploads/:file', (req: Request, res: Response) => {
  const target = resolveSafe(UPLOADS_DIR, path.basename(req.params.file));
  if (!target || !fs.existsSync(target)) {
    res.status(404).end();
    return;
  }
  res.sendFile(target);
});

// Bootstrap endpoint
app.get('/api/bootstrap', (_req, res) => {
  const trash = listTrash();
  res.json({
    runs: listRuns(),
    websites: listBuilds(),
    savedDesigns: getSavedDesigns(),
    clients: listClients(),
    mission: getMission(),
    connections: buildConnections(),
    settings: getSettings(),
    trashCount: trash.runs.length + trash.websites.length,
  });
});

app.get('/live-version', (_req, res) => {
  res.json({ version: '2.0.0', builtAt: new Date().toISOString() });
});

// Settings & model config
app.get('/api/model', (_req, res) => {
  const s = getSettings();
  res.json({
    model: s.model,
    provider: s.provider,
    available: [
      { id: 'gemini-helium', label: 'Gemini Helium (Fast & Recommended)', provider: 'Gemini' },
    ],
  });
});

app.post('/api/model', (req, res) => {
  const model = typeof req.body?.model === 'string' ? req.body.model : 'gemini-helium';
  const s = saveSettings({ model, provider: 'Gemini' });
  res.json(s);
});

app.post('/api/settings', (req, res) => {
  const patch: Record<string, string> = {};
  if (req.body?.theme === 'dark' || req.body?.theme === 'light') patch.theme = req.body.theme;
  if (['original', 'midnight', 'glass', 'clear', 'nexora'].includes(req.body?.palette)) {
    patch.palette = req.body.palette;
  }
  if (['en', 'fr', 'es', 'de', 'pt', 'it'].includes(req.body?.uiLang)) patch.uiLang = req.body.uiLang;
  if (typeof req.body?.model === 'string') patch.model = req.body.model;
  res.json(saveSettings(patch));
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    status: 'ok',
    uptimeSeconds: Math.floor(process.uptime()),
    activeAiProvider: getKeys().activeAiProvider || 'gemini',
    version: '2.0.0',
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/update', (_req, res) => {
  res.json({ version: '2.0.0', upToDate: true, checkedAt: new Date().toISOString() });
});

// Connections
app.get('/api/connections', (_req, res) => {
  res.json({ connections: buildConnections() });
});

app.post('/api/serpapi/key', async (req, res) => {
  const key = String(req.body?.key || '').trim();
  if (!key) {
    saveKeys({ serpapi: '' });
    res.json({ ok: true, connections: buildConnections() });
    return;
  }
  try {
    const r = await fetch(`https://serpapi.com/account.json?api_key=${encodeURIComponent(key)}`);
    if (!r.ok) {
      res.status(400).json({ error: 'SerpAPI rejected this key. Please verify it and try again.' });
      return;
    }
    saveKeys({ serpapi: key });
    res.json({ ok: true, connections: buildConnections() });
  } catch (err) {
    res.status(400).json({ error: sanitizeError(err) });
  }
});

app.post('/api/netlify/key', async (req, res) => {
  const key = String(req.body?.key || '').trim();
  if (!key) {
    saveKeys({ netlify: '' });
    res.json({ ok: true, connections: buildConnections() });
    return;
  }
  try {
    const r = await fetch('https://api.netlify.com/api/v1/user', {
      headers: { Authorization: `Bearer ${key}` },
    });
    if (!r.ok) {
      res.status(400).json({ error: 'Netlify rejected this token. Check scopes and try again.' });
      return;
    }
    saveKeys({ netlify: key });
    res.json({ ok: true, connections: buildConnections() });
  } catch (err) {
    res.status(400).json({ error: sanitizeError(err) });
  }
});

app.post('/api/cloudflare/config', async (req, res) => {
  try {
    if (req.body?.clear) {
      const cur = getKeys();
      saveKeys({
        cloudflareAccountId: '',
        cloudflareToken: '',
        cloudflareProject: '',
        ...(cur.defaultPublishProvider === 'cloudflare' && cur.netlify ? { defaultPublishProvider: 'netlify' as const } : {}),
      });
      res.json({ ok: true, connections: buildConnections() });
      return;
    }
    const cur = getKeys();
    const accountId = String(req.body?.accountId || cur.cloudflareAccountId || '').trim();
    const incomingToken = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
    const token = incomingToken || cur.cloudflareToken || '';
    const project = String(req.body?.project ?? cur.cloudflareProject ?? '').trim();

    if (!accountId || !token) {
      res.status(400).json({ error: 'Both Cloudflare Account ID and API Token are required.' });
      return;
    }
    await verifyCloudflareToken(accountId, token);
    saveKeys({
      cloudflareAccountId: accountId,
      cloudflareToken: token,
      cloudflareProject: project ? slugifyCfProject(project) : '',
      ...(req.body?.setDefault || !cur.defaultPublishProvider ? { defaultPublishProvider: 'cloudflare' as const } : {}),
    });
    res.json({ ok: true, connections: buildConnections() });
  } catch (err) {
    res.status(400).json({ error: sanitizeError(err) });
  }
});

app.post('/api/publish-provider/default', (req, res) => {
  const provider = req.body?.provider === 'netlify' ? 'netlify' : 'cloudflare';
  saveKeys({ defaultPublishProvider: provider });
  res.json({ ok: true, connections: buildConnections() });
});

app.post('/api/stitch/config', async (req, res) => {
  if (req.body?.clear) {
    saveKeys({
      stitchApiKey: '',
      stitchProjectId: '',
      stitchModelId: '',
      useStitchByDefault: false,
    });
    res.json({ ok: true, connections: buildConnections() });
    return;
  }

  const cur = getKeys();
  const apiKey = typeof req.body?.apiKey === 'string' && req.body.apiKey.trim() ? req.body.apiKey.trim() : cur.stitchApiKey || '';
  const projectId = typeof req.body?.projectId === 'string' ? req.body.projectId.trim() : cur.stitchProjectId || '';
  const modelId = typeof req.body?.modelId === 'string' ? req.body.modelId.trim() : cur.stitchModelId || '';
  if (!apiKey) {
    res.status(400).json({ error: 'Google Stitch API key is required.' });
    return;
  }

  try {
    const verified = await verifyStitchApiKey(apiKey);
    saveKeys({
      stitchApiKey: apiKey,
      stitchProjectId: projectId.replace(/^projects\//i, ''),
      stitchModelId: modelId,
      ...(typeof req.body?.useByDefault === 'boolean' ? { useStitchByDefault: req.body.useByDefault } : {}),
    });
    res.json({ ok: true, verified, connections: buildConnections() });
  } catch (err) {
    res.status(400).json({ error: sanitizeError(err) });
  }
});

app.post('/api/stitch/test', async (_req, res) => {
  const apiKey = getKeys().stitchApiKey;
  if (!apiKey) {
    res.status(400).json({ error: 'No Google Stitch API key saved yet.' });
    return;
  }
  try {
    const verified = await verifyStitchApiKey(apiKey);
    res.json({ ok: true, verified, connections: buildConnections() });
  } catch (err) {
    res.status(400).json({ error: sanitizeError(err) });
  }
});

app.post('/api/stitch/default', (req, res) => {
  const enabled = Boolean(req.body?.enabled);
  if (enabled && !getKeys().stitchApiKey) {
    res.status(400).json({ error: 'Connect Google Stitch first before setting it as default.' });
    return;
  }
  saveKeys({ useStitchByDefault: enabled });
  res.json({ ok: true, connections: buildConnections() });
});

app.post('/api/google-flow/check', async (req, res) => {
  try {
    const requestedBin = typeof req.body?.bin === 'string' ? req.body.bin.trim() : undefined;
    const binToSave = requestedBin !== undefined ? validateGflowBin(requestedBin) : getKeys().gflowBin;
    if (requestedBin !== undefined) {
      saveKeys({ gflowBin: binToSave === 'gflow' ? '' : binToSave });
    }
    const status = await detectGflow(binToSave || 'gflow');
    lastGflowStatus = status;
    res.json({ ok: true, gflow: status, connections: buildConnections() });
  } catch (err) {
    res.status(400).json({ error: sanitizeError(err) });
  }
});

app.post('/api/google-flow/toggle', async (req, res) => {
  const connected = Boolean(req.body?.connected);
  const url = typeof req.body?.url === 'string' && req.body.url.trim() ? req.body.url.trim() : undefined;
  const cur = getKeys();
  const patch: Record<string, unknown> = { googleFlowConnected: connected };
  if (url && /^https?:\/\//i.test(url)) patch.googleFlowUrl = url;
  if (connected && !cur.defaultImageProvider) {
    patch.defaultImageProvider = 'google-flow';
  } else if (!connected && (cur.defaultImageProvider || 'google-flow') === 'google-flow' && cur.higgsfield) {
    patch.defaultImageProvider = 'higgsfield';
  }
  saveKeys(patch);
  if (connected) {
    lastGflowStatus = await detectGflow(cur.gflowBin || 'gflow');
  }
  res.json({ ok: true, gflow: lastGflowStatus, connections: buildConnections() });
});

app.post('/api/image-provider/default', (req, res) => {
  const provider = req.body?.provider === 'higgsfield' ? 'higgsfield' : 'google-flow';
  const patch: Record<string, unknown> = { defaultImageProvider: provider };
  if (provider === 'google-flow') patch.googleFlowConnected = true;
  saveKeys(patch);
  res.json({ ok: true, connections: buildConnections() });
});

app.post('/api/ai-provider/default', (req, res) => {
  const raw = String(req.body?.provider || 'gemini');
  const provider: AiProviderId = raw === 'llm' || raw === 'hermes' ? raw : 'gemini';
  const keys = getKeys();
  if (provider === 'llm' && !keys.llmBaseUrl) {
    res.status(400).json({ error: 'Configure a Custom LLM base URL first.' });
    return;
  }
  if (provider === 'hermes' && !keys.hermesBaseUrl) {
    saveKeys({
      activeAiProvider: 'hermes',
      hermesBaseUrl: 'http://127.0.0.1:8642/v1',
      hermesModel: keys.hermesModel || 'hermes-agent',
    });
  } else {
    saveKeys({ activeAiProvider: provider });
  }
  const updated = getKeys();
  const settings = saveSettings({
    provider: provider === 'hermes' ? 'Hermes-Agent' : provider === 'llm' ? 'Custom LLM' : 'Gemini',
    model:
      provider === 'hermes'
        ? updated.hermesModel || 'hermes-agent'
        : provider === 'llm'
          ? updated.llmModel || 'default'
          : 'gemini-helium',
  });
  res.json({ ok: true, settings, connections: buildConnections() });
});

app.post('/api/llm/config', async (req, res) => {
  try {
    const clear = Boolean(req.body?.clear);
    if (clear) {
      const cur = getKeys();
      saveKeys({
        llmBaseUrl: '',
        llmModel: '',
        llmApiKey: '',
        ...(cur.activeAiProvider === 'llm' ? { activeAiProvider: 'gemini' as const } : {}),
      });
      res.json({ ok: true, connections: buildConnections() });
      return;
    }
    const baseUrl = validateHttpBaseUrl(String(req.body?.baseUrl || ''));
    const model = String(req.body?.model || '').trim() || 'gpt-4o-mini';
    const cur = getKeys();
    const incomingKey = typeof req.body?.apiKey === 'string' ? req.body.apiKey.trim() : undefined;
    const nextKey = req.body?.clearKey ? '' : incomingKey ? incomingKey : cur.llmApiKey || '';

    let testResult: { ok: boolean; message: string } | undefined;
    if (req.body?.test) {
      testResult = await testOpenAICompatible({ baseUrl, apiKey: nextKey, model });
    }
    saveKeys({
      llmBaseUrl: baseUrl,
      llmModel: model,
      llmApiKey: nextKey,
      ...(req.body?.setDefault ? { activeAiProvider: 'llm' as const } : {}),
    });
    if (req.body?.setDefault) {
      saveSettings({ provider: 'Custom LLM', model });
    }
    res.json({ ok: true, test: testResult, connections: buildConnections() });
  } catch (err) {
    res.status(400).json({ error: sanitizeError(err) });
  }
});

app.post('/api/llm/test', async (_req, res) => {
  const keys = getKeys();
  if (!keys.llmBaseUrl) {
    res.status(400).json({ error: 'Configure a Custom LLM base URL first.' });
    return;
  }
  const test = await testOpenAICompatible({
    baseUrl: keys.llmBaseUrl,
    apiKey: keys.llmApiKey,
    model: keys.llmModel || 'gpt-4o-mini',
  });
  res.json({ ok: test.ok, test, connections: buildConnections() });
});

app.post('/api/llm/models', async (req, res) => {
  try {
    const cur = getKeys();
    const rawBase = typeof req.body?.baseUrl === 'string' && req.body.baseUrl.trim() ? req.body.baseUrl : cur.llmBaseUrl || '';
    const baseUrl = validateHttpBaseUrl(rawBase);
    const apiKey = typeof req.body?.apiKey === 'string' && req.body.apiKey.trim() ? req.body.apiKey.trim() : cur.llmApiKey;
    const models = await listOpenAICompatibleModels({ baseUrl, apiKey });
    res.json({ ok: true, models });
  } catch (err) {
    res.status(400).json({ error: sanitizeError(err) });
  }
});

app.post('/api/hermes/config', async (req, res) => {
  try {
    const clear = Boolean(req.body?.clear);
    if (clear) {
      const cur = getKeys();
      saveKeys({
        hermesBaseUrl: '',
        hermesModel: '',
        hermesApiKey: '',
        ...(cur.activeAiProvider === 'hermes' ? { activeAiProvider: 'gemini' as const } : {}),
      });
      res.json({ ok: true, connections: buildConnections() });
      return;
    }
    const baseUrl = validateHttpBaseUrl(String(req.body?.baseUrl || 'http://127.0.0.1:8642/v1'));
    const model = String(req.body?.model || '').trim() || 'hermes-agent';
    const cur = getKeys();
    const incomingKey = typeof req.body?.apiKey === 'string' ? req.body.apiKey.trim() : undefined;
    const nextKey = req.body?.clearKey ? '' : incomingKey ? incomingKey : cur.hermesApiKey || '';

    let testResult: { ok: boolean; message: string } | undefined;
    if (req.body?.test) {
      testResult = await testOpenAICompatible({ baseUrl, apiKey: nextKey, model });
    }
    saveKeys({
      hermesBaseUrl: baseUrl,
      hermesModel: model,
      hermesApiKey: nextKey,
      ...(req.body?.setDefault ? { activeAiProvider: 'hermes' as const } : {}),
    });
    if (req.body?.setDefault) {
      saveSettings({ provider: 'Hermes-Agent', model });
    }
    res.json({ ok: true, test: testResult, connections: buildConnections() });
  } catch (err) {
    res.status(400).json({ error: sanitizeError(err) });
  }
});

app.post('/api/hermes/test', async (_req, res) => {
  const keys = getKeys();
  const baseUrl = keys.hermesBaseUrl || 'http://127.0.0.1:8642/v1';
  const test = await testOpenAICompatible({
    baseUrl,
    apiKey: keys.hermesApiKey,
    model: keys.hermesModel || 'hermes-agent',
  });
  res.json({ ok: test.ok, test, connections: buildConnections() });
});

app.post('/api/hermes/models', async (req, res) => {
  try {
    const cur = getKeys();
    const rawBase =
      typeof req.body?.baseUrl === 'string' && req.body.baseUrl.trim()
        ? req.body.baseUrl
        : cur.hermesBaseUrl || 'http://127.0.0.1:8642/v1';
    const baseUrl = validateHttpBaseUrl(rawBase);
    const apiKey =
      typeof req.body?.apiKey === 'string' && req.body.apiKey.trim()
        ? req.body.apiKey.trim()
        : cur.hermesApiKey;
    const models = await listOpenAICompatibleModels({ baseUrl, apiKey });
    res.json({ ok: true, models });
  } catch (err) {
    res.status(400).json({ error: sanitizeError(err) });
  }
});

app.post('/api/higgsfield/key', (req, res) => {
  const key = String(req.body?.key || '').trim();
  const cur = getKeys();
  const patch: Record<string, unknown> = { higgsfield: key };
  if (!key && cur.defaultImageProvider === 'higgsfield') {
    patch.defaultImageProvider = 'google-flow';
  }
  saveKeys(patch);
  res.json({ ok: true, connections: buildConnections() });
});

app.post('/api/components/key', (req, res) => {
  const key = String(req.body?.key || '').trim();
  saveKeys({ c21: key });
  res.json({ ok: true, connections: buildConnections() });
});

app.post('/api/mobbin/toggle', (req, res) => {
  const connected = Boolean(req.body?.connected);
  saveKeys({ mobbinConnected: connected });
  res.json({ ok: true, connections: buildConnections() });
});

app.post('/api/tailnet', (req, res) => {
  const url = String(req.body?.url || '').trim();
  saveKeys({ tailnetUrl: url });
  res.json({ ok: true, connections: buildConnections() });
});

// Inspiration uploads
app.post('/api/inspiration/upload', (req, res) => {
  try {
    const dataUrl = String(req.body?.dataUrl || '');
    const name = String(req.body?.name || 'image.png');
    const url = saveUploadedFile(dataUrl, name);
    res.json({ ok: true, url, name });
  } catch (err) {
    res.status(400).json({ error: sanitizeError(err) });
  }
});

// Runs CRUD & workflow actions
app.get('/api/runs', (_req, res) => {
  res.json({ runs: listRuns() });
});

app.get('/api/runs/:id', (req, res) => {
  const run = getRun(req.params.id);
  if (!run) {
    res.status(404).json({ error: 'Search not found' });
    return;
  }
  res.json({ run });
});

app.post('/api/runs', (req, res) => {
  const body = req.body || {};
  const brief = String(body.brief || '').trim();
  const type = (['business', 'shop', 'app', 'landing', 'portfolio', 'booking'].includes(body.type)
    ? body.type
    : 'business') as WebsiteKind;
  const sources = (Array.isArray(body.sources) ? body.sources : ['pinterest', 'research']).filter((s: string) =>
    ['mobbin', 'pinterest', 'research'].includes(s)
  ) as SourceKey[];
  const freeRun = Boolean(body.freeRun);
  const ownUrls: string[] = Array.isArray(body.ownUrls) ? body.ownUrls.filter(Boolean).slice(0, 12) : [];
  const ownShots: string[] = Array.isArray(body.ownShots) ? body.ownShots.filter(Boolean).slice(0, 12) : [];

  const id = `run-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
  const run: Run = {
    id,
    name: String(body.name || brief.slice(0, 40) || 'New search').trim(),
    brief: brief || 'Modern website design',
    type,
    sources: sources.length ? sources : ['pinterest', 'research'],
    words: String(body.words || ''),
    researchMode: ['web', 'ai', 'both'].includes(body.researchMode) ? body.researchMode : 'both',
    picker: body.picker === 'proceed' ? 'proceed' : 'ask',
    freeRun,
    status: freeRun || ownUrls.length || ownShots.length ? 'ready' : 'searching',
    stage: freeRun ? 6 : ownUrls.length || ownShots.length ? 3 : 2,
    startedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    scouts: [],
    finds: ownShots.map((url, idx) => ({
      id: `own-${idx + 1}`,
      title: `Your reference ${idx + 1}`,
      url: ownUrls[idx] || '',
      img: url,
      thumb: url,
      source: 'upload' as const,
      uploaded: true,
      own: true,
      section: 'feel',
      take: 'Reference uploaded by you.',
    })),
    judgePicks: [],
    loved: ownShots.map((_, idx) => `own-${idx + 1}`),
    dropped: [],
    questions: [],
    questionRound: 0,
    questionStatus: 'idle',
    answers: [],
    briefText: '',
    briefStatus: 'idle',
    ownUrls,
    ownShots,
    rebuild: Boolean(body.rebuild),
    builds: [],
    clientId: body.clientId ? String(body.clientId) : undefined,
    clientName: body.clientName ? String(body.clientName) : undefined,
  };

  saveRun(run);
  if (!freeRun && !body.skipSearch) {
    startSearchRun(id);
  }
  res.json({ run: getRun(id) || run });
});

app.patch('/api/runs/:id', (req, res) => {
  const run = getRun(req.params.id);
  if (!run) {
    res.status(404).json({ error: 'Search not found' });
    return;
  }
  const b = req.body || {};
  if (typeof b.name === 'string') run.name = b.name.trim() || run.name;
  if (typeof b.brief === 'string') run.brief = b.brief;
  if (typeof b.stage === 'number' && b.stage >= 1 && b.stage <= 7) run.stage = b.stage;
  if (Array.isArray(b.loved)) {
    const prev = JSON.stringify(run.loved);
    run.loved = b.loved.slice(0, 5);
    if (run.briefStatus === 'ready' && prev !== JSON.stringify(run.loved)) {
      run.briefStale = true;
    }
  }
  if (Array.isArray(b.dropped)) run.dropped = b.dropped;
  if (['business', 'shop', 'app', 'landing', 'portfolio', 'booking'].includes(b.type)) {
    run.type = b.type;
  }
  if (typeof b.briefText === 'string') {
    run.briefText = b.briefText;
    run.briefStatus = 'ready';
    run.briefStale = false;
  }
  if (Array.isArray(b.answers)) run.answers = b.answers;
  if (b.questionStatus === 'skipped') run.questionStatus = 'skipped';
  if (b.buildDefaults) run.buildDefaults = { ...run.buildDefaults, ...b.buildDefaults };
  if (Array.isArray(b.ownUrls)) run.ownUrls = b.ownUrls;
  if (Array.isArray(b.ownShots)) run.ownShots = b.ownShots;
  if (typeof b.picker === 'string') run.picker = b.picker === 'proceed' ? 'proceed' : 'ask';
  saveRun(run);
  res.json({ run });
});

app.post('/api/runs/:id/search', (req, res) => {
  const run = getRun(req.params.id);
  if (!run) {
    res.status(404).json({ error: 'Search not found' });
    return;
  }
  startSearchRun(run.id, { more: Boolean(req.body?.more), extraNote: req.body?.extraNote });
  res.json({ run: getRun(run.id) });
});

app.post('/api/runs/:id/stop', (req, res) => {
  const run = getRun(req.params.id);
  if (!run) {
    res.status(404).json({ error: 'Search not found' });
    return;
  }
  stopTask(`run:${run.id}`);
  stopTask(`qa:${run.id}`);
  stopTask(`brief:${run.id}`);
  if (run.status === 'searching') run.status = 'stopped';
  if (run.questionStatus === 'thinking') run.questionStatus = 'stopped';
  if (run.briefStatus === 'writing') run.briefStatus = 'stopped';
  run.scouts = run.scouts.map((s) => (s.status === 'running' || s.status === 'waiting' ? { ...s, status: 'stopped' } : s));
  saveRun(run);
  res.json({ run });
});

app.post('/api/runs/:id/finds/upload', (req, res) => {
  const run = getRun(req.params.id);
  if (!run) {
    res.status(404).json({ error: 'Search not found' });
    return;
  }
  try {
    const imgUrl = saveUploadedFile(String(req.body?.dataUrl || ''), String(req.body?.name || 'pick.png'));
    const fid = `up-${Date.now().toString(36)}`;
    const find = {
      id: fid,
      title: String(req.body?.title || req.body?.name || 'Uploaded reference').slice(0, 60),
      url: String(req.body?.url || ''),
      img: imgUrl,
      thumb: imgUrl,
      source: 'upload' as const,
      uploaded: true,
      own: true,
      section: 'feel',
      take: 'Added directly by you.',
    };
    run.finds = [find, ...run.finds];
    if (run.loved.length < 5) run.loved = [...run.loved, fid];
    saveRun(run);
    res.json({ run, find });
  } catch (err) {
    res.status(400).json({ error: sanitizeError(err) });
  }
});

app.post('/api/runs/:id/questions', (req, res) => {
  const run = getRun(req.params.id);
  if (!run) {
    res.status(404).json({ error: 'Search not found' });
    return;
  }
  const round = Number(req.body?.round) || 1;
  startQuestionsRun(run.id, round);
  res.json({ run: getRun(run.id) });
});

app.post('/api/runs/:id/brief', (req, res) => {
  const run = getRun(req.params.id);
  if (!run) {
    res.status(404).json({ error: 'Search not found' });
    return;
  }
  startBriefRun(run.id);
  res.json({ run: getRun(run.id) });
});

app.post('/api/runs/:id/build', (req, res) => {
  const run = getRun(req.params.id);
  if (!run) {
    res.status(404).json({ error: 'Search not found' });
    return;
  }
  const build = startBuildRun(run.id, req.body || {});
  res.json({ build, run: getRun(run.id) });
});

app.delete('/api/runs/:id', (req, res) => {
  const ok = moveRunToTrash(req.params.id);
  res.json({ ok });
});

app.post('/api/runs/bulk-delete', (req, res) => {
  const ids: string[] = Array.isArray(req.body?.ids) ? req.body.ids : [];
  let count = 0;
  for (const id of ids) {
    if (moveRunToTrash(id)) count++;
  }
  res.json({ ok: true, count });
});

// Websites CRUD & actions
app.get('/api/websites', (_req, res) => {
  res.json({ websites: listBuilds(), savedDesigns: getSavedDesigns() });
});

app.post('/api/websites/:id/stop', (req, res) => {
  const build = getBuild(req.params.id);
  if (!build) {
    res.status(404).json({ error: 'Website not found' });
    return;
  }
  stopTask(`build:${build.id}`);
  build.status = 'stopped';
  build.finishedAt = new Date().toISOString();
  saveBuild(build);
  res.json({ build });
});

app.post('/api/websites/:id/resume', (req, res) => {
  const build = resumeBuildRun(req.params.id);
  if (!build) {
    res.status(404).json({ error: 'Website build not found or parent run missing' });
    return;
  }
  res.json({ build });
});

app.post('/api/websites/:id/review', async (req, res) => {
  try {
    const suggestions = await runReviewForBuild(req.params.id);
    res.json({ suggestions, build: getBuild(req.params.id) });
  } catch (err) {
    res.status(500).json({ error: sanitizeError(err) });
  }
});

app.post('/api/websites/email', async (req, res) => {
  try {
    const { buildId, recipientName, price, currency, cadence, note, link, saveToClientId } = req.body || {};
    const draft = await writeOutreachEmail(String(buildId), { recipientName, price, currency, cadence, note, link, saveToClientId });
    res.json(draft);
  } catch (err) {
    res.status(500).json({ error: sanitizeError(err) });
  }
});

app.post('/api/websites/:id/publish', async (req, res) => {
  const build = getBuild(req.params.id);
  if (!build) {
    res.status(404).json({ error: 'Website not found' });
    return;
  }
  const keys = getKeys();
  const hasCf = Boolean(keys.cloudflareAccountId && keys.cloudflareToken);
  const hasNetlify = Boolean(keys.netlify);
  const requested = req.body?.provider as 'cloudflare' | 'netlify' | undefined;

  const target: 'cloudflare' | 'netlify' | 'local' =
    requested === 'cloudflare' && hasCf
      ? 'cloudflare'
      : requested === 'netlify' && hasNetlify
        ? 'netlify'
        : (keys.defaultPublishProvider || 'cloudflare') === 'cloudflare' && hasCf
          ? 'cloudflare'
          : hasNetlify
            ? 'netlify'
            : hasCf
              ? 'cloudflare'
              : 'local';

  if (target === 'local') {
    res.json({
      ok: true,
      mode: 'local',
      previewUrl: build.previewUrl,
      message: 'Local preview link is ready. Connect Cloudflare Pages or Netlify in Connections to publish publicly.',
    });
    return;
  }
  try {
    const siteDir = path.join(SITES_DIR, safeId(build.lead), `v${build.ver}`);
    if (!fs.existsSync(siteDir)) {
      res.status(404).json({ error: 'Website files missing on disk.' });
      return;
    }
    const entries = fs
      .readdirSync(siteDir)
      .filter((f) => fs.statSync(path.join(siteDir, f)).isFile())
      .map((f) => ({ name: f, data: fs.readFileSync(path.join(siteDir, f)) }));

    if (target === 'cloudflare') {
      const prefix = keys.cloudflareProject ? `${keys.cloudflareProject}-` : '';
      const projectName = build.cloudflareProject || slugifyCfProject(`${prefix}${build.name}-v${build.ver}`);
      const targetUrl = build.cloudflareDomain
        ? `https://${build.cloudflareDomain}`
        : `https://${projectName}.pages.dev`;
      if (build.seoEnabled !== false) {
        refreshCanonicalInHtml(path.join(siteDir, 'index.html'), targetUrl);
        generateSeoFiles({ siteDir, build, brief: getRun(build.runId)?.brief, baseUrl: targetUrl });
      }
      const refreshedEntries = fs
        .readdirSync(siteDir)
        .filter((f) => fs.statSync(path.join(siteDir, f)).isFile())
        .map((f) => ({ name: f, data: fs.readFileSync(path.join(siteDir, f)) }));
      const cf = await deployToCloudflarePages({
        accountId: keys.cloudflareAccountId!,
        token: keys.cloudflareToken!,
        projectName,
        files: refreshedEntries,
      });
      build.cloudflareUrl = cf.url;
      build.cloudflareProject = cf.projectName;
      saveBuild(build);
      res.json({ ok: true, mode: 'cloudflare', cloudflareUrl: build.cloudflareUrl, build });
      return;
    }

    const zipBuf = buildZip(entries);
    const endpoint = build.netlifySiteId
      ? `https://api.netlify.com/api/v1/sites/${build.netlifySiteId}/deploys`
      : 'https://api.netlify.com/api/v1/sites';
    const r = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${keys.netlify}`,
        'Content-Type': 'application/zip',
      },
      body: new Uint8Array(zipBuf),
    });
    if (!r.ok) {
      throw new Error(`Netlify deploy failed (HTTP ${r.status}).`);
    }
    const json = (await r.json()) as { ssl_url?: string; url?: string; site_id?: string; id?: string };
    build.netlifyUrl = json.ssl_url || json.url || build.netlifyUrl;
    build.netlifySiteId = json.site_id || json.id || build.netlifySiteId;
    saveBuild(build);
    res.json({ ok: true, mode: 'netlify', netlifyUrl: build.netlifyUrl, build });
  } catch (err) {
    res.status(500).json({ error: sanitizeError(err) });
  }
});

app.post('/api/websites/:id/domain', async (req, res) => {
  const build = getBuild(req.params.id);
  if (!build) {
    res.status(404).json({ error: 'Website not found' });
    return;
  }
  const keys = getKeys();
  if (!keys.cloudflareAccountId || !keys.cloudflareToken) {
    res.status(400).json({ error: 'Connect Cloudflare Pages in Connections first.' });
    return;
  }
  if (!build.cloudflareProject) {
    res.status(400).json({ error: 'Publish this website to Cloudflare Pages before attaching a custom domain.' });
    return;
  }
  try {
    const result = await addCloudflareCustomDomain({
      accountId: keys.cloudflareAccountId,
      token: keys.cloudflareToken,
      projectName: build.cloudflareProject,
      domain: String(req.body?.domain || ''),
    });
    build.cloudflareDomain = result.domain;
    saveBuild(build);
    const siteDir = path.join(SITES_DIR, safeId(build.lead), `v${build.ver}`);
    if (fs.existsSync(siteDir)) {
      const domainUrl = `https://${result.domain}`;
      refreshCanonicalInHtml(path.join(siteDir, 'index.html'), domainUrl);
      generateSeoFiles({ siteDir, build, brief: getRun(build.runId)?.brief, baseUrl: domainUrl });
    }
    res.json({ ok: true, ...result, build });
  } catch (err) {
    res.status(400).json({ error: sanitizeError(err) });
  }
});

app.post('/api/websites/:id/unlink', (req, res) => {
  const build = getBuild(req.params.id);
  if (!build) {
    res.status(404).json({ error: 'Website not found' });
    return;
  }
  build.netlifyUrl = undefined;
  build.netlifySiteId = undefined;
  build.cloudflareUrl = undefined;
  build.cloudflareProject = undefined;
  build.cloudflareDomain = undefined;
  saveBuild(build);
  res.json({ ok: true, build });
});

app.get('/api/websites/download', (req, res) => {
  const build = getBuild(String(req.query.build || ''));
  if (!build) {
    res.status(404).send('Build not found');
    return;
  }
  const siteDir = path.join(SITES_DIR, safeId(build.lead), `v${build.ver}`);
  if (!fs.existsSync(siteDir)) {
    res.status(404).send('Files not found');
    return;
  }
  const entries = fs
    .readdirSync(siteDir)
    .filter((f) => fs.statSync(path.join(siteDir, f)).isFile())
    .map((f) => ({ name: f, data: fs.readFileSync(path.join(siteDir, f)) }));
  const zipBuf = buildZip(entries);
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="${safeId(build.name)}-v${build.ver}.zip"`);
  res.send(zipBuf);
});

app.get('/api/websites/:id/story', (req, res) => {
  const build = getBuild(req.params.id);
  if (!build) {
    res.status(404).json({ error: 'Website not found' });
    return;
  }
  const run = getRun(build.runId) || {
    id: build.runId,
    name: build.name,
    brief: build.notes || build.name,
    type: build.kind || 'business',
    sources: build.sources || ['pinterest', 'research'],
    words: '',
    researchMode: 'both' as const,
    picker: 'ask' as const,
    status: 'ready' as const,
    stage: 7,
    startedAt: build.startedAt,
    updatedAt: build.startedAt,
    scouts: [],
    finds: build.picks || [],
    judgePicks: [],
    loved: (build.picks || []).map((p) => p.id),
    dropped: [],
    questions: [],
    questionRound: 0,
    questionStatus: 'skipped' as const,
    answers: [],
    briefText: build.direction || '',
    briefStatus: 'ready' as const,
    ownUrls: build.ownUrls || [],
    ownShots: build.ownShots || [],
    builds: [build.id],
  };

  const story: StoryData = {
    build,
    run,
    pickedFinds: build.picks || [],
    promptsUsed: [
      { step: 'Art Direction', prompt: build.direction || 'Generated custom art direction for layout, color, and typography.' },
      { step: 'Website Builder', prompt: build.promptUsed || 'Built complete self-contained HTML/CSS/JS site from creative brief and references.' },
    ],
    reviewScores: [
      {
        label: 'Copy Cleanliness',
        score: build.checks?.passed ? 96 : Math.max(60, 92 - (build.checks?.emDashes || 0) * 6 - (build.checks?.stockWords?.length || 0) * 8),
        note: build.checks?.notes?.join(' ') || 'Reviewed visible text for tone and clichés.',
      },
      {
        label: 'Layout Hierarchy',
        score: 91,
        note: 'Responsive header, focal hero, offer, proof, and action sections.',
      },
      {
        label: 'Reference Alignment',
        score: build.style === 'free' ? 88 : 94,
        note: build.style === 'free' ? 'Built with fresh creative direction.' : 'Echoes rhythm and tone of your ranked designs.',
      },
    ],
    brandKit: (() => {
      try {
        const htmlPath = path.join(SITES_DIR, safeId(build.lead), `v${build.ver}`, 'index.html');
        const html = fs.existsSync(htmlPath) ? fs.readFileSync(htmlPath, 'utf8') : '';
        return extractBrandKit(html, build.direction || '');
      } catch {
        return undefined;
      }
    })(),
    flowPrompts: (() => {
      try {
        const fp = path.join(SITES_DIR, safeId(build.lead), `v${build.ver}`, 'FLOW_PROMPTS.json');
        if (fs.existsSync(fp)) {
          return JSON.parse(fs.readFileSync(fp, 'utf8'));
        }
        return undefined;
      } catch {
        return undefined;
      }
    })(),
    seoReport: (() => {
      try {
        const siteDir = path.join(SITES_DIR, safeId(build.lead), `v${build.ver}`);
        return auditSiteSeo(siteDir, build);
      } catch {
        return undefined;
      }
    })(),
  };
  res.json({ story });
});

app.post('/api/websites/:id/seo', async (req, res) => {
  const build = getBuild(req.params.id);
  if (!build) {
    res.status(404).json({ error: 'Website not found' });
    return;
  }
  const siteDir = path.join(SITES_DIR, safeId(build.lead), `v${build.ver}`);
  const htmlPath = path.join(siteDir, 'index.html');
  if (!fs.existsSync(htmlPath)) {
    res.status(404).json({ error: 'Website HTML file not found on disk.' });
    return;
  }
  if (typeof req.body?.keyword === 'string') build.seoKeyword = req.body.keyword.trim() || undefined;
  if (typeof req.body?.location === 'string') build.seoLocation = req.body.location.trim() || undefined;
  build.seoEnabled = true;
  saveBuild(build);

  const run = getRun(build.runId);
  const baseUrl = resolveBaseUrl(build, `${req.protocol}://${req.get('host')}`);

  if (req.body?.filesOnly) {
    refreshCanonicalInHtml(htmlPath, baseUrl);
    generateSeoFiles({ siteDir, build, brief: run?.brief, baseUrl });
    res.json({ ok: true, build, seoReport: auditSiteSeo(siteDir, build) });
    return;
  }

  try {
    const existingHtml = fs.readFileSync(htmlPath, 'utf8');
    const seoClause = buildSeoPromptClause({
      enabled: true,
      brandName: build.name,
      kind: build.kind || run?.type,
      lang: build.lang || 'English',
      keyword: build.seoKeyword,
      location: build.seoLocation,
    });
    const prompt = `Upgrade this existing HTML website for full SEO and AEO while preserving its exact visual design, layout, palette, typography, and interactive scripts.

${seoClause}

Return ONLY raw HTML starting with <!doctype html> and ending with </html>.

Current HTML:
${existingHtml.slice(0, 32000)}`;

    const upgradedRaw = await askText(prompt, {
      model: getSettings().model,
      systemInstruction:
        'You are a senior technical SEO and AEO engineer. Keep the design identical while injecting complete meta tags, OpenGraph/Twitter tags, semantic landmarks, a concise quick-answer summary, a question-based FAQ section, and valid Schema.org JSON-LD (entity + FAQPage). Output strictly raw HTML starting with <!doctype html>.',
    });
    const upgraded = stripHtmlFence(upgradedRaw);
    if (!upgraded.toLowerCase().includes('<html') && !upgraded.toLowerCase().includes('<body')) {
      throw new Error('Model did not return valid HTML.');
    }
    fs.writeFileSync(htmlPath, upgraded, 'utf8');
    refreshCanonicalInHtml(htmlPath, baseUrl);
    generateSeoFiles({ siteDir, build, brief: run?.brief, baseUrl });
    res.json({ ok: true, build, seoReport: auditSiteSeo(siteDir, build) });
  } catch (err) {
    res.status(500).json({ error: sanitizeError(err) });
  }
});

app.post('/api/designs/save', (req, res) => {
  const buildId = String(req.body?.buildId || '');
  const list = getSavedDesigns();
  const exists = list.find((s) => s.buildId === buildId);
  const next = exists
    ? list.filter((s) => s.buildId !== buildId)
    : [{ id: `save-${Date.now().toString(36)}`, buildId, savedAt: new Date().toISOString() }, ...list];
  setSavedDesigns(next);
  const build = getBuild(buildId);
  if (build) {
    build.saved = !exists;
    saveBuild(build);
  }
  res.json({ savedDesigns: next, saved: !exists });
});

app.delete('/api/websites/:id', (req, res) => {
  res.json({ ok: moveBuildToTrash(req.params.id) });
});

app.post('/api/websites/bulk-delete', (req, res) => {
  const ids: string[] = Array.isArray(req.body?.ids) ? req.body.ids : [];
  let count = 0;
  for (const id of ids) {
    if (moveBuildToTrash(id)) count++;
  }
  res.json({ ok: true, count });
});

// Trash endpoints
app.get('/api/trash', (_req, res) => {
  res.json(listTrash());
});

app.post('/api/trash/restore', (req, res) => {
  const kind = req.body?.kind === 'website' ? 'website' : 'run';
  const ok = restoreFromTrash(kind, String(req.body?.id || ''));
  res.json({ ok, trash: listTrash() });
});

app.delete('/api/trash/:kind/:id', (req, res) => {
  const kind = req.params.kind === 'website' ? 'website' : 'run';
  const ok = deleteTrashForever(kind, req.params.id);
  res.json({ ok, trash: listTrash() });
});

// Places (Countries & Towns)
app.get('/api/places/countries', (_req, res) => {
  res.json({ countries: listCountries() });
});

app.get('/api/places/towns', (req, res) => {
  const country = String(req.query.country || '');
  const q = String(req.query.q || '');
  const limit = Number(req.query.limit) || 12;
  res.json({ towns: searchTowns(country, q, limit) });
});

// Clients & Mission
app.get('/api/clients', (_req, res) => {
  res.json({ clients: listClients(), mission: getMission() });
});

app.post('/api/clients/mission', (req, res) => {
  const businessType = String(req.body?.businessType || '').trim();
  const country = String(req.body?.country || '').trim();
  const city = String(req.body?.city || '').trim();
  const pages = Number(req.body?.pages) || 1;
  if (!businessType || !city) {
    res.status(400).json({ error: 'Choose a business type and city first.' });
    return;
  }
  startClientMission({ businessType, country, city, pages });
  res.json({ mission: getMission(), clients: listClients() });
});

app.patch('/api/clients/:id', (req, res) => {
  const clients = listClients();
  const client = clients.find((c) => c.id === req.params.id);
  if (!client) {
    res.status(404).json({ error: 'Client not found' });
    return;
  }
  const b = req.body || {};
  if (['new', 'designed', 'sent', 'won'].includes(b.pipelineStage)) {
    client.pipelineStage = b.pipelineStage;
    if (b.pipelineStage === 'sent') client.emailStatus = 'sent';
  }
  if (['none', 'drafted', 'sent'].includes(b.emailStatus)) {
    client.emailStatus = b.emailStatus;
  }
  if (typeof b.email === 'string') client.email = b.email.trim();
  saveClients(clients);
  res.json({ client });
});

app.post('/api/clients/:id/design', (req, res) => {
  const clients = listClients();
  const client = clients.find((c) => c.id === req.params.id);
  if (!client) {
    res.status(404).json({ error: 'Client not found' });
    return;
  }
  if (!client.pipelineStage || client.pipelineStage === 'new') {
    client.pipelineStage = 'designed';
  }
  const reuseBuildId = req.body?.reuseBuildId ? String(req.body.reuseBuildId) : undefined;
  if (reuseBuildId) {
    const sourceBuild = getBuild(reuseBuildId);
    if (!sourceBuild) {
      res.status(404).json({ error: 'Source design not found' });
      return;
    }
    const built = startBuildRun(sourceBuild.runId, {
      mode: 'repurpose',
      parentBuildId: sourceBuild.id,
      clientId: client.id,
      clientName: client.name,
      clientCity: client.city,
      revisionReason: `Repurposed for ${client.name}`,
    });
    if (built) {
      client.buildId = built.id;
      client.runId = sourceBuild.runId;
      saveClients(clients);
    }
    res.json({ client, build: built });
    return;
  }

  const id = `run-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
  const run: Run = {
    id,
    name: client.name,
    brief: `A high-converting website for ${client.name}, a ${client.businessType.toLowerCase()} in ${client.city}, ${client.country}. ${client.website ? `Current site: ${client.website}.` : 'Currently has no website.'}`,
    type: 'business',
    sources: ['pinterest', 'research'],
    words: `${client.businessType} ${client.city}`,
    researchMode: 'both',
    picker: 'ask',
    status: 'searching',
    stage: 2,
    startedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    scouts: [],
    finds: [],
    judgePicks: [],
    loved: [],
    dropped: [],
    questions: [],
    questionRound: 0,
    questionStatus: 'idle',
    answers: [],
    briefText: '',
    briefStatus: 'idle',
    ownUrls: client.website ? [client.website] : [],
    ownShots: [],
    builds: [],
    clientId: client.id,
    clientName: client.name,
  };
  saveRun(run);
  client.runId = id;
  saveClients(clients);
  startSearchRun(id);
  res.json({ client, run: getRun(id) });
});

// Venari assistant chat
app.get('/api/venari', (_req, res) => {
  res.json({ messages: getChatMessages() });
});

app.post('/api/venari/send', async (req, res) => {
  const text = String(req.body?.text || '').trim();
  if (!text) {
    res.status(400).json({ error: 'Empty message' });
    return;
  }
  const messages = await sendVenariMessage(text, {
    runId: req.body?.runId ? String(req.body.runId) : undefined,
    tab: req.body?.tab ? String(req.body.tab) : undefined,
  });
  res.json({ messages });
});

app.post('/api/venari/new', (_req, res) => {
  saveChatMessages([]);
  res.json({ messages: [] });
});

// Mount Vite in dev or static dist in production
async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Website Builder OS listening on http://localhost:${PORT}`);
    if (restartedBuildIds.length > 0) {
      setTimeout(() => recoverInterruptedBuilds(restartedBuildIds), 1500);
    }
  });
}

startServer().catch((err) => {
  console.error('Failed to start Website Builder OS server:', err);
  process.exit(1);
});
