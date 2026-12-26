import React, { useState } from 'react';
import {
  ExternalLink,
  Copy,
  Bookmark,
  MoreHorizontal,
  Square,
  Mail,
  Columns2,
  Hammer,
  Sparkles,
  Download,
  BookOpen,
  Trash2,
  Unlink,
  Globe,
  Check,
  Image as ImageIcon,
  RotateCw,
} from 'lucide-react';
import { api, relTime } from '../lib/api';
import { LiveSiteFrame } from './LiveSiteFrame';
import type { WebsiteBuild } from '../types';

interface SiteCardProps {
  build: WebsiteBuild;
  versions?: WebsiteBuild[];
  onSwitchVersion?: (b: WebsiteBuild) => void;
  selected?: boolean;
  selectMode?: boolean;
  onToggleSelect?: (id: string) => void;
  onWatch: (b: WebsiteBuild) => void;
  onStop: (b: WebsiteBuild) => void;
  onResume?: (b: WebsiteBuild) => void;
  onRebuild: (b: WebsiteBuild) => void;
  onPublish: (b: WebsiteBuild) => void;
  onUnlink: (b: WebsiteBuild) => void;
  onEmail: (b: WebsiteBuild) => void;
  onSuggestions: (b: WebsiteBuild) => void;
  onStory: (b: WebsiteBuild) => void;
  onOwnPhotos: (b: WebsiteBuild) => void;
  onToggleSave: (b: WebsiteBuild) => void;
  onDelete: (b: WebsiteBuild) => void;
  onNotify: (msg: string, error?: boolean) => void;
}

export const SiteCard: React.FC<SiteCardProps> = ({
  build,
  versions,
  onSwitchVersion,
  selected,
  selectMode,
  onToggleSelect,
  onWatch,
  onStop,
  onResume,
  onRebuild,
  onPublish,
  onUnlink,
  onEmail,
  onSuggestions,
  onStory,
  onOwnPhotos,
  onToggleSave,
  onDelete,
  onNotify,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [domainOpen, setDomainOpen] = useState(false);
  const [domainInput, setDomainInput] = useState(build.cloudflareDomain || '');
  const [domainSaving, setDomainSaving] = useState(false);
  const [domainResult, setDomainResult] = useState<{ domain: string; status: string; cnameTarget: string } | null>(null);
  const [attachedDomain, setAttachedDomain] = useState(build.cloudflareDomain || '');

  const liveLink = build.cloudflareUrl || build.netlifyUrl || build.previewUrl;
  const fullShareUrl = liveLink.startsWith('http') ? liveLink : `${window.location.origin}${liveLink}`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(fullShareUrl);
      onNotify('Preview link copied');
    } catch {
      onNotify('Could not copy link', true);
    }
  };

  const statusColor =
    build.status === 'ready'
      ? '#1F9D55'
      : build.status === 'building'
        ? 'var(--accent)'
        : build.status === 'failed'
          ? '#DC2626'
          : 'var(--muted)';

  return (
    <article
      style={{
        borderRadius: 16,
        border: selected ? '1.5px solid var(--accent)' : '1px solid var(--line)',
        background: 'var(--raised)',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
      }}
    >
      {/* Thumbnail / Live preview header */}
      <div
        style={{
          position: 'relative',
          aspectRatio: '16 / 10',
          background: '#101216',
          cursor: selectMode ? 'pointer' : 'pointer',
          overflow: 'hidden',
        }}
        onClick={() => (selectMode && onToggleSelect ? onToggleSelect(build.id) : onWatch(build))}
      >
        {build.status === 'ready' ? (
          <LiveSiteFrame src={build.previewUrl} title={`Live preview of ${build.name}`} />
        ) : build.status === 'building' ? (
          <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, padding: 18, textAlign: 'center' }}>
            <span className="lv-spin-inline" style={{ width: 22, height: 22, color: 'var(--accent)' }} />
            <span style={{ fontSize: 12.5, color: 'var(--text)', fontWeight: 500 }}>{build.step || 'Building website...'}</span>
          </div>
        ) : (
          <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--muted)', fontSize: 13, padding: 18, textAlign: 'center', lineHeight: 1.45 }}>
            {build.error || `Build ${build.status}`}
          </div>
        )}

        {/* Status badge */}
        <span
          style={{
            position: 'absolute',
            top: 10,
            left: 10,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            fontSize: 11,
            fontWeight: 600,
            padding: '4px 9px',
            borderRadius: 999,
            background: 'rgba(10,12,16,0.78)',
            color: statusColor,
            fontFamily: 'Geist Mono, monospace',
          }}
        >
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: statusColor }} />
          {build.status}
        </span>

        {/* Select checkbox */}
        {selectMode && (
          <span
            style={{
              position: 'absolute',
              top: 10,
              right: 10,
              width: 24,
              height: 24,
              borderRadius: 7,
              background: selected ? 'var(--accent)' : 'rgba(0,0,0,0.65)',
              border: '1.5px solid #fff',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#fff',
            }}
          >
            {selected && <Check size={14} />}
          </span>
        )}
      </div>

      {/* Body */}
      <div style={{ padding: 15, display: 'flex', flexDirection: 'column', gap: 10, flex: 1 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
          <div style={{ minWidth: 0 }}>
            <h3 style={{ fontSize: 15, fontWeight: 600, margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {build.name}
            </h3>
            <div style={{ fontSize: 11.5, color: 'var(--muted)', fontFamily: 'Geist Mono, monospace', marginTop: 2 }}>
              {build.label} · {relTime(build.startedAt)}
              {build.cloudflareUrl ? ' · Live on Cloudflare' : build.netlifyUrl ? ' · Live on Netlify' : ''}
            </div>
          </div>

          <button
            type="button"
            className="btn-ghost"
            style={{ padding: 6 }}
            title={build.saved ? 'Saved design' : 'Save design'}
            aria-label={build.saved ? 'Unsave design' : 'Save design'}
            onClick={() => onToggleSave(build)}
          >
            <Bookmark size={15} fill={build.saved ? 'var(--accent)' : 'none'} color={build.saved ? 'var(--accent)' : 'currentColor'} />
          </button>
        </div>

        {/* Version switcher pills */}
        {versions && versions.length > 1 && onSwitchVersion && (
          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
            {versions.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => onSwitchVersion(v)}
                style={{
                  fontSize: 11,
                  padding: '3px 9px',
                  borderRadius: 999,
                  border: v.id === build.id ? '1px solid var(--accent)' : '1px solid var(--line)',
                  background: v.id === build.id ? 'color-mix(in srgb, var(--accent) 14%, var(--surface))' : 'var(--surface)',
                  color: 'var(--text)',
                  cursor: 'pointer',
                  fontFamily: 'Geist Mono, monospace',
                }}
              >
                {v.label}
              </button>
            ))}
          </div>
        )}

        {/* Live activity strip while building */}
        {build.status === 'building' && build.activity.length > 0 && (
          <div style={{ padding: '8px 10px', borderRadius: 10, background: 'var(--surface)', border: '1px solid var(--line)', fontSize: 11.5, color: 'var(--muted)', fontFamily: 'Geist Mono, monospace' }}>
            {build.activity.slice(-2).map((a, i) => (
              <div key={i} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {a.time} · {a.text}
              </div>
            ))}
          </div>
        )}

        {/* Checks summary */}
        {build.status === 'ready' && build.checks && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--muted)' }}>
            <span>{build.checks.passed ? 'Copy check passed' : `${build.checks.emDashes + build.checks.stockWords.length} copy note(s)`}</span>
            <button
              type="button"
              onClick={() => onSuggestions(build)}
              style={{ background: 'none', border: 'none', color: 'var(--accent)', fontSize: 11.5, fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4, padding: 0 }}
            >
              <Sparkles size={12} /> {build.suggestions?.length ? `${build.suggestions.length} suggestions` : 'Design review'}
            </button>
          </div>
        )}

        {/* Actions row */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 'auto', paddingTop: 8, borderTop: '1px solid var(--line)' }}>
          {build.status === 'building' ? (
            <button type="button" className="btn-secondary" style={{ fontSize: 12, padding: '6px 11px' }} onClick={() => onStop(build)}>
              <Square size={13} /> Stop build
            </button>
          ) : build.status === 'ready' ? (
            <>
              <button type="button" className="btn-primary" style={{ fontSize: 12, padding: '6px 11px' }} onClick={() => onWatch(build)}>
                <Columns2 size={13} /> Compare
              </button>
              <a
                href={build.previewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary"
                style={{ fontSize: 12, padding: '6px 10px', textDecoration: 'none' }}
              >
                <ExternalLink size={13} /> Open
              </a>
              <button type="button" className="btn-secondary" style={{ fontSize: 12, padding: '6px 10px' }} onClick={() => onRebuild(build)}>
                <Hammer size={13} /> Revise
              </button>
            </>
          ) : (
            <>
              {onResume && (
                <button type="button" className="btn-primary" style={{ fontSize: 12, padding: '6px 11px' }} onClick={() => onResume(build)}>
                  <RotateCw size={13} /> Resume
                </button>
              )}
              <button type="button" className="btn-secondary" style={{ fontSize: 12, padding: '6px 11px' }} onClick={() => onRebuild(build)}>
                <Hammer size={13} /> Rebuild
              </button>
            </>
          )}

          {/* More dropdown */}
          <div style={{ position: 'relative', marginLeft: 'auto' }}>
            <button
              type="button"
              className="btn-ghost"
              style={{ padding: '6px 8px' }}
              aria-label="More actions"
              onClick={() => setMenuOpen((v) => !v)}
            >
              <MoreHorizontal size={16} />
            </button>
            {menuOpen && (
              <>
                <div style={{ position: 'fixed', inset: 0, zIndex: 40 }} onClick={() => setMenuOpen(false)} />
                <div
                  style={{
                    position: 'absolute',
                    right: 0,
                    bottom: 'calc(100% + 6px)',
                    zIndex: 50,
                    width: 210,
                    padding: 6,
                    borderRadius: 12,
                    border: '1px solid var(--line)',
                    background: 'var(--surface)',
                    boxShadow: '0 14px 34px rgba(0,0,0,0.32)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 2,
                  }}
                >
                  {[
                    { icon: <Copy size={13} />, label: 'Copy preview link', action: copyLink },
                    { icon: <Globe size={13} />, label: build.cloudflareUrl || build.netlifyUrl ? 'Republish' : 'Publish link', action: () => onPublish(build) },
                    ...(build.cloudflareProject
                      ? [{
                          icon: <ExternalLink size={13} />,
                          label: attachedDomain ? `Domain: ${attachedDomain}` : 'Custom domain',
                          action: () => {
                            setDomainInput(attachedDomain || build.cloudflareDomain || '');
                            setDomainResult(null);
                            setDomainOpen(true);
                          },
                        }]
                      : []),
                    { icon: <Mail size={13} />, label: 'Send to client', action: () => onEmail(build) },
                    { icon: <BookOpen size={13} />, label: 'How it was made', action: () => onStory(build) },
                    { icon: <ImageIcon size={13} />, label: 'Add my photos', action: () => onOwnPhotos(build) },
                    ...(build.cloudflareUrl || build.netlifyUrl
                      ? [{ icon: <Unlink size={13} />, label: 'Unlink preview', action: () => onUnlink(build) }]
                      : []),
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        item.action();
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        width: '100%',
                        padding: '7px 10px',
                        borderRadius: 8,
                        border: 'none',
                        background: 'transparent',
                        color: 'var(--text)',
                        fontSize: 12.5,
                        textAlign: 'left',
                        cursor: 'pointer',
                      }}
                    >
                      {item.icon} {item.label}
                    </button>
                  ))}
                  {build.status === 'ready' && (
                    <a
                      href={`/api/websites/download?build=${encodeURIComponent(build.id)}`}
                      onClick={() => setMenuOpen(false)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: '7px 10px',
                        borderRadius: 8,
                        color: 'var(--text)',
                        fontSize: 12.5,
                        textDecoration: 'none',
                      }}
                    >
                      <Download size={13} /> Download all files (.zip)
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onDelete(build);
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      width: '100%',
                      padding: '7px 10px',
                      borderRadius: 8,
                      border: 'none',
                      background: 'transparent',
                      color: '#DC2626',
                      fontSize: 12.5,
                      textAlign: 'left',
                      cursor: 'pointer',
                    }}
                  >
                    <Trash2 size={13} /> Delete
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {domainOpen && (
        <div
          style={{ position: 'fixed', inset: 0, zIndex: 140, background: 'rgba(0,0,0,0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
          onClick={() => setDomainOpen(false)}
        >
          <div
            style={{ width: '100%', maxWidth: 420, borderRadius: 16, border: '1px solid var(--line)', background: 'var(--surface)', padding: 20 }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ fontSize: 16.5, fontWeight: 600, margin: '0 0 6px' }}>Attach custom domain</h3>
            <p style={{ fontSize: 12.5, color: 'var(--muted)', margin: '0 0 14px', lineHeight: 1.45 }}>
              Link a domain to Cloudflare Pages project <code style={{ fontFamily: 'Geist Mono, monospace', fontSize: 11.5 }}>{build.cloudflareProject}</code>.
            </p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setDomainSaving(true);
                try {
                  const res = await api.attachCloudflareDomain(build.id, domainInput);
                  setAttachedDomain(res.domain);
                  setDomainResult({ domain: res.domain, status: res.status, cnameTarget: res.cnameTarget });
                  onNotify(`Attached ${res.domain} to Cloudflare Pages`);
                } catch (err) {
                  onNotify(err instanceof Error ? err.message : 'Could not attach domain', true);
                } finally {
                  setDomainSaving(false);
                }
              }}
              style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
            >
              <input
                type="text"
                value={domainInput}
                onChange={(e) => setDomainInput(e.target.value)}
                placeholder="www.clientdomain.com"
                style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid var(--line)', background: 'var(--raised)', color: 'var(--text)', fontSize: 13, fontFamily: 'Geist Mono, monospace' }}
              />
              {domainResult && (
                <div style={{ padding: 11, borderRadius: 10, border: '1px solid var(--line)', background: 'var(--raised)', fontSize: 12, lineHeight: 1.5 }}>
                  <div><strong>Status:</strong> {domainResult.status}</div>
                  <div>
                    <strong>DNS record:</strong> Add a <code>CNAME</code> pointing <code>{domainResult.domain}</code> to <code>{domainResult.cnameTarget}</code>.
                  </div>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn-ghost" onClick={() => setDomainOpen(false)}>Close</button>
                <button type="submit" className="btn-primary" disabled={domainSaving || !domainInput.trim()}>
                  {domainSaving ? 'Attaching...' : 'Attach domain'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </article>
  );
};
