import React, { useState } from 'react';
import { Square, ArrowRight, Eye, SkipForward, Sparkles, RotateCcw } from 'lucide-react';
import type { AnswerEntry, DesignQuestion, Run } from '../types';

interface StepQuestionsProps {
  run: Run;
  onStartQuestions: (round?: number) => void;
  onStop: () => void;
  onSkip: () => void;
  onSaveAnswers: (answers: AnswerEntry[]) => Promise<void>;
  onOpenRef: (q: DesignQuestion) => void;
}

export const StepQuestions: React.FC<StepQuestionsProps> = ({
  run,
  onStartQuestions,
  onStop,
  onSkip,
  onSaveAnswers,
  onOpenRef,
}) => {
  const [draft, setDraft] = useState<Record<string, { selected: string[]; other: string }>>(() => {
    const init: Record<string, { selected: string[]; other: string }> = {};
    for (const a of run.answers) {
      init[a.questionId] = { selected: a.selected, other: a.other || '' };
    }
    return init;
  });

  const lovedFinds = run.loved.map((id) => run.finds.find((f) => f.id === id)).filter(Boolean);

  const toggleOpt = (q: DesignQuestion, label: string) => {
    setDraft((prev) => {
      const cur = prev[q.id] || { selected: [], other: '' };
      if (q.multi) {
        const next = cur.selected.includes(label)
          ? cur.selected.filter((x) => x !== label)
          : [...cur.selected, label];
        return { ...prev, [q.id]: { ...cur, selected: next } };
      }
      return { ...prev, [q.id]: { ...cur, selected: [label] } };
    });
  };

  const handleSaveAndBrief = async () => {
    const entries: AnswerEntry[] = run.questions.map((q) => {
      const d = draft[q.id] || { selected: [], other: '' };
      return {
        questionId: q.id,
        question: q.text,
        selected: d.selected,
        other: d.other.trim(),
        round: run.questionRound || 1,
      };
    });
    await onSaveAnswers(entries);
  };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
        <div>
          <h2 style={{ fontSize: 22, fontWeight: 600, margin: 0, letterSpacing: '-0.02em' }}>Questions about your picks</h2>
          <p style={{ fontSize: 13.5, color: 'var(--muted)', margin: '3px 0 0' }}>
            Quick choices about structure, proof, and action — never colours or fonts.
          </p>
        </div>
        {lovedFinds.length > 0 && (
          <div style={{ display: 'flex', gap: 6 }}>
            {lovedFinds.map((f) =>
              f ? (
                <img
                  key={f.id}
                  src={f.img}
                  alt={f.title}
                  title={f.title}
                  style={{ width: 42, height: 32, borderRadius: 6, objectFit: 'cover', border: '1px solid var(--line)' }}
                />
              ) : null
            )}
          </div>
        )}
      </div>

      {/* Idle state */}
      {run.questionStatus === 'idle' && (
        <div style={{ padding: '34px 24px', borderRadius: 16, border: '1px solid var(--line)', background: 'var(--raised)', textAlign: 'center' }}>
          <Sparkles size={26} color="var(--accent)" style={{ margin: '0 auto 12px' }} />
          <h3 style={{ fontSize: 18, fontWeight: 600, margin: '0 0 8px' }}>Ready for a quick round of questions?</h3>
          <p style={{ fontSize: 13.5, color: 'var(--muted)', maxWidth: 440, margin: '0 auto 20px' }}>
            Website Builder OS reads the designs you loved and prepares 5 crisp choices to sharpen the brief.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="btn-primary" onClick={() => onStartQuestions(1)}>
              Ask me questions <ArrowRight size={15} />
            </button>
            <button type="button" className="btn-secondary" onClick={onSkip}>
              <SkipForward size={15} /> Skip to brief
            </button>
          </div>
        </div>
      )}

      {/* Thinking state */}
      {run.questionStatus === 'thinking' && (
        <div style={{ padding: '40px 24px', borderRadius: 16, border: '1px solid var(--line)', background: 'var(--raised)', textAlign: 'center' }}>
          <span className="lv-spin-inline" style={{ width: 22, height: 22, color: 'var(--accent)', marginBottom: 14 }} />
          <h3 style={{ fontSize: 17, fontWeight: 600, margin: '8px 0 6px' }}>Studying your picked designs...</h3>
          <p style={{ fontSize: 13, color: 'var(--muted)', margin: '0 0 18px' }}>Writing questions tied to the layouts you loved.</p>
          <button type="button" className="btn-secondary" onClick={onStop}>
            <Square size={14} /> Stop
          </button>
        </div>
      )}

      {/* Error / Stopped */}
      {(run.questionStatus === 'failed' || run.questionStatus === 'stopped') && (
        <div style={{ padding: '28px 20px', borderRadius: 16, border: '1px solid var(--line)', background: 'var(--raised)', textAlign: 'center' }}>
          <p style={{ color: 'var(--muted)', marginBottom: 16 }}>{run.questionError || 'Questions stopped.'}</p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}>
            <button type="button" className="btn-primary" onClick={() => onStartQuestions(run.questionRound || 1)}>
              <RotateCcw size={14} /> Try again
            </button>
            <button type="button" className="btn-secondary" onClick={onSkip}>Skip to brief</button>
          </div>
        </div>
      )}

      {/* Ready questions */}
      {run.questionStatus === 'ready' && run.questions.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {run.questions.map((q, idx) => {
            const cur = draft[q.id] || { selected: [], other: '' };
            return (
              <div
                key={q.id}
                style={{
                  padding: 18,
                  borderRadius: 14,
                  border: '1px solid var(--line)',
                  background: 'var(--raised)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 10 }}>
                  <div>
                    <span style={{ fontFamily: 'Geist Mono, monospace', fontSize: 11, color: 'var(--accent)', fontWeight: 600 }}>
                      Q{idx + 1}{q.multi ? ' · Multi-select' : ''}
                    </span>
                    <h3 style={{ fontSize: 15.5, fontWeight: 600, margin: '4px 0 0', lineHeight: 1.35 }}>{q.text}</h3>
                    {q.hint && <p style={{ fontSize: 12.5, color: 'var(--muted)', margin: '4px 0 0' }}>{q.hint}</p>}
                  </div>
                  {q.refImg && (
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ fontSize: 11.5, padding: '5px 10px', flexShrink: 0 }}
                      onClick={() => onOpenRef(q)}
                    >
                      <Eye size={13} /> See design
                    </button>
                  )}
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                  {q.options.map((opt) => {
                    const label = typeof opt === 'string' ? opt : opt.label;
                    const active = cur.selected.includes(label);
                    return (
                      <button
                        key={label}
                        type="button"
                        onClick={() => toggleOpt(q, label)}
                        style={{
                          padding: '8px 14px',
                          borderRadius: 999,
                          fontSize: 13,
                          fontWeight: active ? 600 : 450,
                          border: active ? '1.5px solid var(--accent)' : '1px solid var(--line)',
                          background: active ? 'color-mix(in srgb, var(--accent) 14%, var(--surface))' : 'var(--surface)',
                          color: 'var(--text)',
                          cursor: 'pointer',
                        }}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>

                <input
                  type="text"
                  value={cur.other}
                  onChange={(e) => setDraft((prev) => ({ ...prev, [q.id]: { ...cur, other: e.target.value } }))}
                  placeholder="Or in your own words..."
                  style={{
                    width: '100%',
                    marginTop: 10,
                    padding: '8px 12px',
                    borderRadius: 10,
                    border: '1px solid var(--line)',
                    background: 'var(--surface)',
                    color: 'var(--text)',
                    fontSize: 13,
                  }}
                />
              </div>
            );
          })}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="btn-ghost" onClick={onSkip}>
              Skip &amp; write brief
            </button>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn-secondary" onClick={() => onStartQuestions((run.questionRound || 1) + 1)}>
                Ask follow-up
              </button>
              <button type="button" className="btn-primary" onClick={handleSaveAndBrief}>
                Write creative brief <ArrowRight size={15} />
              </button>
            </div>
          </div>
        </div>
      )}

      {run.questionStatus === 'skipped' && (
        <div style={{ padding: '24px 20px', borderRadius: 14, border: '1px solid var(--line)', background: 'var(--raised)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 14, color: 'var(--muted)' }}>Questions skipped — heading straight to your creative brief.</span>
          <button type="button" className="btn-secondary" onClick={() => onStartQuestions(1)}>
            Answer questions instead
          </button>
        </div>
      )}
    </div>
  );
};
