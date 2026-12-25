import React, { useState } from 'react';
import { CheckCircle2, Circle, ExternalLink, KeyRound, Plug, RefreshCw, Settings, Star, Terminal } from 'lucide-react';
import { api } from '../lib/api';
import type { ConnectionItem } from '../types';

interface ConnectionsTabProps {
  connections: ConnectionItem[];
  onUpdate: (next: ConnectionItem[]) => void;
  onOpenSettings: () => void;
  onNotify: (msg: string, error?: boolean) => void;
}

export const ConnectionsTab: React.FC<ConnectionsTabProps> = ({
  connections,
  onUpdate,
  onOpenSettings,
  onNotify,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [inputVal, setInputVal] = useState('');
  const [saving, setSaving] = useState(false);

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

  return (
    <div style={{ maxWidth: 1080, margin: '0 auto', padding: '24px 20px 80px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 14, marginBottom: 22 }}>
        <div>
          <h1 style={{ fontSize: 28, fontWeight: 600, letterSpacing: '-0.03em', margin: 0 }}>Connections</h1>
          <p style={{ color: 'var(--muted)', fontSize: 14, margin: '4px 0 0' }}>
            Optional integrations for Google Maps client discovery, public Netlify publishing, and media tools.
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
                  <Plug size={16} color={ok ? '#1F9D55' : 'var(--muted)'} />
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

              {c.id === 'google-flow' && (
                <div style={{ marginTop: 'auto', paddingTop: 6, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {isEditing ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <input
                        type="text"
                        value={inputVal}
                        onChange={(e) => setInputVal(e.target.value)}
                        placeholder="gflow (or /path/to/gflow)"
                        style={{
                          width: '100%',
                          padding: '8px 11px',
                          borderRadius: 10,
                          border: '1px solid var(--line)',
                          background: 'var(--raised)',
                          color: 'var(--text)',
                          fontSize: 12.5,
                          fontFamily: 'Geist Mono, monospace',
                        }}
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

              {c.canConfigure && c.id !== 'mobbin' && c.id !== 'google-flow' && (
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
