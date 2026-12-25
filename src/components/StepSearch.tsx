import React, { useEffect, useState } from 'react';
import { Square, CheckCircle2, AlertCircle, Search, ArrowRight, RotateCcw } from 'lucide-react';
import { formatElapsed } from '../lib/api';
import type { Run } from '../types';

interface StepSearchProps {
  run: Run;
  onStop: () => void;
  onRetry: () => void;
  onNext: () => void;
}

export const StepSearch: React.FC<StepSearchProps> = ({ run, onStop, onRetry, onNext }) => {
  const [, setTick] = useState(0);

  useEffect(() => {
    if (run.status !== 'searching') return;
    const t = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [run.status]);

  const doneCount = run.scouts.filter((s) => s.status === 'done').length;
  const totalScouts = Math.max(run.scouts.length, 6);
  const pct = run.status === 'ready' ? 100 : Math.min(95, Math.round((doneCount / totalScouts) * 85) + (run.status === 'searching' ? 12 : 0));

  return (
    <div>
      {/* Work banner */}
      <div
        style={{
          padding: '18px 20px',
          borderRadius: 16,
          background: 'var(--raised)',
          border: '1px solid var(--line)',
          marginBottom: 20,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {run.status === 'searching' ? (
              <span className="lv-spin-inline" style={{ width: 18, height: 18, color: 'var(--accent)' }} />
            ) : run.status === 'ready' ? (
              <CheckCircle2 size={20} color="#1F9D55" />
            ) : (
              <AlertCircle size={20} color="var(--accent)" />
            )}
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 600, margin: 0 }}>
                {run.status === 'searching'
                  ? 'Six scouts are searching for references'
                  : run.status === 'ready'
                    ? `Found ${run.finds.length} design references`
                    : run.status === 'stopped'
                      ? 'Search stopped'
                      : 'Search ran into an issue'}
              </h2>
              <p style={{ fontSize: 13, color: 'var(--muted)', margin: '2px 0 0' }}>
                {run.status === 'searching'
                  ? `Elapsed ${formatElapsed(run.startedAt)} · Comparing rhythm, typography, proof, and feel`
                  : run.error || `${doneCount} of ${totalScouts} scouts finished`}
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            {run.status === 'searching' && (
              <button type="button" className="btn-secondary" onClick={onStop}>
                <Square size={14} /> Stop
              </button>
            )}
            {(run.status === 'stopped' || run.status === 'error') && (
              <button type="button" className="btn-primary" onClick={onRetry}>
                <RotateCcw size={14} /> Search again
              </button>
            )}
            {run.finds.length > 0 && run.status !== 'searching' && (
              <button type="button" className="btn-primary" onClick={onNext}>
                Pick your designs <ArrowRight size={15} />
              </button>
            )}
          </div>
        </div>

        {/* Progress track */}
        <div style={{ marginTop: 14, height: 6, borderRadius: 999, background: 'var(--line)', overflow: 'hidden' }}>
          <div
            style={{
              height: '100%',
              width: `${pct}%`,
              background: run.status === 'ready' ? '#1F9D55' : 'var(--accent)',
              borderRadius: 999,
              transition: 'width 0.45s ease',
            }}
          />
        </div>
      </div>

      {/* Scout cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 12 }}>
        {(run.scouts.length
          ? run.scouts
          : Array.from({ length: 6 }, (_, i) => ({
              id: `placeholder-${i}`,
              source: run.sources[i % Math.max(run.sources.length, 1)] || 'research',
              label: `Scout ${i + 1}`,
              angle: 'Preparing visual angle...',
              query: '',
              status: 'waiting' as const,
              found: 0,
              picks: 0,
              thumbs: [],
            }))
        ).map((s, idx) => (
          <div
            key={s.id}
            style={{
              padding: 15,
              borderRadius: 14,
              border: '1px solid var(--line)',
              background: 'var(--raised)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: '50%',
                    background: s.status === 'done' ? 'color-mix(in srgb, #1F9D55 18%, transparent)' : 'color-mix(in srgb, var(--accent) 16%, transparent)',
                    color: s.status === 'done' ? '#1F9D55' : 'var(--accent)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 11,
                    fontFamily: 'Geist Mono, monospace',
                    fontWeight: 600,
                  }}
                >
                  {idx + 1}
                </span>
                <strong style={{ fontSize: 13.5 }}>{s.label}</strong>
              </div>
              <span
                style={{
                  fontSize: 11,
                  fontFamily: 'Geist Mono, monospace',
                  color: s.status === 'done' ? '#1F9D55' : s.status === 'running' ? 'var(--accent)' : 'var(--muted)',
                  textTransform: 'uppercase',
                }}
              >
                {s.status === 'running' ? 'Scanning' : s.status}
              </span>
            </div>

            <p style={{ fontSize: 12.5, color: 'var(--muted)', margin: 0, lineHeight: 1.4 }}>{s.angle}</p>
            {s.query && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11.5, fontFamily: 'Geist Mono, monospace', color: 'var(--muted)' }}>
                <Search size={11} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>&ldquo;{s.query}&rdquo;</span>
              </div>
            )}

            {s.thumbs && s.thumbs.length > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 6, marginTop: 4 }}>
                {s.thumbs.slice(0, 2).map((t) => (
                  <img
                    key={t}
                    src={t}
                    alt={`${s.label} preview`}
                    referrerPolicy="no-referrer"
                    style={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'cover', borderRadius: 8, border: '1px solid var(--line)' }}
                  />
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
