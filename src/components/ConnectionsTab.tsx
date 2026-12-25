import React, { useState } from 'react';
import { CheckCircle2, Circle, Cloud, ExternalLink, KeyRound, Plug, RefreshCw, Settings, Star, Terminal, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import type { ConnectionItem, SettingsState } from '../types';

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

  const [llmForm, setLlmForm] = useState({ baseUrl: '', model: '', apiKey: '' });
  const [hermesForm, setHermesForm] = useState({ baseUrl: 'http://127.0.0.1:8642/v1', model: 'hermes-agent', apiKey: '' });
  const [cfForm, setCfForm] = useState({ accountId: '', project: '', token: '' });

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

  return (
    <div style={{ maxWidth: 1080, margin: '0 auto', padding: '24px 20px 80px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 14, marginBottom: 22 }}>
        <div>
          <h1 style={{ fontSize: 28, fontWeight: 600, letterSpacing: '-0.03em', margin: 0 }}>Connections</h1>
          <p style={{ color: 'var(--muted)', fontSize: 14, margin: '4px 0 0' }}>
            Configure custom LLMs, Hermes-Agent, Google Flow, client discovery, and Cloudflare Pages or Netlify publishing.
          </p>
        </div>
        <button type="button" className="btn-secondary" onClick={onOpenSettings}>
          <Settings size={15} /> Appearance &amp; Models
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 14 }}>
        {connections.map((c) => {
          const ok = c.status === 'connected' || c.status === 'ready';
          const statusColor = ok ? '#1F9D55' : c.status === 'error' ? '#DC2626' : 'var(--muted)';
          const isEditing = editingId === c.id;

          return (
            <div
              key={c.id}
              style={{
                padding: 18,
                borderRadius: 16,
                border: '1px solid var(--line)',
                background: 'var(--surface)',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                  {c.id === 'cloudflare' ? (
                    <Cloud size={16} color={ok ? '#1F9D55' : 'var(--muted)'} />
                  ) : (
                    <Plug size={16} color={ok ? '#1F9D55' : 'var(--muted)'} />
                  )}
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
                        <label style={labelStyle}>Model</label>
                        <input
                          type="text"
                          value={llmForm.model}
                          onChange={(e) => setLlmForm((p) => ({ ...p, model: e.target.value }))}
                          placeholder="gpt-4o-mini"
                          style={inputStyle}
                        />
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
                        <label style={labelStyle}>Model</label>
                        <input
                          type="text"
                          value={hermesForm.model}
                          onChange={(e) => setHermesForm((p) => ({ ...p, model: e.target.value }))}
                          placeholder="hermes-agent"
                          style={inputStyle}
                        />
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
                          placeholder="compass"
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

              {c.canConfigure && c.id !== 'mobbin' && c.id !== 'google-flow' && c.id !== 'llm' && c.id !== 'hermes' && c.id !== 'cloudflare' && (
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
        })}
      </div>
    </div>
  );
};
