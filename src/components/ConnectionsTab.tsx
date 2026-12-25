import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Cloud,
  Cpu,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  KeyRound,
  Layers,
  Network,
  Palette,
  Plug,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Star,
  Terminal,
  Trash2,
} from 'lucide-react';
import { api } from '../lib/api';
import type { ConnectionItem, SettingsState } from '../types';

type ConnectionGroupId = 'ai' | 'design' | 'search' | 'publish' | 'network' | 'other';

interface GroupDef {
  id: ConnectionGroupId;
  label: string;
  desc: string;
  ids: string[];
}

const CONNECTION_GROUPS: GroupDef[] = [
  {
    id: 'ai',
    label: 'AI Engines',
    desc: 'Powers scouting, discovery questions, creative briefs, builds, reviews, and studio chat.',
    ids: ['models', 'llm', 'hermes'],
  },
  {
    id: 'design',
    label: 'Design & Media',
    desc: 'UI layout generation, imagery, and interactive component patterns for your builds.',
    ids: ['stitch', 'google-flow', 'higgsfield', 'c21'],
  },
  {
    id: 'search',
    label: 'Search & Discovery',
    desc: 'Web design reference scouting and Google Maps Client Finder.',
    ids: ['serpapi', 'research', 'pinterest', 'mobbin'],
  },
  {
    id: 'publish',
    label: 'Publishing',
    desc: 'Deploy generated websites to live public URLs with one click.',
    ids: ['cloudflare', 'netlify'],
  },
  {
    id: 'network',
    label: 'Network & Access',
    desc: 'Optional remote preview access over your private network.',
    ids: ['tailnet'],
  },
];

function groupForId(id: string): ConnectionGroupId {
  for (const g of CONNECTION_GROUPS) {
    if (g.ids.includes(id)) return g.id;
  }
  return 'other';
}

function groupIcon(id: ConnectionGroupId, size = 15) {
  switch (id) {
    case 'ai':
      return <Cpu size={size} />;
    case 'design':
      return <Palette size={size} />;
    case 'search':
      return <Search size={size} />;
    case 'publish':
      return <Cloud size={size} />;
    case 'network':
      return <Network size={size} />;
    default:
      return <Plug size={size} />;
  }
}

function cardIcon(id: string, ok: boolean) {
  const color = ok ? '#1F9D55' : 'var(--muted)';
  if (id === 'models' || id === 'llm' || id === 'hermes') return <Cpu size={16} color={color} />;
  if (id === 'stitch') return <Sparkles size={16} color={color} />;
  if (id === 'google-flow' || id === 'higgsfield') return <ImageIcon size={16} color={color} />;
  if (id === 'c21') return <Layers size={16} color={color} />;
  if (id === 'serpapi' || id === 'research' || id === 'pinterest' || id === 'mobbin') return <Search size={16} color={color} />;
  if (id === 'cloudflare') return <Cloud size={16} color={color} />;
  if (id === 'netlify') return <Globe size={16} color={color} />;
  if (id === 'tailnet') return <Network size={16} color={color} />;
  return <Plug size={16} color={color} />;
}

interface ConnectionsTabProps {
  connections: ConnectionItem[];
  onUpdate: (next: ConnectionItem[]) => void;
  onSettingsUpdate?: (s: SettingsState) => void;
  onOpenSettings: () => void;
  onNotify: (msg: string, error?: boolean) => void;
}

const LLM_PRESETS = [
  { label: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', model: 'anthropic/claude-3.5-sonnet' },
  { label: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  { label: 'Groq', baseUrl: 'https://api.groq.com/openai/v1', model: 'llama-3.3-70b-versatile' },
  { label: 'Ollama', baseUrl: 'http://127.0.0.1:11434/v1', model: 'qwen2.5:14b' },
];

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '8px 11px',
  borderRadius: 10,
  border: '1px solid var(--line)',
  background: 'var(--raised)',
  color: 'var(--text)',
  fontSize: 12.5,
  fontFamily: 'Geist Mono, monospace',
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 11,
  fontWeight: 600,
  color: 'var(--muted)',
  marginBottom: 4,
};

export const ConnectionsTab: React.FC<ConnectionsTabProps> = ({
  connections,
  onUpdate,
  onSettingsUpdate,
  onOpenSettings,
  onNotify,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [inputVal, setInputVal] = useState('');
  const [saving, setSaving] = useState(false);
  const [activeGroup, setActiveGroup] = useState<'all' | ConnectionGroupId>('all');
  const [query, setQuery] = useState('');

  const [llmForm, setLlmForm] = useState({ baseUrl: '', model: '', apiKey: '' });
  const [llmModels, setLlmModels] = useState<string[]>([]);
  const [loadingLlmModels, setLoadingLlmModels] = useState(false);
  const [hermesForm, setHermesForm] = useState({ baseUrl: 'http://127.0.0.1:8642/v1', model: 'hermes-agent', apiKey: '' });
  const [hermesModels, setHermesModels] = useState<string[]>([]);
  const [loadingHermesModels, setLoadingHermesModels] = useState(false);
  const [cfForm, setCfForm] = useState({ accountId: '', project: '', token: '' });
  const [stitchForm, setStitchForm] = useState({ apiKey: '', projectId: '', modelId: '' });

  const loadModelsFor = async (kind: 'llm' | 'hermes') => {
    const isLlm = kind === 'llm';
    const form = isLlm ? llmForm : hermesForm;
    if (!form.baseUrl.trim()) {
      onNotify(`Enter a ${isLlm ? 'Base URL' : 'Gateway URL'} first.`, true);
      return;
    }
    if (isLlm) setLoadingLlmModels(true);
    else setLoadingHermesModels(true);
    try {
      const res = isLlm
        ? await api.fetchLlmModels({ baseUrl: form.baseUrl.trim(), apiKey: form.apiKey.trim() || undefined })
        : await api.fetchHermesModels({ baseUrl: form.baseUrl.trim(), apiKey: form.apiKey.trim() || undefined });
      if (isLlm) setLlmModels(res.models);
      else setHermesModels(res.models);
      if (res.models.length === 0) {
        onNotify('Endpoint responded, but returned no models.', true);
      } else {
        if (!form.model.trim()) {
          if (isLlm) setLlmForm((p) => ({ ...p, model: res.models[0] }));
          else setHermesForm((p) => ({ ...p, model: res.models[0] }));
        }
        onNotify(`Loaded ${res.models.length} model${res.models.length === 1 ? '' : 's'}.`);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not fetch models', true);
    } finally {
      if (isLlm) setLoadingLlmModels(false);
      else setLoadingHermesModels(false);
    }
  };

  const saveConfig = async (id: string) => {
    setSaving(true);
    try {
      let res: { connections: ConnectionItem[] } | null = null;
      if (id === 'serpapi') res = await api.saveSerpKey(inputVal);
      else if (id === 'netlify') res = await api.saveNetlifyKey(inputVal);
      else if (id === 'higgsfield') res = await api.saveHiggsfieldKey(inputVal);
      else if (id === 'c21') res = await api.saveC21Key(inputVal);
      else if (id === 'tailnet') res = await api.saveTailnet(inputVal);
      if (res) {
        onUpdate(res.connections);
        onNotify(inputVal.trim() ? 'Connection saved' : 'Connection cleared');
      }
      setEditingId(null);
      setInputVal('');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not save connection', true);
    } finally {
      setSaving(false);
    }
  };

  const setDefaultAi = async (provider: 'gemini' | 'llm' | 'hermes', label: string) => {
    setSaving(true);
    try {
      const res = await api.setDefaultAiProvider(provider);
      onUpdate(res.connections);
      if (res.settings && onSettingsUpdate) onSettingsUpdate(res.settings);
      onNotify(`${label} set as active AI engine`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not switch AI engine', true);
    } finally {
      setSaving(false);
    }
  };

  const setDefaultPublisher = async (provider: 'cloudflare' | 'netlify', label: string) => {
    setSaving(true);
    try {
      const res = await api.setDefaultPublishProvider(provider);
      onUpdate(res.connections);
      onNotify(`${label} set as default publisher`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not switch default publisher', true);
    } finally {
      setSaving(false);
    }
  };

  const submitLlm = async (opts: { test?: boolean; clear?: boolean }) => {
    setSaving(true);
    try {
      const res = await api.saveLlmConfig(
        opts.clear
          ? { clear: true }
          : {
              baseUrl: llmForm.baseUrl.trim(),
              model: llmForm.model.trim(),
              apiKey: llmForm.apiKey.trim() || undefined,
              test: opts.test,
            }
      );
      onUpdate(res.connections);
      if (opts.clear) {
        setLlmForm({ baseUrl: '', model: '', apiKey: '' });
        setEditingId(null);
        onNotify('Custom LLM cleared');
      } else if (res.test) {
        onNotify(res.test.ok ? `Custom LLM ready: ${res.test.message}` : res.test.message, !res.test.ok);
        if (res.test.ok) setEditingId(null);
      } else {
        onNotify('Custom LLM saved');
        setEditingId(null);
      }
      setLlmForm((p) => ({ ...p, apiKey: '' }));
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not save Custom LLM', true);
    } finally {
      setSaving(false);
    }
  };

  const submitHermes = async (opts: { test?: boolean; clear?: boolean }) => {
    setSaving(true);
    try {
      const res = await api.saveHermesConfig(
        opts.clear
          ? { clear: true }
          : {
              baseUrl: hermesForm.baseUrl.trim(),
              model: hermesForm.model.trim(),
              apiKey: hermesForm.apiKey.trim() || undefined,
              test: opts.test,
            }
      );
      onUpdate(res.connections);
      if (opts.clear) {
        setHermesForm({ baseUrl: 'http://127.0.0.1:8642/v1', model: 'hermes-agent', apiKey: '' });
        setEditingId(null);
        onNotify('Hermes-Agent cleared');
      } else if (res.test) {
        onNotify(res.test.ok ? `Hermes-Agent ready: ${res.test.message}` : res.test.message, !res.test.ok);
        if (res.test.ok) setEditingId(null);
      } else {
        onNotify('Hermes-Agent saved');
        setEditingId(null);
      }
      setHermesForm((p) => ({ ...p, apiKey: '' }));
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not save Hermes-Agent', true);
    } finally {
      setSaving(false);
    }
  };

  const submitCloudflare = async (clear?: boolean) => {
    setSaving(true);
    try {
      const res = await api.saveCloudflareConfig(
        clear
          ? { clear: true }
          : {
              accountId: cfForm.accountId.trim(),
              project: cfForm.project.trim(),
              token: cfForm.token.trim() || undefined,
            }
      );
      onUpdate(res.connections);
      if (clear) {
        setCfForm({ accountId: '', project: '', token: '' });
        setEditingId(null);
        onNotify('Cloudflare Pages cleared');
      } else {
        setCfForm((p) => ({ ...p, token: '' }));
        setEditingId(null);
        onNotify('Cloudflare Pages verified and connected');
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not verify Cloudflare Pages', true);
    } finally {
      setSaving(false);
    }
  };

  const submitStitch = async (clear?: boolean) => {
    setSaving(true);
    try {
      const res = await api.saveStitchConfig(
        clear
          ? { clear: true }
          : {
              apiKey: stitchForm.apiKey.trim() || undefined,
              projectId: stitchForm.projectId.trim(),
              modelId: stitchForm.modelId.trim(),
            }
      );
      onUpdate(res.connections);
      if (clear) {
        setStitchForm({ apiKey: '', projectId: '', modelId: '' });
        setEditingId(null);
        onNotify('Google Stitch cleared');
      } else {
        setStitchForm((p) => ({ ...p, apiKey: '' }));
        setEditingId(null);
        onNotify(res.verified?.message || 'Google Stitch verified and connected');
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not verify Google Stitch', true);
    } finally {
      setSaving(false);
    }
  };

  const activeAi = connections.find((c) => c.meta?.kind === 'ai_provider' && c.meta?.isDefault);
  const defaultImage = connections.find((c) => c.meta?.kind === 'image_provider' && c.meta?.isDefault);
  const defaultPublish = connections.find((c) => c.meta?.kind === 'publish_provider' && c.meta?.isDefault);
  const stitchConn = connections.find((c) => c.id === 'stitch');
  const activeCount = connections.filter((c) => c.status === 'connected' || c.status === 'ready').length;

  const groupedSections = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = connections.filter((c) => {
      if (activeGroup !== 'all' && groupForId(c.id) !== activeGroup) return false;
      if (q && !`${c.name} ${c.summary} ${c.detail || ''} ${c.id}`.toLowerCase().includes(q)) return false;
      return true;
    });

    const buckets = new Map<ConnectionGroupId, ConnectionItem[]>();
    for (const c of filtered) {
      const g = groupForId(c.id);
      buckets.set(g, [...(buckets.get(g) || []), c]);
    }

    const result: { id: ConnectionGroupId; label: string; desc: string; items: ConnectionItem[] }[] = [];
    for (const def of CONNECTION_GROUPS) {
      const raw = buckets.get(def.id) || [];
      if (!raw.length) continue;
      const ordered = [...raw].sort((a, b) => def.ids.indexOf(a.id) - def.ids.indexOf(b.id));
      result.push({ id: def.id, label: def.label, desc: def.desc, items: ordered });
    }
    const others = buckets.get('other') || [];
    if (others.length) {
      result.push({ id: 'other', label: 'Other', desc: 'Additional integrations.', items: others });
    }
    return result;
  }, [connections, activeGroup, query]);

  const renderCard = (c: ConnectionItem) => {
    const ok = c.status === 'connected' || c.status === 'ready';
    const statusColor = ok ? '#1F9D55' : c.status === 'error' ? '#DC2626' : 'var(--muted)';
    const isEditing = editingId === c.id;

    return (
      <div
        key={c.id}
        style={{
          padding: 18,
          borderRadius: 16,
          border: c.meta?.isDefault
            ? '1.5px solid color-mix(in srgb, var(--accent) 55%, var(--line))'
            : '1px solid var(--line)',
          background: 'var(--surface)',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            {cardIcon(c.id, ok)}
            <h2 style={{ fontSize: 15.5, fontWeight: 600, margin: 0 }}>{c.name}</h2>
                  {c.meta?.isDefault && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 3,
                        fontSize: 10,
                        fontWeight: 700,
                        fontFamily: 'Geist Mono, monospace',
                        color: 'var(--accent)',
                        background: 'color-mix(in srgb, var(--accent) 14%, transparent)',
                        padding: '2px 7px',
                        borderRadius: 999,
                      }}
                    >
                      <Star size={9} fill="currentColor" /> DEFAULT
                    </span>
                  )}
                </div>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11, fontWeight: 600, fontFamily: 'Geist Mono, monospace', color: statusColor, textTransform: 'uppercase', flexShrink: 0 }}>
                  {ok ? <CheckCircle2 size={12} /> : <Circle size={12} />}
                  {c.status.replace('_', ' ')}
                </span>
              </div>

              <p style={{ fontSize: 13, color: 'var(--text)', margin: 0, lineHeight: 1.45 }}>{c.summary}</p>
              {c.detail && <p style={{ fontSize: 12, color: 'var(--muted)', margin: 0, lineHeight: 1.4 }}>{c.detail}</p>}

              {c.id === 'models' && !c.meta?.isDefault && (
                <div style={{ marginTop: 'auto', paddingTop: 6 }}>
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ fontSize: 12, padding: '6px 12px' }}
                    disabled={saving}
                    onClick={() => setDefaultAi('gemini', 'Builder AI Engine')}
                  >
                    <Star size={12} /> Set default
                  </button>
                </div>
              )}

              {c.id === 'llm' && (
                <div style={{ marginTop: 'auto', paddingTop: 6, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {isEditing ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                        {LLM_PRESETS.map((p) => (
                          <button
                            key={p.label}
                            type="button"
                            className="btn-ghost"
                            style={{ fontSize: 11, padding: '3px 8px', border: '1px solid var(--line)', borderRadius: 999 }}
                            onClick={() => setLlmForm((prev) => ({ ...prev, baseUrl: p.baseUrl, model: p.model }))}
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                      <div>
                        <label style={labelStyle}>Base URL</label>
                        <input
                          type="url"
                          value={llmForm.baseUrl}
                          onChange={(e) => setLlmForm((p) => ({ ...p, baseUrl: e.target.value }))}
                          placeholder="https://openrouter.ai/api/v1"
                          style={inputStyle}
                        />
                      </div>
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                          <label style={{ ...labelStyle, marginBottom: 0 }}>Model</label>
                          <button
                            type="button"
                            className="btn-ghost"
                            style={{ fontSize: 11, padding: '2px 7px' }}
                            disabled={loadingLlmModels}
                            onClick={() => loadModelsFor('llm')}
                          >
                            <RefreshCw size={10} className={loadingLlmModels ? 'animate-spin' : undefined} />{' '}
                            {loadingLlmModels ? 'Fetching...' : 'Fetch models'}
                          </button>
                        </div>
                        <input
                          type="text"
                          list="llm-models-list"
                          value={llmForm.model}
                          onChange={(e) => setLlmForm((p) => ({ ...p, model: e.target.value }))}
                          placeholder="gpt-4o-mini"
                          style={inputStyle}
                        />
                        {llmModels.length > 0 && (
                          <>
                            <datalist id="llm-models-list">
                              {llmModels.map((m) => (
                                <option key={m} value={m} />
                              ))}
                            </datalist>
                            <select
                              value={llmModels.includes(llmForm.model) ? llmForm.model : ''}
                              onChange={(e) => {
                                if (e.target.value) setLlmForm((p) => ({ ...p, model: e.target.value }));
                              }}
                              style={{ ...inputStyle, marginTop: 6, fontSize: 12 }}
                            >
                              <option value="">Choose from {llmModels.length} live models...</option>
                              {llmModels.map((m) => (
                                <option key={m} value={m}>{m}</option>
                              ))}
                            </select>
                          </>
                        )}
                      </div>
                      <div>
                        <label style={labelStyle}>API key (optional{c.meta?.hasKey ? ' — saved, leave blank to keep' : ''})</label>
                        <input
                          type="password"
                          value={llmForm.apiKey}
                          onChange={(e) => setLlmForm((p) => ({ ...p, apiKey: e.target.value }))}
                          placeholder={c.meta?.hasKey ? '•••••••• (keep existing)' : 'sk-...'}
                          style={inputStyle}
                        />
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button type="button" className="btn-primary" style={{ fontSize: 12, padding: '6px 11px' }} disabled={saving} onClick={() => submitLlm({ test: true })}>
                          {saving ? 'Testing...' : 'Save & test'}
                        </button>
                        <button type="button" className="btn-secondary" style={{ fontSize: 12, padding: '6px 11px' }} disabled={saving} onClick={() => submitLlm({})}>
                          Save
                        </button>
                        {c.status === 'connected' && (
                          <button type="button" className="btn-ghost" style={{ fontSize: 12, padding: '6px 8px', color: '#DC2626' }} disabled={saving} onClick={() => submitLlm({ clear: true })}>
                            <Trash2 size={12} /> Clear
                          </button>
                        )}
                        <button type="button" className="btn-ghost" style={{ fontSize: 12, padding: '6px 8px' }} onClick={() => setEditingId(null)}>
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ fontSize: 12, padding: '6px 11px' }}
                        onClick={() => {
                          setEditingId(c.id);
                          setLlmForm({
                            baseUrl: String(c.meta?.baseUrl || ''),
                            model: String(c.meta?.model || ''),
                            apiKey: '',
                          });
                        }}
                      >
                        <KeyRound size={12} /> {c.status === 'connected' ? 'Configure' : 'Connect'}
                      </button>
                      {c.status === 'connected' && (
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ fontSize: 12, padding: '6px 10px' }}
                          disabled={saving}
                          onClick={async () => {
                            setSaving(true);
                            try {
                              const res = await api.testLlm();
                              onUpdate(res.connections);
                              onNotify(res.test.ok ? `Custom LLM OK: ${res.test.message}` : res.test.message, !res.test.ok);
                            } catch (err) {
                              onNotify(err instanceof Error ? err.message : 'Test failed', true);
                            } finally {
                              setSaving(false);
                            }
                          }}
                        >
                          <RefreshCw size={12} /> Test
                        </button>
                      )}
                      {c.status === 'connected' && !c.meta?.isDefault && (
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ fontSize: 12, padding: '6px 10px' }}
                          disabled={saving}
                          onClick={() => setDefaultAi('llm', 'Custom LLM')}
                        >
                          <Star size={12} /> Set default
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {c.id === 'hermes' && (
                <div style={{ marginTop: 'auto', paddingTop: 6, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {isEditing ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div>
                        <label style={labelStyle}>Gateway URL</label>
                        <input
                          type="url"
                          value={hermesForm.baseUrl}
                          onChange={(e) => setHermesForm((p) => ({ ...p, baseUrl: e.target.value }))}
                          placeholder="http://127.0.0.1:8642/v1"
                          style={inputStyle}
                        />
                      </div>
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                          <label style={{ ...labelStyle, marginBottom: 0 }}>Model</label>
                          <button
                            type="button"
                            className="btn-ghost"
                            style={{ fontSize: 11, padding: '2px 7px' }}
                            disabled={loadingHermesModels}
                            onClick={() => loadModelsFor('hermes')}
                          >
                            <RefreshCw size={10} className={loadingHermesModels ? 'animate-spin' : undefined} />{' '}
                            {loadingHermesModels ? 'Fetching...' : 'Fetch models'}
                          </button>
                        </div>
                        <input
                          type="text"
                          list="hermes-models-list"
                          value={hermesForm.model}
                          onChange={(e) => setHermesForm((p) => ({ ...p, model: e.target.value }))}
                          placeholder="hermes-agent"
                          style={inputStyle}
                        />
                        {hermesModels.length > 0 && (
                          <>
                            <datalist id="hermes-models-list">
                              {hermesModels.map((m) => (
                                <option key={m} value={m} />
                              ))}
                            </datalist>
                            <select
                              value={hermesModels.includes(hermesForm.model) ? hermesForm.model : ''}
                              onChange={(e) => {
                                if (e.target.value) setHermesForm((p) => ({ ...p, model: e.target.value }));
                              }}
                              style={{ ...inputStyle, marginTop: 6, fontSize: 12 }}
                            >
                              <option value="">Choose from {hermesModels.length} live models...</option>
                              {hermesModels.map((m) => (
                                <option key={m} value={m}>{m}</option>
                              ))}
                            </select>
                          </>
                        )}
                      </div>
                      <div>
                        <label style={labelStyle}>API_SERVER_KEY (optional{c.meta?.hasKey ? ' — saved, leave blank to keep' : ''})</label>
                        <input
                          type="password"
                          value={hermesForm.apiKey}
                          onChange={(e) => setHermesForm((p) => ({ ...p, apiKey: e.target.value }))}
                          placeholder={c.meta?.hasKey ? '•••••••• (keep existing)' : 'Bearer token if enabled'}
                          style={inputStyle}
                        />
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button type="button" className="btn-primary" style={{ fontSize: 12, padding: '6px 11px' }} disabled={saving} onClick={() => submitHermes({ test: true })}>
                          {saving ? 'Testing...' : 'Save & test'}
                        </button>
                        <button type="button" className="btn-secondary" style={{ fontSize: 12, padding: '6px 11px' }} disabled={saving} onClick={() => submitHermes({})}>
                          Save
                        </button>
                        {c.status === 'connected' && (
                          <button type="button" className="btn-ghost" style={{ fontSize: 12, padding: '6px 8px', color: '#DC2626' }} disabled={saving} onClick={() => submitHermes({ clear: true })}>
                            <Trash2 size={12} /> Clear
                          </button>
                        )}
                        <button type="button" className="btn-ghost" style={{ fontSize: 12, padding: '6px 8px' }} onClick={() => setEditingId(null)}>
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ fontSize: 12, padding: '6px 11px' }}
                        onClick={() => {
                          setEditingId(c.id);
                          setHermesForm({
                            baseUrl: String(c.meta?.baseUrl || 'http://127.0.0.1:8642/v1'),
                            model: String(c.meta?.model || 'hermes-agent'),
                            apiKey: '',
                          });
                        }}
                      >
                        <Terminal size={12} /> {c.status === 'connected' ? 'Configure' : 'Connect'}
                      </button>
                      {c.status === 'connected' && (
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ fontSize: 12, padding: '6px 10px' }}
                          disabled={saving}
                          onClick={async () => {
                            setSaving(true);
                            try {
                              const res = await api.testHermes();
                              onUpdate(res.connections);
                              onNotify(res.test.ok ? `Hermes-Agent OK: ${res.test.message}` : res.test.message, !res.test.ok);
                            } catch (err) {
                              onNotify(err instanceof Error ? err.message : 'Test failed', true);
                            } finally {
                              setSaving(false);
                            }
                          }}
                        >
                          <RefreshCw size={12} /> Test
                        </button>
                      )}
                      {c.status === 'connected' && !c.meta?.isDefault && (
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ fontSize: 12, padding: '6px 10px' }}
                          disabled={saving}
                          onClick={() => setDefaultAi('hermes', 'Hermes-Agent')}
                        >
                          <Star size={12} /> Set default
                        </button>
                      )}
                      <a
                        href={String(c.meta?.url || 'https://github.com/NousResearch/hermes-agent')}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-ghost"
                        style={{ fontSize: 12, padding: '6px 8px', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                      >
                        GitHub <ExternalLink size={12} />
                      </a>
                    </div>
                  )}
                </div>
              )}

              {c.id === 'cloudflare' && (
                <div style={{ marginTop: 'auto', paddingTop: 6, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {isEditing ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div>
                        <label style={labelStyle}>Account ID</label>
                        <input
                          type="text"
                          value={cfForm.accountId}
                          onChange={(e) => setCfForm((p) => ({ ...p, accountId: e.target.value }))}
                          placeholder="32-char Cloudflare Account ID"
                          style={inputStyle}
                        />
                      </div>
                      <div>
                        <label style={labelStyle}>Project prefix (optional)</label>
                        <input
                          type="text"
                          value={cfForm.project}
                          onChange={(e) => setCfForm((p) => ({ ...p, project: e.target.value }))}
                          placeholder="my-site"
                          style={inputStyle}
                        />
                      </div>
                      <div>
                        <label style={labelStyle}>API Token — Pages:Edit{c.meta?.hasKey ? ' (leave blank to keep)' : ''}</label>
                        <input
                          type="password"
                          value={cfForm.token}
                          onChange={(e) => setCfForm((p) => ({ ...p, token: e.target.value }))}
                          placeholder={c.meta?.hasKey ? '•••••••• (keep existing)' : 'Paste Cloudflare API token...'}
                          style={inputStyle}
                        />
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button type="button" className="btn-primary" style={{ fontSize: 12, padding: '6px 11px' }} disabled={saving} onClick={() => submitCloudflare(false)}>
                          {saving ? 'Verifying...' : 'Save & verify'}
                        </button>
                        {c.status === 'connected' && (
                          <button type="button" className="btn-ghost" style={{ fontSize: 12, padding: '6px 8px', color: '#DC2626' }} disabled={saving} onClick={() => submitCloudflare(true)}>
                            <Trash2 size={12} /> Clear
                          </button>
                        )}
                        <button type="button" className="btn-ghost" style={{ fontSize: 12, padding: '6px 8px' }} onClick={() => setEditingId(null)}>
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ fontSize: 12, padding: '6px 11px' }}
                        onClick={() => {
                          setEditingId(c.id);
                          setCfForm({
                            accountId: String(c.meta?.accountId || ''),
                            project: String(c.meta?.project || ''),
                            token: '',
                          });
                        }}
                      >
                        <KeyRound size={12} /> {c.status === 'connected' ? 'Update' : 'Connect'}
                      </button>
                      {c.status === 'connected' && !c.meta?.isDefault && (
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ fontSize: 12, padding: '6px 10px' }}
                          disabled={saving}
                          onClick={() => setDefaultPublisher('cloudflare', 'Cloudflare Pages')}
                        >
                          <Star size={12} /> Set default
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {c.id === 'google-flow' && (
                <div style={{ marginTop: 'auto', paddingTop: 6, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {isEditing ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <input
                        type="text"
                        value={inputVal}
                        onChange={(e) => setInputVal(e.target.value)}
                        placeholder="gflow (or /path/to/gflow)"
                        style={inputStyle}
                      />
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn-primary"
                          style={{ fontSize: 12, padding: '6px 12px' }}
                          disabled={saving}
                          onClick={async () => {
                            setSaving(true);
                            try {
                              const res = await api.checkGoogleFlow(inputVal.trim() || 'gflow');
                              onUpdate(res.connections);
                              onNotify(res.gflow.authenticated ? 'gflow-cli connected and authenticated' : res.gflow.detail, !res.gflow.authenticated);
                              setEditingId(null);
                              setInputVal('');
                            } catch (err) {
                              onNotify(err instanceof Error ? err.message : 'Check failed', true);
                            } finally {
                              setSaving(false);
                            }
                          }}
                        >
                          {saving ? 'Checking...' : 'Save & check'}
                        </button>
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ fontSize: 12, padding: '6px 12px' }}
                          onClick={() => {
                            setEditingId(null);
                            setInputVal('');
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                      <button
                        type="button"
                        className="btn-primary"
                        style={{ fontSize: 12, padding: '6px 11px' }}
                        disabled={saving}
                        onClick={async () => {
                          setSaving(true);
                          try {
                            const res = await api.checkGoogleFlow();
                            onUpdate(res.connections);
                            onNotify(res.gflow.authenticated ? 'gflow-cli authenticated and ready' : res.gflow.detail, !res.gflow.authenticated);
                          } catch (err) {
                            onNotify(err instanceof Error ? err.message : 'Could not check gflow-cli', true);
                          } finally {
                            setSaving(false);
                          }
                        }}
                      >
                        <RefreshCw size={12} /> Check CLI
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ fontSize: 12, padding: '6px 10px' }}
                        onClick={() => {
                          setEditingId(c.id);
                          setInputVal(String(c.meta?.bin || 'gflow'));
                        }}
                      >
                        <Terminal size={12} /> Path
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ fontSize: 12, padding: '6px 10px' }}
                        onClick={async () => {
                          const turningOn = c.status === 'not_connected';
                          const res = await api.toggleGoogleFlow(turningOn);
                          onUpdate(res.connections);
                          onNotify(turningOn ? 'Google Flow (gflow-cli) enabled' : 'Google Flow disabled');
                        }}
                      >
                        {c.status === 'not_connected' ? 'Enable' : 'Disable'}
                      </button>
                      {!c.meta?.isDefault && (
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ fontSize: 12, padding: '6px 10px' }}
                          onClick={async () => {
                            const res = await api.setDefaultImageProvider('google-flow');
                            onUpdate(res.connections);
                            onNotify('Google Flow (gflow-cli) set as default');
                          }}
                        >
                          <Star size={12} /> Set default
                        </button>
                      )}
                      <a
                        href={String(c.meta?.url || 'https://github.com/ffroliva/gflow-cli')}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-ghost"
                        style={{ fontSize: 12, padding: '6px 8px', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                      >
                        GitHub <ExternalLink size={12} />
                      </a>
                    </div>
                  )}
                </div>
              )}

              {c.id === 'mobbin' && (
                <div style={{ marginTop: 'auto', paddingTop: 6 }}>
                  <button
                    type="button"
                    className={c.status === 'connected' ? 'btn-secondary' : 'btn-primary'}
                    style={{ fontSize: 12.5, padding: '7px 14px' }}
                    onClick={async () => {
                      const res = await api.toggleMobbin(c.status !== 'connected');
                      onUpdate(res.connections);
                      onNotify(c.status === 'connected' ? 'Mobbin disabled' : 'Mobbin enabled in scouting');
                    }}
                  >
                    {c.status === 'connected' ? 'Disconnect' : 'Enable Mobbin'}
                  </button>
                </div>
              )}

              {c.id === 'stitch' && (
                <div style={{ marginTop: 'auto', paddingTop: 6, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {isEditing ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div>
                        <label style={labelStyle}>Stitch API Key — X-Goog-Api-Key{c.meta?.hasKey ? ' (leave blank to keep)' : ''}</label>
                        <input
                          type="password"
                          value={stitchForm.apiKey}
                          onChange={(e) => setStitchForm((p) => ({ ...p, apiKey: e.target.value }))}
                          placeholder={c.meta?.hasKey ? '•••••••• (keep existing)' : 'Paste Stitch API key...'}
                          style={inputStyle}
                        />
                      </div>
                      <div>
                        <label style={labelStyle}>Default Project ID (optional — auto-creates if blank)</label>
                        <input
                          type="text"
                          value={stitchForm.projectId}
                          onChange={(e) => setStitchForm((p) => ({ ...p, projectId: e.target.value }))}
                          placeholder="e.g. 1234567890"
                          style={inputStyle}
                        />
                      </div>
                      <div>
                        <label style={labelStyle}>Model (optional)</label>
                        <select
                          value={stitchForm.modelId}
                          onChange={(e) => setStitchForm((p) => ({ ...p, modelId: e.target.value }))}
                          style={inputStyle}
                        >
                          <option value="">Stitch default</option>
                          <option value="GEMINI_3_FLASH">GEMINI_3_FLASH (Fast)</option>
                          <option value="GEMINI_3_1_PRO">GEMINI_3_1_PRO (Highest quality)</option>
                        </select>
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button type="button" className="btn-primary" style={{ fontSize: 12, padding: '6px 11px' }} disabled={saving} onClick={() => submitStitch(false)}>
                          {saving ? 'Verifying...' : 'Save & verify'}
                        </button>
                        {c.status === 'connected' && (
                          <button type="button" className="btn-ghost" style={{ fontSize: 12, padding: '6px 8px', color: '#DC2626' }} disabled={saving} onClick={() => submitStitch(true)}>
                            <Trash2 size={12} /> Clear
                          </button>
                        )}
                        <button type="button" className="btn-ghost" style={{ fontSize: 12, padding: '6px 8px' }} onClick={() => setEditingId(null)}>
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ fontSize: 12, padding: '6px 11px' }}
                        onClick={() => {
                          setEditingId(c.id);
                          setStitchForm({
                            apiKey: '',
                            projectId: String(c.meta?.projectId || ''),
                            modelId: String(c.meta?.modelId || ''),
                          });
                        }}
                      >
                        <KeyRound size={12} /> {c.status === 'connected' ? 'Configure' : 'Connect'}
                      </button>
                      {c.status === 'connected' && (
                        <>
                          <button
                            type="button"
                            className="btn-secondary"
                            style={{ fontSize: 12, padding: '6px 10px' }}
                            disabled={saving}
                            onClick={async () => {
                              setSaving(true);
                              try {
                                const res = await api.testStitch();
                                onUpdate(res.connections);
                                onNotify(res.verified.message);
                              } catch (err) {
                                onNotify(err instanceof Error ? err.message : 'Test failed', true);
                              } finally {
                                setSaving(false);
                              }
                            }}
                          >
                            <RefreshCw size={12} /> Test
                          </button>
                          <button
                            type="button"
                            className="btn-secondary"
                            style={{ fontSize: 12, padding: '6px 10px' }}
                            disabled={saving}
                            onClick={async () => {
                              setSaving(true);
                              try {
                                const next = !c.meta?.isDefault;
                                const res = await api.setStitchDefault(next);
                                onUpdate(res.connections);
                                onNotify(next ? 'Google Stitch set as default UI designer' : 'Google Stitch default turned off');
                              } catch (err) {
                                onNotify(err instanceof Error ? err.message : 'Could not update default', true);
                              } finally {
                                setSaving(false);
                              }
                            }}
                          >
                            <Star size={12} /> {c.meta?.isDefault ? 'Disable default' : 'Use by default'}
                          </button>
                        </>
                      )}
                      <a
                        href={String(c.meta?.url || 'https://stitch.withgoogle.com')}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-ghost"
                        style={{ fontSize: 12, padding: '6px 8px', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                      >
                        Stitch <ExternalLink size={12} />
                      </a>
                    </div>
                  )}
                </div>
              )}

              {c.canConfigure && c.id !== 'mobbin' && c.id !== 'google-flow' && c.id !== 'llm' && c.id !== 'hermes' && c.id !== 'cloudflare' && c.id !== 'stitch' && (
                <div style={{ marginTop: 'auto', paddingTop: 6 }}>
                  {isEditing ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <input
                        type={c.id === 'tailnet' ? 'url' : 'password'}
                        value={inputVal}
                        onChange={(e) => setInputVal(e.target.value)}
                        placeholder={c.id === 'tailnet' ? 'https://your-machine.ts.net' : `Paste ${c.name} key/token...`}
                        style={{
                          width: '100%',
                          padding: '8px 11px',
                          borderRadius: 10,
                          border: '1px solid var(--line)',
                          background: 'var(--raised)',
                          color: 'var(--text)',
                          fontSize: 13,
                        }}
                      />
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="btn-primary" style={{ fontSize: 12, padding: '6px 12px' }} disabled={saving} onClick={() => saveConfig(c.id)}>
                          {saving ? 'Checking...' : 'Save'}
                        </button>
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ fontSize: 12, padding: '6px 12px' }}
                          onClick={() => {
                            setEditingId(null);
                            setInputVal('');
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ fontSize: 12.5, padding: '7px 12px' }}
                        onClick={() => {
                          setEditingId(c.id);
                          setInputVal('');
                        }}
                      >
                        <KeyRound size={13} /> {c.status === 'connected' ? 'Update key' : 'Connect'}
                      </button>
                      {c.id === 'higgsfield' && c.status === 'connected' && !c.meta?.isDefault && (
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ fontSize: 12.5, padding: '7px 12px' }}
                          onClick={async () => {
                            const res = await api.setDefaultImageProvider('higgsfield');
                            onUpdate(res.connections);
                            onNotify('Higgsfield set as default image generator');
                          }}
                        >
                          <Star size={12} /> Set as default
                        </button>
                      )}
                      {c.id === 'netlify' && c.status === 'connected' && !c.meta?.isDefault && (
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ fontSize: 12.5, padding: '7px 12px' }}
                          disabled={saving}
                          onClick={() => setDefaultPublisher('netlify', 'Netlify Publishing')}
                        >
                          <Star size={12} /> Set default
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
    );
  };

  return (
    <div style={{ maxWidth: 1120, margin: '0 auto', padding: '24px 20px 80px' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 14, marginBottom: 18 }}>
        <div>
          <h1 style={{ fontSize: 28, fontWeight: 600, letterSpacing: '-0.03em', margin: 0 }}>Connections</h1>
          <p style={{ color: 'var(--muted)', fontSize: 14, margin: '4px 0 0' }}>
            {activeCount} of {connections.length} ready — organized by AI engines, design &amp; media, search, publishing, and network.
          </p>
        </div>
        <button type="button" className="btn-secondary" onClick={onOpenSettings}>
          <Settings size={15} /> Appearance &amp; Models
        </button>
      </div>

      {/* Active stack summary strip */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: 10,
          marginBottom: 18,
        }}
      >
        {[
          { label: 'AI ENGINE', value: activeAi?.name || 'Builder AI Engine', group: 'ai' as ConnectionGroupId, active: Boolean(activeAi) },
          {
            label: 'UI DESIGN',
            value: stitchConn?.status === 'connected' ? (stitchConn.meta?.isDefault ? 'Google Stitch (Default)' : 'Google Stitch (Optional)') : 'Active AI Engine',
            group: 'design' as ConnectionGroupId,
            active: stitchConn?.status === 'connected',
          },
          { label: 'IMAGES', value: defaultImage?.name || 'Google Flow (gflow-cli)', group: 'design' as ConnectionGroupId, active: Boolean(defaultImage) },
          { label: 'PUBLISHING', value: defaultPublish?.name || 'Local preview only', group: 'publish' as ConnectionGroupId, active: Boolean(defaultPublish) },
        ].map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => setActiveGroup((prev) => (prev === item.group ? 'all' : item.group))}
            style={{
              textAlign: 'left',
              padding: '11px 14px',
              borderRadius: 12,
              border: activeGroup === item.group ? '1px solid var(--accent)' : '1px solid var(--line)',
              background: 'var(--surface)',
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              gap: 3,
            }}
          >
            <span style={{ fontSize: 10, fontWeight: 700, fontFamily: 'Geist Mono, monospace', color: 'var(--muted)', letterSpacing: '0.06em' }}>
              {item.label}
            </span>
            <span style={{ fontSize: 13, fontWeight: 600, color: item.active ? 'var(--text)' : 'var(--muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {item.value}
            </span>
          </button>
        ))}
      </div>

      {/* Category filter pills + search */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 22 }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setActiveGroup('all')}
            style={{
              padding: '6px 12px',
              borderRadius: 999,
              border: activeGroup === 'all' ? '1px solid var(--accent)' : '1px solid var(--line)',
              background: activeGroup === 'all' ? 'color-mix(in srgb, var(--accent) 14%, var(--surface))' : 'var(--surface)',
              color: 'var(--text)',
              fontSize: 12,
              fontWeight: 550,
              cursor: 'pointer',
            }}
          >
            All ({connections.length})
          </button>
          {CONNECTION_GROUPS.map((g) => {
            const count = connections.filter((c) => groupForId(c.id) === g.id).length;
            if (!count) return null;
            const on = activeGroup === g.id;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => setActiveGroup(g.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 12px',
                  borderRadius: 999,
                  border: on ? '1px solid var(--accent)' : '1px solid var(--line)',
                  background: on ? 'color-mix(in srgb, var(--accent) 14%, var(--surface))' : 'var(--surface)',
                  color: 'var(--text)',
                  fontSize: 12,
                  fontWeight: 550,
                  cursor: 'pointer',
                }}
              >
                {groupIcon(g.id, 13)} {g.label} ({count})
              </button>
            );
          })}
        </div>

        <div style={{ position: 'relative', minWidth: 210, flex: '0 1 250px' }}>
          <Search size={14} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter connections..."
            style={{
              width: '100%',
              padding: '7px 12px 7px 32px',
              borderRadius: 999,
              border: '1px solid var(--line)',
              background: 'var(--surface)',
              color: 'var(--text)',
              fontSize: 12.5,
            }}
          />
        </div>
      </div>

      {/* Categorized sections */}
      {groupedSections.length === 0 ? (
        <div style={{ padding: '44px 20px', textAlign: 'center', borderRadius: 16, border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--muted)', fontSize: 13.5 }}>
          No connections match &ldquo;{query}&rdquo;.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
          {groupedSections.map((section) => {
            const readyInSection = section.items.filter((i) => i.status === 'connected' || i.status === 'ready').length;
            return (
              <section key={section.id}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, flexWrap: 'wrap', marginBottom: 12, paddingBottom: 8, borderBottom: '1px solid var(--line)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ color: 'var(--accent)', display: 'inline-flex' }}>{groupIcon(section.id, 16)}</span>
                    <h2 style={{ fontSize: 16, fontWeight: 600, margin: 0, letterSpacing: '-0.015em' }}>{section.label}</h2>
                    <span style={{ fontSize: 11, fontFamily: 'Geist Mono, monospace', color: 'var(--muted)' }}>
                      {readyInSection}/{section.items.length} ready
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: 12.5, color: 'var(--muted)' }}>{section.desc}</p>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))', gap: 14 }}>
                  {section.items.map(renderCard)}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};
