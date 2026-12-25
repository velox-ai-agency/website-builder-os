import React, { useMemo, useState } from 'react';
import { Search, Trash2, CheckSquare, Square, ArrowRight } from 'lucide-react';
import { relTime } from '../lib/api';
import type { Run } from '../types';

interface ActivityTabProps {
  runs: Run[];
  onOpenRun: (r: Run) => void;
  onBulkDelete: (ids: string[]) => Promise<void>;
  onOpenTrash: () => void;
  trashCount: number;
}

type FilterKey = 'all' | 'working' | 'waiting' | 'ready' | 'stopped';

export const ActivityTab: React.FC<ActivityTabProps> = ({
  runs,
  onOpenRun,
  onBulkDelete,
  onOpenTrash,
  trashCount,
}) => {
  const [filter, setFilter] = useState<FilterKey>('all');
  const [q, setQ] = useState('');
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);

  const bucket = (r: Run): FilterKey => {
    if (r.status === 'searching' || r.questionStatus === 'thinking' || r.briefStatus === 'writing') return 'working';
    if (r.status === 'stopped' || r.status === 'error' || r.status === 'failed') return 'stopped';
    if (r.builds.length > 0) return 'ready';
    return 'waiting';
  };

  const counts = useMemo(() => {
    const c = { all: runs.length, working: 0, waiting: 0, ready: 0, stopped: 0 };
    for (const r of runs) c[bucket(r)]++;
    return c;
  }, [runs]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return runs.filter((r) => {
      if (filter !== 'all' && bucket(r) !== filter) return false;
      if (s && !`${r.name} ${r.brief} ${r.type}`.toLowerCase().includes(s)) return false;
      return true;
    });
  }, [runs, filter, q]);

  const toggle = (id: string) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  return (
    <div style={{ maxWidth: 1080, margin: '0 auto', padding: '24px 20px 80px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 14, marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: 28, fontWeight: 600, letterSpacing: '-0.03em', margin: 0 }}>Activity</h1>
          <p style={{ color: 'var(--muted)', fontSize: 14, margin: '4px 0 0' }}>
            Every design search in progress, waiting on picks, or ready to preview.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {selectMode && selected.length > 0 && (
            <button
              type="button"
              className="btn-primary"
              style={{ background: '#DC2626', fontSize: 12.5 }}
              onClick={async () => {
                await onBulkDelete(selected);
                setSelected([]);
                setSelectMode(false);
              }}
            >
              <Trash2 size={14} /> Delete ({selected.length})
            </button>
          )}
          <button
            type="button"
            className="btn-secondary"
            style={{ fontSize: 12.5 }}
            onClick={() => {
              setSelectMode((v) => !v);
              setSelected([]);
            }}
          >
            {selectMode ? 'Done selecting' : 'Select'}
          </button>
          <button type="button" className="btn-ghost" style={{ fontSize: 12.5 }} onClick={onOpenTrash}>
            <Trash2 size={14} /> Recently deleted{trashCount > 0 ? ` (${trashCount})` : ''}
          </button>
        </div>
      </div>

      {/* Filters + Search */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {([
            ['all', 'All'],
            ['working', 'Working'],
            ['waiting', 'Waiting'],
            ['ready', 'Ready'],
            ['stopped', 'Stopped'],
          ] as [FilterKey, string][]).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilter(k)}
              style={{
                padding: '6px 13px',
                borderRadius: 999,
                fontSize: 12.5,
                fontWeight: filter === k ? 600 : 450,
                border: filter === k ? '1px solid var(--accent)' : '1px solid var(--line)',
                background: filter === k ? 'color-mix(in srgb, var(--accent) 14%, var(--surface))' : 'var(--surface)',
                color: 'var(--text)',
                cursor: 'pointer',
              }}
            >
              {label} <span style={{ color: 'var(--muted)', fontFamily: 'Geist Mono, monospace', marginLeft: 4 }}>{counts[k]}</span>
            </button>
          ))}
        </div>

        <div style={{ position: 'relative', minWidth: 220 }}>
          <Search size={14} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search runs..."
            style={{
              width: '100%',
              padding: '8px 12px 8px 34px',
              borderRadius: 999,
              border: '1px solid var(--line)',
              background: 'var(--surface)',
              color: 'var(--text)',
              fontSize: 13,
            }}
          />
        </div>
      </div>

      {/* Rows */}
      {filtered.length === 0 ? (
        <div style={{ padding: '56px 20px', textAlign: 'center', borderRadius: 16, border: '1px solid var(--line)', background: 'var(--surface)' }}>
          <p style={{ color: 'var(--muted)', fontSize: 14, margin: 0 }}>
            {runs.length === 0 ? 'No searches yet. Start a design search to see live progress here.' : 'No searches match that filter.'}
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {filtered.map((r) => {
            const b = bucket(r);
            const thumb = r.finds.find((f) => r.loved.includes(f.id))?.img || r.finds[0]?.img;
            const isSel = selected.includes(r.id);
            const statusColor = b === 'working' ? 'var(--accent)' : b === 'ready' ? '#1F9D55' : b === 'stopped' ? '#DC2626' : 'var(--muted)';
            return (
              <div
                key={r.id}
                onClick={() => (selectMode ? toggle(r.id) : onOpenRun(r))}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                  padding: '12px 16px',
                  borderRadius: 14,
                  border: isSel ? '1.5px solid var(--accent)' : '1px solid var(--line)',
                  background: 'var(--surface)',
                  cursor: 'pointer',
                }}
              >
                {selectMode && (
                  <span style={{ color: isSel ? 'var(--accent)' : 'var(--muted)' }}>
                    {isSel ? <CheckSquare size={18} /> : <Square size={18} />}
                  </span>
                )}

                <div style={{ width: 64, height: 46, borderRadius: 8, overflow: 'hidden', background: 'var(--raised)', flexShrink: 0, border: '1px solid var(--line)' }}>
                  {thumb ? <img src={thumb} alt={r.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : null}
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 15, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.name}</div>
                  <div style={{ fontSize: 12, color: 'var(--muted)', fontFamily: 'Geist Mono, monospace', marginTop: 2 }}>
                    {r.type} · {r.sources.join(', ')} · {relTime(r.updatedAt)}
                  </div>
                </div>

                {/* 7-segment progress track */}
                <div style={{ display: 'flex', gap: 3 }} className="max-[700px]:hidden" aria-label={`Step ${r.stage} of 7`}>
                  {[1, 2, 3, 4, 5, 6, 7].map((step) => (
                    <span
                      key={step}
                      style={{
                        width: 14,
                        height: 5,
                        borderRadius: 99,
                        background: step <= r.stage ? (b === 'ready' ? '#1F9D55' : 'var(--accent)') : 'var(--line)',
                      }}
                    />
                  ))}
                </div>

                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    fontFamily: 'Geist Mono, monospace',
                    textTransform: 'uppercase',
                    color: statusColor,
                    minWidth: 68,
                    textAlign: 'right',
                  }}
                >
                  {b}
                </span>
                <ArrowRight size={15} color="var(--muted)" />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
