import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type {
  Run,
  WebsiteBuild,
  ClientRecord,
  ClientMissionState,
  SettingsState,
  SavedDesignItem,
  VenariMessage,
  TrashItem,
} from '../src/types.ts';

export const DATA_DIR = path.resolve(process.cwd(), 'data');
export const RUNS_DIR = path.join(DATA_DIR, 'runs');
export const IMG_DIR = path.join(DATA_DIR, 'img');
export const SITES_DIR = path.join(DATA_DIR, 'sites');
export const CLIENTS_DIR = path.join(DATA_DIR, 'clients');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
export const TRASH_DIR = path.join(DATA_DIR, 'trash');
export const TRASH_RUNS_DIR = path.join(TRASH_DIR, 'runs');
export const TRASH_SITES_DIR = path.join(TRASH_DIR, 'sites');
export const CACHE_DIR = path.join(DATA_DIR, 'cache');

export const KEYS_FILE = path.join(DATA_DIR, 'keys.json');
export const SAVED_FILE = path.join(DATA_DIR, 'saved-designs.json');
export const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');
export const CHAT_FILE = path.join(DATA_DIR, 'venari-chat.json');
export const CLIENTS_FILE = path.join(CLIENTS_DIR, 'clients.json');
export const MISSION_FILE = path.join(CLIENTS_DIR, 'mission.json');
export const BUILDS_DIR = path.join(DATA_DIR, 'builds');

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export function safeId(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80) || 'item';
}

export function resolveSafe(baseDir: string, ...parts: string[]): string | null {
  const base = path.resolve(baseDir);
  const target = path.resolve(base, ...parts);
  if (target === base || target.startsWith(base + path.sep)) {
    return target;
  }
  return null;
}

export function ensureDirs(): void {
  [
    DATA_DIR,
    RUNS_DIR,
    IMG_DIR,
    SITES_DIR,
    CLIENTS_DIR,
    UPLOADS_DIR,
    TRASH_DIR,
    TRASH_RUNS_DIR,
    TRASH_SITES_DIR,
    BUILDS_DIR,
    CACHE_DIR,
  ].forEach((dir) => {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  });
}

const DEFAULT_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

export function readSerpCache<T>(cacheKey: string, ttlMs = DEFAULT_CACHE_TTL_MS): T | null {
  try {
    ensureDirs();
    const hash = crypto.createHash('sha256').update(cacheKey).digest('hex');
    const p = resolveSafe(CACHE_DIR, `${hash}.json`);
    if (!p || !fs.existsSync(p)) return null;
    const entry = JSON.parse(fs.readFileSync(p, 'utf8')) as { savedAt?: number; data?: T };
    if (!entry || typeof entry.savedAt !== 'number') return null;
    if (Date.now() - entry.savedAt > ttlMs) {
      try {
        fs.unlinkSync(p);
      } catch {
        // ignore stale unlink error
      }
      return null;
    }
    return entry.data ?? null;
  } catch {
    return null;
  }
}

export function writeSerpCache(cacheKey: string, data: unknown): void {
  try {
    ensureDirs();
    const hash = crypto.createHash('sha256').update(cacheKey).digest('hex');
    const p = resolveSafe(CACHE_DIR, `${hash}.json`);
    if (!p) return;
    writeJsonAtomic(p, { savedAt: Date.now(), data });
  } catch {
    // non-fatal cache write error
  }
}

export function writeJsonAtomic(filePath: string, data: unknown, mode?: number): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const tmp = `${filePath}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), mode ? { mode } : undefined);
  fs.renameSync(tmp, filePath);
  if (mode) {
    try {
      fs.chmodSync(filePath, mode);
    } catch {
      // ignore on platforms that don't support chmod
    }
  }
}

export function readJson<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
  } catch {
    return fallback;
  }
}

export interface StoredKeys {
  serpapi?: string;
  netlify?: string;
  higgsfield?: string;
  c21?: string;
  mobbinConnected?: boolean;
  mobbinEmail?: string;
  tailnetUrl?: string;
  googleFlowConnected?: boolean;
  googleFlowUrl?: string;
  gflowBin?: string;
  defaultImageProvider?: 'google-flow' | 'higgsfield';
  activeAiProvider?: 'gemini' | 'llm' | 'hermes';
  llmBaseUrl?: string;
  llmModel?: string;
  llmApiKey?: string;
  hermesBaseUrl?: string;
  hermesModel?: string;
  hermesApiKey?: string;
  cloudflareAccountId?: string;
  cloudflareToken?: string;
  cloudflareProject?: string;
  defaultPublishProvider?: 'cloudflare' | 'netlify';
  stitchApiKey?: string;
  stitchProjectId?: string;
  stitchModelId?: string;
  useStitchByDefault?: boolean;
}

export function getKeys(): StoredKeys {
  return readJson<StoredKeys>(KEYS_FILE, {});
}

export function saveKeys(patch: Partial<StoredKeys>): StoredKeys {
  const next = { ...getKeys(), ...patch };
  writeJsonAtomic(KEYS_FILE, next, 0o600);
  return next;
}

export function getSettings(): SettingsState {
  return readJson<SettingsState>(SETTINGS_FILE, {
    theme: 'dark',
    palette: 'original',
    uiLang: 'en',
    model: 'gemini-helium',
    provider: 'Gemini',
    lastUpdated: new Date().toISOString(),
  });
}

export function saveSettings(patch: Partial<SettingsState>): SettingsState {
  const next = { ...getSettings(), ...patch, lastUpdated: new Date().toISOString() };
  writeJsonAtomic(SETTINGS_FILE, next);
  return next;
}

export function listRuns(): Run[] {
  ensureDirs();
  const files = fs.readdirSync(RUNS_DIR).filter((f) => f.endsWith('.json'));
  const runs: Run[] = [];
  for (const f of files) {
    const r = readJson<Run | null>(path.join(RUNS_DIR, f), null);
    if (r && r.id) runs.push(r);
  }
  return runs.sort((a, b) => (b.updatedAt || b.startedAt).localeCompare(a.updatedAt || a.startedAt));
}

export function getRun(id: string): Run | null {
  const p = resolveSafe(RUNS_DIR, `${safeId(id)}.json`);
  if (!p) return null;
  return readJson<Run | null>(p, null);
}

export function saveRun(run: Run): Run {
  run.updatedAt = new Date().toISOString();
  const p = resolveSafe(RUNS_DIR, `${safeId(run.id)}.json`);
  if (!p) throw new Error('Invalid run id');
  writeJsonAtomic(p, run);
  return run;
}

export function listBuilds(): WebsiteBuild[] {
  ensureDirs();
  const files = fs.readdirSync(BUILDS_DIR).filter((f) => f.endsWith('.json'));
  const list: WebsiteBuild[] = [];
  for (const f of files) {
    const b = readJson<WebsiteBuild | null>(path.join(BUILDS_DIR, f), null);
    if (b && b.id) list.push(b);
  }
  return list.sort((a, b) => (b.startedAt || '').localeCompare(a.startedAt || ''));
}

export function getBuild(id: string): WebsiteBuild | null {
  const p = resolveSafe(BUILDS_DIR, `${safeId(id)}.json`);
  if (!p) return null;
  return readJson<WebsiteBuild | null>(p, null);
}

export function saveBuild(build: WebsiteBuild): WebsiteBuild {
  const p = resolveSafe(BUILDS_DIR, `${safeId(build.id)}.json`);
  if (!p) throw new Error('Invalid build id');
  writeJsonAtomic(p, build);
  return build;
}

export function getSavedDesigns(): SavedDesignItem[] {
  return readJson<SavedDesignItem[]>(SAVED_FILE, []);
}

export function setSavedDesigns(list: SavedDesignItem[]): SavedDesignItem[] {
  writeJsonAtomic(SAVED_FILE, list);
  return list;
}

export function listClients(): ClientRecord[] {
  return readJson<ClientRecord[]>(CLIENTS_FILE, []);
}

export function saveClients(clients: ClientRecord[]): ClientRecord[] {
  writeJsonAtomic(CLIENTS_FILE, clients);
  return clients;
}

export function defaultMission(): ClientMissionState {
  return {
    status: 'idle',
    businessType: '',
    country: 'United Kingdom',
    city: '',
    pages: 1,
    agents: [
      { id: 'scout', name: 'Scout', status: 'waiting', note: 'Ready to find local businesses' },
      { id: 'analyst', name: 'Analyst', status: 'waiting', note: 'Checks each existing website' },
      { id: 'ranker', name: 'Ranker', status: 'waiting', note: 'Scores redesign opportunities' },
      { id: 'messenger', name: 'Messenger', status: 'waiting', note: 'Prepares tailored outreach' },
    ],
  };
}

export function getMission(): ClientMissionState {
  return readJson<ClientMissionState>(MISSION_FILE, defaultMission());
}

export function saveMission(mission: ClientMissionState): ClientMissionState {
  writeJsonAtomic(MISSION_FILE, mission);
  return mission;
}

export function getChatMessages(): VenariMessage[] {
  return readJson<VenariMessage[]>(CHAT_FILE, []);
}

export function saveChatMessages(msgs: VenariMessage[]): VenariMessage[] {
  writeJsonAtomic(CHAT_FILE, msgs);
  return msgs;
}

export function moveRunToTrash(id: string): boolean {
  const src = resolveSafe(RUNS_DIR, `${safeId(id)}.json`);
  const run = src ? readJson<Run | null>(src, null) : null;
  if (!src || !run) return false;
  const trashEntry = {
    id: run.id,
    kind: 'run' as const,
    title: run.name || run.brief.slice(0, 60) || 'Untitled search',
    deletedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + THIRTY_DAYS_MS).toISOString(),
    meta: `${run.type} · ${run.finds.length} references`,
    data: run,
  };
  writeJsonAtomic(path.join(TRASH_RUNS_DIR, `${safeId(id)}.json`), trashEntry);
  try {
    fs.unlinkSync(src);
  } catch {
    // ignore
  }
  return true;
}

export function moveBuildToTrash(id: string): boolean {
  const src = resolveSafe(BUILDS_DIR, `${safeId(id)}.json`);
  const build = src ? readJson<WebsiteBuild | null>(src, null) : null;
  if (!src || !build) return false;
  const trashEntry = {
    id: build.id,
    kind: 'website' as const,
    title: `${build.name} (${build.label})`,
    deletedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + THIRTY_DAYS_MS).toISOString(),
    meta: `v${build.ver} · ${build.style}`,
    data: build,
  };
  writeJsonAtomic(path.join(TRASH_SITES_DIR, `${safeId(id)}.json`), trashEntry);
  try {
    fs.unlinkSync(src);
  } catch {
    // ignore
  }
  return true;
}

export function listTrash(): { runs: TrashItem[]; websites: TrashItem[] } {
  ensureDirs();
  const readGroup = (dir: string, kind: 'run' | 'website'): TrashItem[] => {
    const out: TrashItem[] = [];
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
      const entry = readJson<(TrashItem & { data?: unknown }) | null>(path.join(dir, f), null);
      if (entry && entry.id) {
        out.push({
          id: entry.id,
          kind,
          title: entry.title,
          deletedAt: entry.deletedAt,
          expiresAt: entry.expiresAt,
          meta: entry.meta,
        });
      }
    }
    return out.sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));
  };
  return {
    runs: readGroup(TRASH_RUNS_DIR, 'run'),
    websites: readGroup(TRASH_SITES_DIR, 'website'),
  };
}

export function restoreFromTrash(kind: 'run' | 'website', id: string): boolean {
  const dir = kind === 'run' ? TRASH_RUNS_DIR : TRASH_SITES_DIR;
  const p = resolveSafe(dir, `${safeId(id)}.json`);
  if (!p || !fs.existsSync(p)) return false;
  const entry = readJson<{ data?: Run | WebsiteBuild } | null>(p, null);
  if (!entry?.data) return false;
  if (kind === 'run') {
    saveRun(entry.data as Run);
  } else {
    saveBuild(entry.data as WebsiteBuild);
  }
  try {
    fs.unlinkSync(p);
  } catch {
    // ignore
  }
  return true;
}

export function deleteTrashForever(kind: 'run' | 'website', id: string): boolean {
  const dir = kind === 'run' ? TRASH_RUNS_DIR : TRASH_SITES_DIR;
  const p = resolveSafe(dir, `${safeId(id)}.json`);
  if (!p || !fs.existsSync(p)) return false;
  try {
    fs.unlinkSync(p);
    return true;
  } catch {
    return false;
  }
}

export function initStore(): { restartedBuildIds: string[] } {
  ensureDirs();
  // Clean trash older than 30 days
  const now = Date.now();
  for (const dir of [TRASH_RUNS_DIR, TRASH_SITES_DIR]) {
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
      const p = path.join(dir, f);
      const entry = readJson<{ deletedAt?: string } | null>(p, null);
      if (entry?.deletedAt && now - new Date(entry.deletedAt).getTime() > THIRTY_DAYS_MS) {
        try {
          fs.unlinkSync(p);
        } catch {
          // ignore
        }
      }
    }
  }
  // Mark interrupted working runs as stopped on restart
  for (const r of listRuns()) {
    let changed = false;
    if (r.status === 'searching') {
      r.status = 'stopped';
      r.error = 'Paused when the server restarted.';
      r.scouts = r.scouts.map((s) => (s.status === 'running' || s.status === 'waiting' ? { ...s, status: 'stopped' } : s));
      changed = true;
    }
    if (r.questionStatus === 'thinking') {
      r.questionStatus = 'stopped';
      changed = true;
    }
    if (r.briefStatus === 'writing') {
      r.briefStatus = 'stopped';
      changed = true;
    }
    if (changed) saveRun(r);
  }
  const restartedBuildIds: string[] = [];
  for (const b of listBuilds()) {
    if (b.status === 'building') {
      restartedBuildIds.push(b.id);
      b.status = 'stopped';
      b.error = 'Paused when the server restarted. Click Resume to continue.';
      b.finishedAt = new Date().toISOString();
      saveBuild(b);
    }
  }
  // Reset running mission
  const mission = getMission();
  if (mission.status === 'running') {
    mission.status = 'idle';
    saveMission(mission);
  }
  // Initialize settings file if missing
  if (!fs.existsSync(SETTINGS_FILE)) {
    saveSettings({});
  }
  return { restartedBuildIds };
}
