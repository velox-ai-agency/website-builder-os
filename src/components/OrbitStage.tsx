import React, { useMemo, useState } from 'react';
import {
  Sparkles,
  Search,
  Heart,
  HelpCircle,
  FileText,
  Hammer,
  Globe,
  Check,
  ChevronDown,
  ChevronUp,
  X,
} from 'lucide-react';
import type { Run, UiLang } from '../types';
import { tr } from '../lib/api';

interface OrbitStageProps {
  run: Run | null;
  stage: number;
  maxReached: number;
  onSelectStage: (stage: number) => void;
  onToggleLove?: (findId: string) => void;
  onReorderLoved?: (orderedIds: string[]) => void;
  onGoToQuestions?: () => void;
  onGoToBrief?: () => void;
  onGoToBuild?: () => void;
  busyLabel?: string;
  uiLang: UiLang;
}

const STEPS = [
  { n: 1, key: 'Your idea', icon: Sparkles },
  { n: 2, key: 'The search', icon: Search },
  { n: 3, key: 'Pick your designs', icon: Heart },
  { n: 4, key: 'Questions', icon: HelpCircle },
  { n: 5, key: 'The brief', icon: FileText },
  { n: 6, key: 'Build', icon: Hammer },
  { n: 7, key: 'Your websites', icon: Globe },
];

export const OrbitStage: React.FC<OrbitStageProps> = ({
  run,
  stage,
  maxReached,
  onSelectStage,
  onToggleLove,
  onReorderLoved,
  onGoToQuestions,
  onGoToBuild,
  busyLabel,
  uiLang,
}) => {
  const [compactOpen, setCompactOpen] = useState(false);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);

  const reorder = (from: number, to: number) => {
    if (!run || !onReorderLoved || from === to || to < 0 || to >= run.loved.length) return;
    const next = [...run.loved];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    onReorderLoved(next);
  };

  const isBusy = Boolean(
    busyLabel ||
      run?.status === 'searching' ||
      run?.questionStatus === 'thinking' ||
      run?.briefStatus === 'writing'
  );

  const completedCount = useMemo(() => {
    if (!run) return 0;
    let c = 1; // idea
    if (run.status === 'ready' || run.finds.length > 0) c++;
    if (run.loved.length > 0) c++;
    if (run.questionStatus === 'ready' || run.questionStatus === 'skipped' || run.answers.length > 0) c++;
    if (run.briefStatus === 'ready' && run.briefText) c++;
    if (run.builds.length > 0) c += 2;
    return Math.min(7, c);
  }, [run]);

  const currentStep = STEPS[Math.max(0, Math.min(6, stage - 1))];
  const radius = 196;
  const cx = 250;
  const cy = 250;
  const circ = 2 * Math.PI * radius;
  const progressDash = (Math.max(stage - 1, completedCount - 0.5) / 7) * circ;

  const lovedFinds = useMemo(() => {
    if (!run) return [];
    return run.loved.map((id) => run.finds.find((f) => f.id === id)).filter(Boolean);
  }, [run]);

  // 84 engraved dial ticks
  const ticks = useMemo(() => {
    const out = [];
    for (let i = 0; i < 84; i++) {
      const a = (i / 84) * Math.PI * 2 - Math.PI / 2;
      const major = i % 12 === 0;
      const r1 = major ? 216 : 221;
      const r2 = 229;
      out.push({
        i,
        major,
        x1: cx + Math.cos(a) * r1,
        y1: cy + Math.sin(a) * r1,
        x2: cx + Math.cos(a) * r2,
        y2: cy + Math.sin(a) * r2,
      });
    }
    return out;
  }, []);

  return (
    <aside className={`orbit-stage ${isBusy ? 'is-busy' : ''}`} aria-label="Project progress dial">
      {/* Mobile compact toggle */}
      <button
        type="button"
        className="orbit-mobile-toggle"
        onClick={() => setCompactOpen((v) => !v)}
        style={{
          display: 'none',
          width: '100%',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '10px 14px',
          borderRadius: 12,
          border: '1px solid var(--line)',
          background: 'var(--surface)',
          color: 'var(--text)',
          fontSize: 13,
          fontWeight: 600,
          marginBottom: 8,
        }}
      >
        <span>
          {String(stage).padStart(2, '0')} / 07 · {tr(currentStep.key, uiLang)}
        </span>
        {compactOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>

      <div className="orbit-dial-wrap" style={{ position: 'relative', width: '100%', maxWidth: 460, margin: '0 auto', aspectRatio: '1 / 1' }}>
        <svg viewBox="0 0 500 500" className="w-full h-full" aria-hidden="true">
          <defs>
            <radialGradient id="orbitCenterHalo" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="var(--accent)" stopOpacity={isBusy ? '0.26' : '0.13'} />
              <stop offset="65%" stopColor="var(--accent)" stopOpacity="0.03" />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Engraved dial ticks */}
          <g>
            {ticks.map((t) => (
              <line
                key={t.i}
                x1={t.x1}
                y1={t.y1}
                x2={t.x2}
                y2={t.y2}
                stroke={t.major ? 'var(--text)' : 'var(--line)'}
                strokeOpacity={t.major ? 0.35 : 0.7}
                strokeWidth={t.major ? 1.6 : 1}
              />
            ))}
          </g>

          {/* Rings */}
          <circle cx={cx} cy={cy} r={240} fill="none" stroke="var(--line)" strokeOpacity="0.4" strokeWidth="1" />
          <circle cx={cx} cy={cy} r={radius} fill="none" stroke="var(--line)" strokeOpacity="0.55" strokeWidth="2" />
          <circle cx={cx} cy={cy} r={144} fill="none" stroke="var(--line)" strokeOpacity="0.32" strokeWidth="1" strokeDasharray="3 6" />

          {/* Progress Arc */}
          <circle
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke="var(--accent)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={`${Math.max(24, progressDash)} ${circ}`}
            transform={`rotate(-90 ${cx} ${cy})`}
            style={{ transition: 'stroke-dasharray 0.6s cubic-bezier(0.22,1,0.36,1)' }}
          />

          {/* Center Halo */}
          <circle cx={cx} cy={cy} r="120" fill="url(#orbitCenterHalo)" />
          {isBusy && (
            <circle
              cx={cx}
              cy={cy}
              r="116"
              fill="none"
              stroke="var(--accent)"
              strokeOpacity="0.5"
              strokeWidth="2"
              strokeDasharray="60 180"
              style={{ transformOrigin: '250px 250px', animation: 'lvSpin 2.4s linear infinite' }}
            />
          )}
        </svg>

        {/* Center readout */}
        <div
          style={{
            position: 'absolute',
            inset: '26%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            pointerEvents: 'none',
            padding: 12,
          }}
        >
          <span
            style={{
              fontFamily: 'Geist Mono, monospace',
              fontSize: 12,
              letterSpacing: '0.16em',
              color: 'var(--accent)',
              fontWeight: 600,
              marginBottom: 8,
            }}
          >
            {String(stage).padStart(2, '0')} / 07
          </span>
          <h2
            style={{
              fontSize: 'clamp(19px, 2vw, 25px)',
              fontWeight: 600,
              lineHeight: 1.15,
              letterSpacing: '-0.025em',
              color: 'var(--text)',
              margin: 0,
            }}
          >
            {tr(currentStep.key, uiLang)}
          </h2>
          <p
            style={{
              marginTop: 8,
              fontSize: 12,
              color: 'var(--muted)',
              fontFamily: 'Geist Mono, monospace',
            }}
          >
            {isBusy ? busyLabel || 'Working...' : `${completedCount} of 7 complete`}
          </p>
        </div>

        {/* 7 clickable orbiting nodes */}
        {STEPS.map((s, idx) => {
          const angle = (idx / 7) * Math.PI * 2 - Math.PI / 2;
          const xPct = 50 + (Math.cos(angle) * radius * 100) / 500;
          const yPct = 50 + (Math.sin(angle) * radius * 100) / 500;
          const Icon = s.icon;
          const isCurrent = stage === s.n;
          const isDone =
            run &&
            ((s.n === 1) ||
              (s.n === 2 && (run.status === 'ready' || run.finds.length > 0)) ||
              (s.n === 3 && run.loved.length > 0) ||
              (s.n === 4 && (run.questionStatus === 'ready' || run.questionStatus === 'skipped' || run.answers.length > 0)) ||
              (s.n === 5 && run.briefStatus === 'ready' && Boolean(run.briefText)) ||
              (s.n === 6 && run.builds.length > 0) ||
              (s.n === 7 && run.builds.length > 0));
          const isLocked = !run && s.n > 1;
          const isReachable = !isLocked && (s.n <= maxReached || isDone || Boolean(run));

          return (
            <button
              key={s.n}
              type="button"
              disabled={!isReachable}
              onClick={() => onSelectStage(s.n)}
              aria-label={`Step ${s.n}: ${tr(s.key, uiLang)}`}
              title={`${s.n}. ${tr(s.key, uiLang)}`}
              style={{
                position: 'absolute',
                left: `${xPct}%`,
                top: `${yPct}%`,
                transform: 'translate(-50%, -50%)',
                width: isCurrent ? 48 : 40,
                height: isCurrent ? 48 : 40,
                borderRadius: '999px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: isCurrent ? 'var(--accent)' : 'var(--surface)',
                color: isCurrent ? '#FFFFFF' : isDone ? 'var(--text)' : 'var(--muted)',
                border: isCurrent
                  ? '2px solid var(--accent)'
                  : isDone
                    ? '1.5px solid color-mix(in srgb, var(--accent) 45%, var(--line))'
                    : '1px solid var(--line)',
                boxShadow: isCurrent
                  ? '0 0 0 6px color-mix(in srgb, var(--accent) 22%, transparent), 0 10px 24px rgba(0,0,0,0.3)'
                  : '0 6px 16px rgba(0,0,0,0.18)',
                cursor: isReachable ? 'pointer' : 'not-allowed',
                opacity: isReachable ? 1 : 0.45,
                transition: 'all 0.22s ease',
                zIndex: isCurrent ? 10 : 5,
              }}
            >
              {isDone && !isCurrent ? <Check size={16} /> : <Icon size={isCurrent ? 19 : 16} />}
              <span
                style={{
                  position: 'absolute',
                  top: yPct > 72 ? 'calc(100% + 7px)' : yPct < 24 ? 'auto' : 'calc(100% + 6px)',
                  bottom: yPct < 24 ? 'calc(100% + 7px)' : 'auto',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  whiteSpace: 'nowrap',
                  fontSize: 11,
                  fontWeight: isCurrent ? 600 : 500,
                  color: isCurrent ? 'var(--text)' : 'var(--muted)',
                  background: 'color-mix(in srgb, var(--bg) 86%, transparent)',
                  padding: '2px 7px',
                  borderRadius: 999,
                  pointerEvents: 'none',
                }}
              >
                {tr(s.key, uiLang)}
              </span>
            </button>
          );
        })}
      </div>

      {/* Selection Tray docked under Orbit when on Picks step */}
      {run && stage === 3 && (
        <div
          style={{
            marginTop: 18,
            padding: '14px 16px',
            borderRadius: 16,
            background: 'var(--surface)',
            border: '1px solid var(--line)',
            boxShadow: '0 10px 28px rgba(0,0,0,0.16)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)' }}>
              Your picks
            </span>
            <span style={{ fontFamily: 'Geist Mono, monospace', fontSize: 12, color: 'var(--accent)', fontWeight: 600 }}>
              {run.loved.length}/5 loved
            </span>
          </div>

          {lovedFinds.length === 0 ? (
            <p style={{ fontSize: 12, color: 'var(--muted)', margin: 0 }}>
              Love 1 to 5 designs to shape your brief and build.
            </p>
          ) : (
            <>
              <p style={{ fontSize: 11, color: 'var(--muted)', margin: '0 0 8px' }}>
                Drag to rank priority — <strong style={{ color: 'var(--text)' }}>#1</strong> leads the hero, mood &amp; palette.
              </p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
                {lovedFinds.map((f, idx) =>
                  f ? (
                    <div
                      key={f.id}
                      draggable={Boolean(onReorderLoved)}
                      onDragStart={() => setDragIdx(idx)}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setOverIdx(idx);
                      }}
                      onDragLeave={() => setOverIdx((cur) => (cur === idx ? null : cur))}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (dragIdx !== null) reorder(dragIdx, idx);
                        setDragIdx(null);
                        setOverIdx(null);
                      }}
                      onDragEnd={() => {
                        setDragIdx(null);
                        setOverIdx(null);
                      }}
                      title={`#${idx + 1}${idx === 0 ? ' Lead' : ''} — ${f.title} (drag to reorder)`}
                      style={{
                        position: 'relative',
                        width: 66,
                        height: 48,
                        borderRadius: 9,
                        overflow: 'hidden',
                        border:
                          overIdx === idx
                            ? '2px solid var(--accent)'
                            : idx === 0
                              ? '1.5px solid var(--accent)'
                              : '1px solid var(--line)',
                        cursor: onReorderLoved ? 'grab' : 'default',
                        opacity: dragIdx === idx ? 0.5 : 1,
                        transform: overIdx === idx ? 'scale(1.06)' : 'none',
                        transition: 'transform 0.14s ease, border-color 0.14s ease',
                      }}
                    >
                      <img src={f.img} alt={f.title} referrerPolicy="no-referrer" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'cover', pointerEvents: 'none' }} />
                      <span
                        style={{
                          position: 'absolute',
                          bottom: 2,
                          left: 2,
                          padding: '1px 5px',
                          borderRadius: 999,
                          background: idx === 0 ? 'var(--accent)' : 'rgba(0,0,0,0.74)',
                          color: '#fff',
                          fontSize: 9.5,
                          fontWeight: 700,
                          fontFamily: 'Geist Mono, monospace',
                          lineHeight: 1.2,
                        }}
                      >
                        {idx === 0 ? '#1 LEAD' : `#${idx + 1}`}
                      </span>
                      {onToggleLove && (
                        <button
                          type="button"
                          onClick={() => onToggleLove(f.id)}
                          aria-label={`Remove ${f.title}`}
                          style={{
                            position: 'absolute',
                            top: 2,
                            right: 2,
                            width: 16,
                            height: 16,
                            borderRadius: '50%',
                            background: 'rgba(0,0,0,0.72)',
                            color: '#fff',
                            border: 'none',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            padding: 0,
                          }}
                        >
                          <X size={10} />
                        </button>
                      )}
                    </div>
                  ) : null
                )}
              </div>
            </>
          )}

          {run.loved.length > 0 && (
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn-primary"
                style={{ flex: 1, fontSize: 12.5, padding: '8px 12px', justifyContent: 'center' }}
                onClick={run.picker === 'proceed' ? onGoToBuild : onGoToQuestions}
              >
                {run.picker === 'proceed' ? 'Continue to Build' : 'Next: Questions'}
              </button>
            </div>
          )}
        </div>
      )}
    </aside>
  );
};
