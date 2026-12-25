import React, { useMemo, useRef, useState } from 'react';
import {
  Heart,
  ExternalLink,
  Upload,
  LayoutGrid,
  List,
  Maximize2,
  Plus,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { readFileAsDataUrl, safeExternalUrl } from '../lib/api';
import type { Find, Run } from '../types';

interface StepPicksProps {
  run: Run;
  onToggleLove: (findId: string) => void;
  onViewFind: (find: Find) => void;
  onUploadOwn: (dataUrl: string, name: string) => Promise<void>;
  onOpenFindMore: () => void;
  onContinue: () => void;
  onNotify: (msg: string, error?: boolean) => void;
}

export const StepPicks: React.FC<StepPicksProps> = ({
  run,
  onToggleLove,
  onViewFind,
  onUploadOwn,
  onOpenFindMore,
  onContinue,
  onNotify,
}) => {
  const [filter, setFilter] = useState<'judge' | 'all'>('judge');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const fileRef = useRef<HTMLInputElement>(null);

  const visibleFinds = useMemo(() => {
    if (filter === 'all' || !run.judgePicks.length) return run.finds;
    const judgeList = run.judgePicks.map((id) => run.finds.find((f) => f.id === id)).filter(Boolean) as Find[];
    return judgeList.length ? judgeList : run.finds;
  }, [filter, run.finds, run.judgePicks]);

  const handleUpload = async (files: FileList | null) => {
    if (!files || !files.length) return;
    for (const file of Array.from(files).slice(0, 4)) {
      try {
        const dataUrl = await readFileAsDataUrl(file);
        await onUploadOwn(dataUrl, file.name);
        onNotify(`Added ${file.name} to your references`);
      } catch (err) {
        onNotify(err instanceof Error ? err.message : 'Upload failed', true);
      }
    }
  };

  if (run.freeRun && run.finds.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '44px 20px' }}>
        <Sparkles size={32} color="var(--accent)" style={{ margin: '0 auto 14px' }} />
        <h2 style={{ fontSize: 22, fontWeight: 600, margin: '0 0 8px' }}>Direct build mode</h2>
        <p style={{ color: 'var(--muted)', fontSize: 14, maxWidth: 420, margin: '0 auto 22px' }}>
          You asked the builder to invent the direction directly without reference hunting. You can head straight to Build or add your own inspiration.
        </p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn-secondary" onClick={onOpenFindMore}>
            Search references anyway
          </button>
          <button type="button" className="btn-primary" onClick={onContinue}>
            Go to Build <ArrowRight size={15} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Header toolbar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
        <div>
          <h2 style={{ fontSize: 22, fontWeight: 600, margin: 0, letterSpacing: '-0.02em' }}>Pick your designs</h2>
          <p style={{ fontSize: 13.5, color: 'var(--muted)', margin: '3px 0 0' }}>
            Love 1 to 5 references that feel right. The builder borrows their structure and rhythm.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => handleUpload(e.target.files)} />
          <button type="button" className="btn-secondary" style={{ fontSize: 12.5, padding: '7px 12px' }} onClick={() => fileRef.current?.click()}>
            <Upload size={14} /> Add picture
          </button>
          <button type="button" className="btn-secondary" style={{ fontSize: 12.5, padding: '7px 12px' }} onClick={onOpenFindMore}>
            <Plus size={14} /> Find more
          </button>
          {run.loved.length > 0 && (
            <button type="button" className="btn-primary" style={{ fontSize: 12.5, padding: '7px 14px' }} onClick={onContinue}>
              {run.picker === 'proceed' ? 'Continue to Build' : 'Continue'} <ArrowRight size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Filter & View toggle */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, gap: 10, flexWrap: 'wrap' }}>
        <div style={{ display: 'inline-flex', padding: 3, borderRadius: 999, background: 'var(--raised)', border: '1px solid var(--line)' }}>
          <button
            type="button"
            onClick={() => setFilter('judge')}
            style={{
              padding: '6px 13px',
              borderRadius: 999,
              border: 'none',
              fontSize: 12.5,
              fontWeight: 550,
              cursor: 'pointer',
              background: filter === 'judge' ? 'var(--surface)' : 'transparent',
              color: filter === 'judge' ? 'var(--text)' : 'var(--muted)',
            }}
          >
            Judge&apos;s picks ({run.judgePicks.length || Math.min(5, run.finds.length)})
          </button>
          <button
            type="button"
            onClick={() => setFilter('all')}
            style={{
              padding: '6px 13px',
              borderRadius: 999,
              border: 'none',
              fontSize: 12.5,
              fontWeight: 550,
              cursor: 'pointer',
              background: filter === 'all' ? 'var(--surface)' : 'transparent',
              color: filter === 'all' ? 'var(--text)' : 'var(--muted)',
            }}
          >
            Everything found ({run.finds.length})
          </button>
        </div>

        <div style={{ display: 'inline-flex', gap: 4 }}>
          <button
            type="button"
            className={viewMode === 'grid' ? 'btn-secondary' : 'btn-ghost'}
            style={{ padding: 7 }}
            aria-label="Grid view"
            onClick={() => setViewMode('grid')}
          >
            <LayoutGrid size={15} />
          </button>
          <button
            type="button"
            className={viewMode === 'list' ? 'btn-secondary' : 'btn-ghost'}
            style={{ padding: 7 }}
            aria-label="List view"
            onClick={() => setViewMode('list')}
          >
            <List size={15} />
          </button>
        </div>
      </div>

      {/* Cards Grid / List */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: viewMode === 'grid' ? 'repeat(auto-fill, minmax(250px, 1fr))' : '1fr',
          gap: 14,
        }}
      >
        {visibleFinds.map((f, idx) => {
          const loved = run.loved.includes(f.id);
          const ext = safeExternalUrl(f.url);
          return (
            <article
              key={f.id}
              style={{
                borderRadius: 15,
                border: loved ? '1.5px solid var(--accent)' : '1px solid var(--line)',
                background: 'var(--raised)',
                overflow: 'hidden',
                display: viewMode === 'list' ? 'flex' : 'flex',
                flexDirection: viewMode === 'list' ? 'row' : 'column',
                transition: 'border-color 0.16s ease, transform 0.16s ease',
              }}
            >
              <div
                style={{
                  position: 'relative',
                  width: viewMode === 'list' ? 210 : '100%',
                  flexShrink: 0,
                  aspectRatio: '4 / 3',
                  background: '#111',
                  cursor: 'pointer',
                  overflow: 'hidden',
                }}
                onClick={() => onViewFind(f)}
              >
                <img src={f.img} alt={f.title} referrerPolicy="no-referrer" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                <span
                  style={{
                    position: 'absolute',
                    top: 10,
                    left: 10,
                    fontFamily: 'Geist Mono, monospace',
                    fontSize: 10.5,
                    fontWeight: 600,
                    padding: '3px 8px',
                    borderRadius: 999,
                    background: 'rgba(0,0,0,0.68)',
                    color: '#fff',
                  }}
                >
                  {String(idx + 1).padStart(2, '0')} · {(f.section || f.source).toUpperCase()}
                </span>
                {f.match && (
                  <span
                    style={{
                      position: 'absolute',
                      top: 10,
                      right: 10,
                      fontSize: 10,
                      fontWeight: 700,
                      letterSpacing: '0.06em',
                      padding: '3px 8px',
                      borderRadius: 999,
                      background: 'var(--accent)',
                      color: '#fff',
                    }}
                  >
                    THE MATCH
                  </span>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onViewFind(f);
                  }}
                  aria-label={`Zoom ${f.title}`}
                  style={{
                    position: 'absolute',
                    bottom: 8,
                    right: 8,
                    width: 30,
                    height: 30,
                    borderRadius: 8,
                    background: 'rgba(0,0,0,0.68)',
                    color: '#fff',
                    border: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <Maximize2 size={14} />
                </button>
              </div>

              <div style={{ padding: 14, display: 'flex', flexDirection: 'column', flex: 1, gap: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <h3 style={{ fontSize: 14.5, fontWeight: 600, margin: 0, lineHeight: 1.3 }}>{f.title}</h3>
                  {ext && (
                    <a
                      href={ext}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Open ${f.title} source`}
                      style={{ color: 'var(--muted)', flexShrink: 0 }}
                    >
                      <ExternalLink size={14} />
                    </a>
                  )}
                </div>
                {(f.take || f.special) && (
                  <p style={{ fontSize: 12.5, color: 'var(--muted)', margin: 0, lineHeight: 1.45, flex: 1 }}>
                    {f.take || f.special}
                  </p>
                )}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--line)' }}>
                  <span style={{ fontSize: 11, fontFamily: 'Geist Mono, monospace', color: 'var(--muted)' }}>
                    {f.domain || f.source}
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggleLove(f.id)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '6px 12px',
                      borderRadius: 999,
                      border: loved ? '1px solid var(--heart)' : '1px solid var(--line)',
                      background: loved ? 'color-mix(in srgb, var(--heart) 14%, transparent)' : 'var(--surface)',
                      color: loved ? 'var(--heart)' : 'var(--text)',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    <Heart size={13} fill={loved ? 'currentColor' : 'none'} />
                    {loved ? 'Loved' : 'Love it'}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
