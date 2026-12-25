import React, { useEffect, useMemo, useState } from 'react';
import { Search, Plug, ExternalLink, Sparkles, Star, ArrowUpDown, X, Mail, Copy, Download } from 'lucide-react';
import businessTypes from '../data/businessTypes.json';
import { api, relTime, safeExternalUrl } from '../lib/api';
import type { ClientMissionState, ClientPipelineStage, ClientRecord, ConnectionItem, WebsiteBuild } from '../types';

interface ClientsTabProps {
  clients: ClientRecord[];
  mission: ClientMissionState;
  connections: ConnectionItem[];
  websites: WebsiteBuild[];
  onStartMission: (payload: { businessType: string; country: string; city: string; pages: number }) => Promise<void>;
  onGoConnections: () => void;
  onDesignNew: (client: ClientRecord) => Promise<void>;
  onReuseDesign: (client: ClientRecord, buildId: string) => Promise<void>;
  onUpdateClient: (id: string, patch: { pipelineStage?: ClientPipelineStage; emailStatus?: ClientRecord['emailStatus'] }) => Promise<void>;
  onOpenRun: (runId: string) => void;
  onNotify: (msg: string, error?: boolean) => void;
}

export const ClientsTab: React.FC<ClientsTabProps> = ({
  clients,
  mission,
  connections,
  websites,
  onStartMission,
  onGoConnections,
  onDesignNew,
  onReuseDesign,
  onUpdateClient,
  onOpenRun,
  onNotify,
}) => {
  const [businessType, setBusinessType] = useState(mission.businessType || 'Bakery');
  const [country, setCountry] = useState(mission.country || 'United Kingdom');
  const [city, setCity] = useState(mission.city || 'London');
  const [pages, setPages] = useState<number>(mission.pages || 1);
  const [countries, setCountries] = useState<{ code: string; name: string }[]>([]);
  const [towns, setTowns] = useState<{ name: string; region: string; pop: number }[]>([]);
  const [btOpen, setBtOpen] = useState(false);
  const [townOpen, setTownOpen] = useState(false);
  const [sortBy, setSortBy] = useState<'opportunity' | 'rating' | 'name'>('opportunity');
  const [stageFilter, setStageFilter] = useState<'all' | ClientPipelineStage>('all');
  const [detail, setDetail] = useState<ClientRecord | null>(null);
  const [reuseModalClient, setReuseModalClient] = useState<ClientRecord | null>(null);

  const serpConnected = connections.some((c) => c.id === 'serpapi' && c.status === 'connected');

  useEffect(() => {
    api.countries().then((r) => setCountries(r.countries)).catch(() => {});
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      api.towns(country, city, 10).then((r) => setTowns(r.towns)).catch(() => {});
    }, 120);
    return () => clearTimeout(t);
  }, [country, city]);

  const filteredBt = useMemo(() => {
    const q = businessType.trim().toLowerCase();
    return (businessTypes as string[])
      .filter((b) => !q || b.toLowerCase().includes(q))
      .slice(0, 12);
  }, [businessType]);

  const stageCounts = useMemo(() => {
    const c = { all: clients.length, new: 0, designed: 0, sent: 0, won: 0 };
    for (const item of clients) {
      const s: ClientPipelineStage = item.pipelineStage || (item.runId ? 'designed' : 'new');
      c[s]++;
    }
    return c;
  }, [clients]);

  const sortedClients = useMemo(() => {
    const list = clients.filter((item) => {
      if (stageFilter === 'all') return true;
      const s: ClientPipelineStage = item.pipelineStage || (item.runId ? 'designed' : 'new');
      return s === stageFilter;
    });
    if (sortBy === 'opportunity') list.sort((a, b) => b.opportunity - a.opportunity);
    else if (sortBy === 'rating') list.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    else list.sort((a, b) => a.name.localeCompare(b.name));
    return list;
  }, [clients, sortBy, stageFilter]);

  const exportClientsCsv = () => {
    if (sortedClients.length === 0) return;
    const csvCell = (val: unknown): string => {
      let s = String(val ?? '');
      // Neutralize spreadsheet formula injection
      if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
      if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
      return s;
    };
    const headers = [
      'Business',
      'Type',
      'City',
      'Country',
      'Rating',
      'Reviews',
      'Opportunity',
      'Stage',
      'Phone',
      'Email',
      'Website',
      'Saved Emails',
      'Preview Link',
    ];
    const rows = sortedClients.map((c) => {
      const stage: ClientPipelineStage = c.pipelineStage || (c.runId ? 'designed' : 'new');
      const matchedBuild = c.buildId
        ? websites.find((w) => w.id === c.buildId)
        : c.runId
          ? websites.find((w) => w.runId === c.runId && w.status === 'ready')
          : undefined;
      const previewLink = matchedBuild?.previewUrl
        ? new URL(matchedBuild.previewUrl, window.location.origin).href
        : '';
      return [
        c.name,
        c.businessType,
        c.city,
        c.country,
        c.rating ?? '',
        c.reviews ?? '',
        c.opportunity,
        stage,
        c.phone || '',
        c.email || '',
        c.website || '',
        c.savedEmails?.length || 0,
        previewLink,
      ]
        .map(csvCell)
        .join(',');
    });
    const csv = [headers.join(','), ...rows].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `website-builder-os-clients-${stageFilter}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify(`Exported ${sortedClients.length} client${sortedClients.length === 1 ? '' : 's'} to CSV`);
  };

  return (
    <div style={{ maxWidth: 1180, margin: '0 auto', padding: '24px 20px 80px' }}>
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ fontSize: 28, fontWeight: 600, letterSpacing: '-0.03em', margin: 0 }}>Clients</h1>
        <p style={{ color: 'var(--muted)', fontSize: 14, margin: '4px 0 0' }}>
          Find local businesses that need a better website, score each opportunity, and launch a tailored redesign.
        </p>
      </div>

      {/* SerpAPI Honest Notice */}
      {!serpConnected && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
            flexWrap: 'wrap',
            padding: '14px 18px',
            borderRadius: 14,
            border: '1px solid var(--accent)',
            background: 'color-mix(in srgb, var(--accent) 10%, var(--surface))',
            marginBottom: 18,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Plug size={18} color="var(--accent)" />
            <span style={{ fontSize: 13.5 }}>
              Connect <strong>SerpAPI</strong> in Connections to search Google Maps for real local businesses.
            </span>
          </div>
          <button type="button" className="btn-primary" style={{ fontSize: 12.5, padding: '7px 14px' }} onClick={onGoConnections}>
            Open Connections
          </button>
        </div>
      )}

      {/* Search Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onStartMission({ businessType, country, city, pages });
        }}
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: 12,
          padding: 18,
          borderRadius: 16,
          border: '1px solid var(--line)',
          background: 'var(--surface)',
          marginBottom: 18,
          alignItems: 'end',
        }}
      >
        {/* Business kind combobox */}
        <div style={{ position: 'relative' }}>
          <label style={{ display: 'block', fontSize: 11.5, fontWeight: 600, color: 'var(--muted)', marginBottom: 6 }}>
            Business kind
          </label>
          <input
            type="text"
            value={businessType}
            onFocus={() => setBtOpen(true)}
            onBlur={() => setTimeout(() => setBtOpen(false), 160)}
            onChange={(e) => setBusinessType(e.target.value)}
            placeholder="e.g. Bakery, Dentist..."
            style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid var(--line)', background: 'var(--raised)', color: 'var(--text)', fontSize: 13.5 }}
          />
          {btOpen && filteredBt.length > 0 && (
            <div style={{ position: 'absolute', left: 0, right: 0, top: 'calc(100% + 4px)', zIndex: 30, background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 10, maxHeight: 210, overflowY: 'auto', boxShadow: '0 12px 28px rgba(0,0,0,0.3)' }}>
              {filteredBt.map((b) => (
                <button
                  key={b}
                  type="button"
                  onMouseDown={() => {
                    setBusinessType(b);
                    setBtOpen(false);
                  }}
                  style={{ width: '100%', textAlign: 'left', padding: '8px 12px', border: 'none', background: 'transparent', color: 'var(--text)', fontSize: 13, cursor: 'pointer' }}
                >
                  {b}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Country select */}
        <div>
          <label style={{ display: 'block', fontSize: 11.5, fontWeight: 600, color: 'var(--muted)', marginBottom: 6 }}>
            Country
          </label>
          <select
            value={country}
            onChange={(e) => {
              setCountry(e.target.value);
              setCity('');
            }}
            style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid var(--line)', background: 'var(--raised)', color: 'var(--text)', fontSize: 13.5 }}
          >
            {(countries.length ? countries : [{ code: 'GB', name: 'United Kingdom' }, { code: 'US', name: 'United States' }]).map((c) => (
              <option key={c.code} value={c.name}>{c.name}</option>
            ))}
          </select>
        </div>

        {/* City combobox */}
        <div style={{ position: 'relative' }}>
          <label style={{ display: 'block', fontSize: 11.5, fontWeight: 600, color: 'var(--muted)', marginBottom: 6 }}>
            City or town
          </label>
          <input
            type="text"
            value={city}
            onFocus={() => setTownOpen(true)}
            onBlur={() => setTimeout(() => setTownOpen(false), 160)}
            onChange={(e) => setCity(e.target.value)}
            placeholder="Search town..."
            style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid var(--line)', background: 'var(--raised)', color: 'var(--text)', fontSize: 13.5 }}
          />
          {townOpen && towns.length > 0 && (
            <div style={{ position: 'absolute', left: 0, right: 0, top: 'calc(100% + 4px)', zIndex: 30, background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 10, maxHeight: 200, overflowY: 'auto', boxShadow: '0 12px 28px rgba(0,0,0,0.3)' }}>
              {towns.map((t) => (
                <button
                  key={`${t.name}-${t.region}`}
                  type="button"
                  onMouseDown={() => {
                    setCity(t.name);
                    setTownOpen(false);
                  }}
                  style={{ width: '100%', textAlign: 'left', padding: '8px 12px', border: 'none', background: 'transparent', color: 'var(--text)', fontSize: 13, cursor: 'pointer', display: 'flex', justifyContent: 'space-between' }}
                >
                  <span>{t.name}</span>
                  <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>{t.region}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Depth */}
        <div>
          <label style={{ display: 'block', fontSize: 11.5, fontWeight: 600, color: 'var(--muted)', marginBottom: 6 }}>
            Results
          </label>
          <select
            value={pages}
            onChange={(e) => setPages(Number(e.target.value))}
            style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid var(--line)', background: 'var(--raised)', color: 'var(--text)', fontSize: 13.5 }}
          >
            <option value={1}>Up to 20 (1 search)</option>
            <option value={2}>Up to 40 (2 searches)</option>
            <option value={3}>Up to 60 (3 searches)</option>
          </select>
        </div>

        <button type="submit" className="btn-primary" disabled={mission.status === 'running'} style={{ height: 40, justifyContent: 'center' }}>
          {mission.status === 'running' ? <span className="lv-spin-inline" /> : <Search size={15} />}
          Find clients
        </button>
      </form>

      {/* 4-Agent Team Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10, marginBottom: 20 }}>
        {mission.agents.map((a) => {
          const color = a.status === 'done' ? '#1F9D55' : a.status === 'working' ? 'var(--accent)' : a.status === 'error' ? '#DC2626' : 'var(--muted)';
          return (
            <div key={a.id} style={{ padding: '12px 14px', borderRadius: 12, border: '1px solid var(--line)', background: 'var(--surface)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <strong style={{ fontSize: 13 }}>{a.name}</strong>
                <span style={{ fontSize: 10.5, fontFamily: 'Geist Mono, monospace', color, textTransform: 'uppercase', fontWeight: 600 }}>{a.status}</span>
              </div>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>{a.note}</div>
            </div>
          );
        })}
      </div>

      {/* Results Table */}
      <div style={{ borderRadius: 16, border: '1px solid var(--line)', background: 'var(--surface)', overflow: 'hidden' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', borderBottom: '1px solid var(--line)', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            {([
              ['all', 'All'],
              ['new', 'New'],
              ['designed', 'Designed'],
              ['sent', 'Sent'],
              ['won', 'Won'],
            ] as ['all' | ClientPipelineStage, string][]).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStageFilter(key)}
                style={{
                  padding: '5px 11px',
                  borderRadius: 999,
                  fontSize: 12,
                  fontWeight: stageFilter === key ? 600 : 450,
                  border: stageFilter === key ? '1px solid var(--accent)' : '1px solid var(--line)',
                  background: stageFilter === key ? 'color-mix(in srgb, var(--accent) 14%, var(--surface))' : 'var(--raised)',
                  color: 'var(--text)',
                  cursor: 'pointer',
                }}
              >
                {label} <span style={{ color: 'var(--muted)', fontFamily: 'Geist Mono, monospace', marginLeft: 3 }}>{stageCounts[key]}</span>
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              type="button"
              className="btn-ghost"
              style={{ fontSize: 12, padding: '5px 10px' }}
              disabled={sortedClients.length === 0}
              onClick={exportClientsCsv}
              title="Export filtered clients as CSV"
            >
              <Download size={13} /> Export CSV
            </button>
            <button
              type="button"
              className="btn-ghost"
              style={{ fontSize: 12, padding: '5px 10px' }}
              onClick={() => setSortBy((s) => (s === 'opportunity' ? 'rating' : s === 'rating' ? 'name' : 'opportunity'))}
            >
              <ArrowUpDown size={13} /> Sort: {sortBy}
            </button>
          </div>
        </div>

        {sortedClients.length === 0 ? (
          <div style={{ padding: '44px 20px', textAlign: 'center', color: 'var(--muted)', fontSize: 13.5 }}>
            {serpConnected
              ? 'No clients in this stage yet.'
              : 'No clients saved yet. Connect SerpAPI in Connections to pull real local businesses from Google Maps.'}
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ textAlign: 'left', color: 'var(--muted)', fontSize: 11.5, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '1px solid var(--line)' }}>
                  <th style={{ padding: '10px 16px' }}>Business</th>
                  <th style={{ padding: '10px 12px' }}>Stage</th>
                  <th style={{ padding: '10px 12px' }}>Rating</th>
                  <th style={{ padding: '10px 12px' }}>Opportunity</th>
                  <th style={{ padding: '10px 16px', textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {sortedClients.map((c) => {
                  const stage: ClientPipelineStage = c.pipelineStage || (c.runId ? 'designed' : 'new');
                  return (
                    <tr
                      key={c.id}
                      style={{ borderBottom: '1px solid var(--line)', cursor: 'pointer' }}
                      onClick={() => setDetail(c)}
                    >
                      <td style={{ padding: '12px 16px' }}>
                        <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span>{c.name}</span>
                          {Boolean(c.savedEmails && c.savedEmails.length > 0) && (
                            <Mail size={12} color="var(--accent)" aria-label="Has saved email draft" />
                          )}
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{c.city}, {c.country}</div>
                      </td>
                      <td style={{ padding: '12px 12px' }} onClick={(e) => e.stopPropagation()}>
                        <select
                          value={stage}
                          onChange={(e) => onUpdateClient(c.id, { pipelineStage: e.target.value as ClientPipelineStage })}
                          style={{
                            fontSize: 11.5,
                            fontWeight: 600,
                            fontFamily: 'Geist Mono, monospace',
                            padding: '4px 8px',
                            borderRadius: 999,
                            border: '1px solid var(--line)',
                            background: stage === 'won' ? 'color-mix(in srgb, #1F9D55 16%, var(--surface))' : stage === 'sent' ? 'color-mix(in srgb, var(--accent) 16%, var(--surface))' : 'var(--raised)',
                            color: stage === 'won' ? '#1F9D55' : stage === 'sent' ? 'var(--accent)' : 'var(--text)',
                            cursor: 'pointer',
                          }}
                        >
                          <option value="new">New</option>
                          <option value="designed">Designed</option>
                          <option value="sent">Sent</option>
                          <option value="won">Won</option>
                        </select>
                      </td>
                      <td style={{ padding: '12px 12px', fontFamily: 'Geist Mono, monospace' }}>
                        {c.rating ? (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <Star size={12} fill="#D97706" color="#D97706" /> {c.rating.toFixed(1)}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td style={{ padding: '12px 12px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <div style={{ width: 70, height: 6, borderRadius: 99, background: 'var(--line)', overflow: 'hidden' }}>
                            <div style={{ width: `${c.opportunity}%`, height: '100%', background: c.opportunity >= 80 ? 'var(--accent)' : '#1F9D55' }} />
                          </div>
                          <span style={{ fontFamily: 'Geist Mono, monospace', fontWeight: 600 }}>{c.opportunity}</span>
                        </div>
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                        {c.runId ? (
                          <button type="button" className="btn-secondary" style={{ fontSize: 12, padding: '6px 11px' }} onClick={() => onOpenRun(c.runId!)}>
                            Open design
                          </button>
                        ) : (
                          <button type="button" className="btn-primary" style={{ fontSize: 12, padding: '6px 11px' }} onClick={() => setReuseModalClient(c)}>
                            <Sparkles size={13} /> Design website
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Client Detail Modal */}
      {detail && (
        <div className="modal-backdrop" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)', zIndex: 120, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }} onClick={() => setDetail(null)}>
          <div style={{ width: '100%', maxWidth: 540, maxHeight: '88vh', overflowY: 'auto', borderRadius: 18, background: 'var(--surface)', border: '1px solid var(--line)', padding: 22 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
              <div>
                <h2 style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>{detail.name}</h2>
                <p style={{ fontSize: 13, color: 'var(--muted)', margin: '2px 0 0' }}>{detail.businessType} · {detail.city}, {detail.country}</p>
              </div>
              <button type="button" className="btn-ghost" style={{ padding: 6 }} onClick={() => setDetail(null)}><X size={16} /></button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
              {(['new', 'designed', 'sent', 'won'] as ClientPipelineStage[]).map((st) => {
                const active = (detail.pipelineStage || (detail.runId ? 'designed' : 'new')) === st;
                return (
                  <button
                    key={st}
                    type="button"
                    className={active ? 'btn-primary' : 'btn-secondary'}
                    style={{ fontSize: 12, padding: '5px 11px', textTransform: 'capitalize' }}
                    onClick={async () => {
                      await onUpdateClient(detail.id, { pipelineStage: st });
                      setDetail({ ...detail, pipelineStage: st });
                    }}
                  >
                    {st}
                  </button>
                );
              })}
            </div>

            <p style={{ fontSize: 13.5, lineHeight: 1.5, color: 'var(--text)', marginBottom: 12 }}>
              {detail.opportunityReason}
            </p>
            {detail.address && <div style={{ fontSize: 12.5, color: 'var(--muted)', marginBottom: 4 }}>Address: {detail.address}</div>}
            {detail.phone && <div style={{ fontSize: 12.5, color: 'var(--muted)', marginBottom: 4 }}>Phone: {detail.phone}</div>}
            {safeExternalUrl(detail.website) && (
              <a href={safeExternalUrl(detail.website)} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12.5, color: 'var(--accent)', marginTop: 6 }}>
                Visit current website <ExternalLink size={12} />
              </a>
            )}

            {/* Saved outreach emails */}
            <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid var(--line)' }}>
              <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>
                Saved outreach emails ({detail.savedEmails?.length || 0})
              </div>
              {(!detail.savedEmails || detail.savedEmails.length === 0) ? (
                <p style={{ fontSize: 12.5, color: 'var(--muted)', margin: 0 }}>
                  Drafts written from the website&apos;s Send to client dialog will appear here automatically.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {detail.savedEmails.map((em) => (
                    <div key={em.id} style={{ padding: 12, borderRadius: 12, border: '1px solid var(--line)', background: 'var(--raised)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                        <strong style={{ fontSize: 13 }}>{em.subject}</strong>
                        <span style={{ fontSize: 11, color: 'var(--muted)', fontFamily: 'Geist Mono, monospace' }}>{relTime(em.createdAt)}</span>
                      </div>
                      <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: 12.5, lineHeight: 1.45, color: 'var(--muted)', margin: '0 0 8px' }}>{em.body}</pre>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ fontSize: 11.5, padding: '4px 9px' }}
                          onClick={async () => {
                            await navigator.clipboard.writeText(`Subject: ${em.subject}\n\n${em.body}`);
                            onNotify('Email copied');
                          }}
                        >
                          <Copy size={11} /> Copy
                        </button>
                        <a
                          href={`mailto:${detail.email || ''}?subject=${encodeURIComponent(em.subject)}&body=${encodeURIComponent(em.body)}`}
                          className="btn-secondary"
                          style={{ fontSize: 11.5, padding: '4px 9px', textDecoration: 'none' }}
                          onClick={() => onUpdateClient(detail.id, { pipelineStage: 'sent', emailStatus: 'sent' })}
                        >
                          <Mail size={11} /> Open mail
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 20 }}>
              <button type="button" className="btn-secondary" onClick={() => setDetail(null)}>Close</button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  const target = detail;
                  setDetail(null);
                  setReuseModalClient(target);
                }}
              >
                Design a website
              </button>
            </div>
          </div>
        </div>
      )}

      {/* New vs Reuse Design Chooser */}
      {reuseModalClient && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)', zIndex: 130, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }} onClick={() => setReuseModalClient(null)}>
          <div style={{ width: '100%', maxWidth: 460, borderRadius: 18, background: 'var(--surface)', border: '1px solid var(--line)', padding: 22 }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ fontSize: 18, fontWeight: 600, margin: '0 0 6px' }}>Design for {reuseModalClient.name}</h2>
            <p style={{ fontSize: 13, color: 'var(--muted)', margin: '0 0 16px' }}>
              Start a fresh design search tailored to this client, or repurpose one of your built websites.
            </p>
            <button
              type="button"
              className="btn-primary"
              style={{ width: '100%', justifyContent: 'center', marginBottom: 14 }}
              onClick={async () => {
                const c = reuseModalClient;
                setReuseModalClient(null);
                await onDesignNew(c);
              }}
            >
              Start a fresh design search
            </button>
            {websites.filter((w) => w.status === 'ready').length > 0 && (
              <div>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)', marginBottom: 8 }}>Or reuse a built design:</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 200, overflowY: 'auto' }}>
                  {websites.filter((w) => w.status === 'ready').map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={async () => {
                        const c = reuseModalClient;
                        setReuseModalClient(null);
                        await onReuseDesign(c, w.id);
                      }}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '9px 12px',
                        borderRadius: 10,
                        border: '1px solid var(--line)',
                        background: 'var(--raised)',
                        color: 'var(--text)',
                        fontSize: 13,
                        cursor: 'pointer',
                      }}
                    >
                      <span>{w.name} ({w.label})</span>
                      <span style={{ fontSize: 11.5, color: 'var(--accent)' }}>Reuse</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
