import React, { useState } from 'react';
import { Copy, Edit3, Save, RotateCcw, ArrowRight, Square, Sparkles, AlertTriangle } from 'lucide-react';
import type { Run, WebsiteKind } from '../types';

interface StepBriefProps {
  run: Run;
  onGenerateBrief: () => void;
  onSaveBrief: (text: string) => Promise<void>;
  onChangeKind: (kind: WebsiteKind) => Promise<void>;
  onStop: () => void;
  onContinue: () => void;
  onNotify: (msg: string, error?: boolean) => void;
}

const KINDS: { id: WebsiteKind; label: string }[] = [
  { id: 'business', label: 'Business' },
  { id: 'shop', label: 'Shop' },
  { id: 'app', label: 'App' },
  { id: 'landing', label: 'Landing' },
  { id: 'portfolio', label: 'Portfolio' },
  { id: 'booking', label: 'Booking' },
];

export const StepBrief: React.FC<StepBriefProps> = ({
  run,
  onGenerateBrief,
  onSaveBrief,
  onChangeKind,
  onStop,
  onContinue,
  onNotify,
}) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(run.briefText || '');

  const lovedFinds = run.loved.map((id) => run.finds.find((f) => f.id === id)).filter(Boolean);

  const copyBrief = async () => {
    try {
      await navigator.clipboard.writeText(run.briefText || '');
      onNotify('Brief copied to clipboard');
    } catch {
      onNotify('Could not copy brief', true);
    }
  };

  const renderMarkdown = (md: string) => {
    const lines = md.split('\n');
    return lines.map((line, i) => {
      if (line.startsWith('# ')) {
        return <h1 key={i} style={{ fontSize: 24, fontWeight: 600, letterSpacing: '-0.025em', margin: '4px 0 12px' }}>{line.slice(2)}</h1>;
      }
      if (line.startsWith('## ')) {
        return (
          <h2 key={i} style={{ fontSize: 15, fontWeight: 600, color: 'var(--accent)', margin: '18px 0 8px', textTransform: 'uppercase', letterSpacing: '0.06em', fontFamily: 'Geist Mono, monospace' }}>
            {line.slice(3)}
          </h2>
        );
      }
      if (line.startsWith('- ') || line.startsWith('* ')) {
        const content = line.slice(2).replace(/\*\*(.*?)\*\*/g, '$1');
        return <li key={i} style={{ fontSize: 14, lineHeight: 1.55, marginBottom: 4, color: 'var(--text)' }}>{content}</li>;
      }
      if (!line.trim()) return <div key={i} style={{ height: 6 }} />;
      return (
        <p key={i} style={{ fontSize: 14, lineHeight: 1.6, margin: '0 0 8px', color: 'var(--text)' }}>
          {line.replace(/\*\*(.*?)\*\*/g, '$1')}
        </p>
      );
    });
  };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
        <div>
          <h2 style={{ fontSize: 22, fontWeight: 600, margin: 0, letterSpacing: '-0.02em' }}>The creative brief</h2>
          <p style={{ fontSize: 13.5, color: 'var(--muted)', margin: '3px 0 0' }}>
            Edit anything before building. This guides the art director and website builder.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {run.briefStatus === 'ready' && run.briefText && (
            <>
              <button type="button" className="btn-secondary" style={{ fontSize: 12.5, padding: '7px 12px' }} onClick={copyBrief}>
                <Copy size={14} /> Copy
              </button>
              <button
                type="button"
                className="btn-secondary"
                style={{ fontSize: 12.5, padding: '7px 12px' }}
                onClick={() => {
                  setDraft(run.briefText || '');
                  setEditing((v) => !v);
                }}
              >
                <Edit3 size={14} /> {editing ? 'Cancel' : 'Edit'}
              </button>
            </>
          )}
          <button type="button" className="btn-primary" style={{ fontSize: 12.5, padding: '7px 14px' }} onClick={onContinue}>
            Go to Build <ArrowRight size={14} />
          </button>
        </div>
      </div>

      {run.briefStale && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            padding: '10px 14px',
            borderRadius: 12,
            border: '1px solid #D97706',
            background: 'color-mix(in srgb, #D97706 12%, transparent)',
            marginBottom: 14,
            fontSize: 13,
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <AlertTriangle size={15} color="#D97706" /> Your picked designs changed since this brief was written.
          </span>
          <button type="button" className="btn-secondary" style={{ fontSize: 12, padding: '5px 10px' }} onClick={onGenerateBrief}>
            Rewrite brief
          </button>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 230px', gap: 16, alignItems: 'start' }} className="max-[900px]:grid-cols-1">
        {/* Main Brief Document */}
        <div style={{ borderRadius: 16, border: '1px solid var(--line)', background: 'var(--raised)', padding: 22, minHeight: 280 }}>
          {run.briefStatus === 'writing' ? (
            <div style={{ textAlign: 'center', padding: '50px 16px' }}>
              <span className="lv-spin-inline" style={{ width: 22, height: 22, color: 'var(--accent)' }} />
              <h3 style={{ fontSize: 16, fontWeight: 600, margin: '12px 0 6px' }}>Writing your creative brief...</h3>
              <p style={{ fontSize: 13, color: 'var(--muted)', margin: '0 0 16px' }}>Combining your idea, loved designs, and answers.</p>
              <button type="button" className="btn-secondary" onClick={onStop}>
                <Square size={14} /> Stop
              </button>
            </div>
          ) : run.briefStatus === 'ready' && run.briefText ? (
            editing ? (
              <div>
                <textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  rows={16}
                  style={{
                    width: '100%',
                    padding: 14,
                    borderRadius: 12,
                    border: '1px solid var(--line)',
                    background: 'var(--surface)',
                    color: 'var(--text)',
                    fontFamily: 'Geist Mono, monospace',
                    fontSize: 12.5,
                    lineHeight: 1.55,
                  }}
                />
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 10 }}>
                  <button type="button" className="btn-secondary" onClick={() => setEditing(false)}>Cancel</button>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={async () => {
                      await onSaveBrief(draft);
                      setEditing(false);
                    }}
                  >
                    <Save size={14} /> Save brief
                  </button>
                </div>
              </div>
            ) : (
              <div>{renderMarkdown(run.briefText)}</div>
            )
          ) : (
            <div style={{ textAlign: 'center', padding: '44px 16px' }}>
              <Sparkles size={26} color="var(--accent)" style={{ margin: '0 auto 12px' }} />
              <h3 style={{ fontSize: 17, fontWeight: 600, margin: '0 0 6px' }}>
                {run.briefStatus === 'failed' ? 'Could not write brief' : 'No brief written yet'}
              </h3>
              <p style={{ fontSize: 13.5, color: 'var(--muted)', maxWidth: 380, margin: '0 auto 18px' }}>
                {run.briefError || 'Generate a clear section-by-section brief from your picks and answers.'}
              </p>
              <button type="button" className="btn-primary" onClick={onGenerateBrief}>
                <RotateCcw size={14} /> {run.briefStatus === 'failed' ? 'Try again' : 'Write the brief'}
              </button>
            </div>
          )}
        </div>

        {/* Right Aside */}
        <aside style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ padding: 14, borderRadius: 14, border: '1px solid var(--line)', background: 'var(--raised)' }}>
            <div style={{ fontSize: 11.5, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--muted)', marginBottom: 10 }}>
              Website kind
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {KINDS.map((k) => (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => onChangeKind(k.id)}
                  style={{
                    fontSize: 12,
                    padding: '5px 10px',
                    borderRadius: 999,
                    border: run.type === k.id ? '1.5px solid var(--accent)' : '1px solid var(--line)',
                    background: run.type === k.id ? 'color-mix(in srgb, var(--accent) 14%, var(--surface))' : 'var(--surface)',
                    color: 'var(--text)',
                    cursor: 'pointer',
                    fontWeight: run.type === k.id ? 600 : 450,
                  }}
                >
                  {k.label}
                </button>
              ))}
            </div>
          </div>

          <div style={{ padding: 14, borderRadius: 14, border: '1px solid var(--line)', background: 'var(--raised)' }}>
            <div style={{ fontSize: 11.5, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--muted)', marginBottom: 10 }}>
              Loved designs ({lovedFinds.length})
            </div>
            {lovedFinds.length === 0 ? (
              <p style={{ fontSize: 12, color: 'var(--muted)', margin: 0 }}>No picks selected.</p>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 6 }}>
                {lovedFinds.map((f) =>
                  f ? (
                    <img
                      key={f.id}
                      src={f.img}
                      alt={f.title}
                      title={f.title}
                      style={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'cover', borderRadius: 8, border: '1px solid var(--line)' }}
                    />
                  ) : null
                )}
              </div>
            )}
          </div>

          <button type="button" className="btn-secondary" style={{ width: '100%', justifyContent: 'center', fontSize: 12.5 }} onClick={onGenerateBrief}>
            <RotateCcw size={13} /> Regenerate brief
          </button>
        </aside>
      </div>
    </div>
  );
};
