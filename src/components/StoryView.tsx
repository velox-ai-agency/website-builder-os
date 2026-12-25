import React, { useState } from 'react';
import { ArrowLeft, Copy, ChevronDown, ChevronUp, ExternalLink, Sparkles } from 'lucide-react';
import { LiveSiteFrame } from './LiveSiteFrame';
import type { StoryData } from '../types';

interface StoryViewProps {
  story: StoryData;
  onBack: () => void;
  onNotify: (msg: string, error?: boolean) => void;
}

export const StoryView: React.FC<StoryViewProps> = ({ story, onBack, onNotify }) => {
  const [promptsOpen, setPromptsOpen] = useState(false);
  const [stitchCompareMode, setStitchCompareMode] = useState<'split' | 'stitch' | 'live'>('split');

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(`${label} copied`);
    } catch {
      onNotify('Copy failed', true);
    }
  };

  return (
    <div style={{ maxWidth: 920, margin: '0 auto', padding: '24px 20px 80px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
        <button type="button" className="btn-secondary" onClick={onBack}>
          <ArrowLeft size={15} /> Back
        </button>
        <a href={story.build.previewUrl} target="_blank" rel="noopener noreferrer" className="btn-primary" style={{ textDecoration: 'none' }}>
          Open live website <ExternalLink size={14} />
        </a>
      </div>

      <h1 style={{ fontSize: 30, fontWeight: 600, letterSpacing: '-0.03em', margin: '0 0 6px' }}>How {story.build.name} was made</h1>
      <p style={{ color: 'var(--muted)', fontSize: 14, margin: '0 0 26px', fontFamily: 'Geist Mono, monospace' }}>
        {story.build.label} · v{story.build.ver} · {story.build.style === 'free' ? 'Fresh direction' : 'Follows picks'} · Engine: {story.build.model}
      </p>

      {/* Google Stitch Original vs Polished Live Website */}
      {story.build.stitchScreenshotUrl && (
        <section style={{ padding: 20, borderRadius: 16, border: '1px solid color-mix(in srgb, var(--accent) 45%, var(--line))', background: 'var(--surface)', marginBottom: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
            <div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11, fontFamily: 'Geist Mono, monospace', color: 'var(--accent)', fontWeight: 600, marginBottom: 3 }}>
                <Sparkles size={12} /> GOOGLE STITCH → LIVE WEBSITE
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                Compare the raw Stitch screen with the polished live build.
                {story.build.stitchProjectId ? ` Project: ${story.build.stitchProjectId}` : ''}
              </div>
            </div>
            <div style={{ display: 'inline-flex', gap: 4, padding: 3, borderRadius: 999, border: '1px solid var(--line)', background: 'var(--raised)' }}>
              {([
                ['split', 'Side by side'],
                ['stitch', 'Stitch'],
                ['live', 'Live site'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStitchCompareMode(key)}
                  style={{
                    padding: '4px 10px',
                    borderRadius: 999,
                    fontSize: 11.5,
                    fontWeight: stitchCompareMode === key ? 600 : 450,
                    border: 'none',
                    background: stitchCompareMode === key ? 'var(--accent)' : 'transparent',
                    color: stitchCompareMode === key ? '#fff' : 'var(--text)',
                    cursor: 'pointer',
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: stitchCompareMode === 'split' ? 'repeat(auto-fit, minmax(300px, 1fr))' : '1fr',
              gap: 12,
            }}
          >
            {(stitchCompareMode === 'split' || stitchCompareMode === 'stitch') && (
              <div style={{ borderRadius: 12, border: '1px solid var(--line)', background: 'var(--raised)', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '7px 12px', borderBottom: '1px solid var(--line)', fontSize: 11, fontFamily: 'Geist Mono, monospace', color: 'var(--muted)' }}>
                  <span>STITCH ORIGINAL</span>
                  <a href={story.build.stitchScreenshotUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    Full image <ExternalLink size={11} />
                  </a>
                </div>
                <div style={{ background: '#0e1014', height: 420, overflow: 'auto' }}>
                  <img
                    src={story.build.stitchScreenshotUrl}
                    alt={`Google Stitch original screen for ${story.build.name}`}
                    style={{ width: '100%', height: 'auto', display: 'block' }}
                  />
                </div>
              </div>
            )}

            {(stitchCompareMode === 'split' || stitchCompareMode === 'live') && (
              <div style={{ borderRadius: 12, border: '1px solid var(--line)', background: 'var(--raised)', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '7px 12px', borderBottom: '1px solid var(--line)', fontSize: 11, fontFamily: 'Geist Mono, monospace', color: 'var(--muted)' }}>
                  <span>POLISHED LIVE WEBSITE</span>
                  <a href={story.build.previewUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    Open tab <ExternalLink size={11} />
                  </a>
                </div>
                <div style={{ height: 420, position: 'relative' }}>
                  <LiveSiteFrame
                    src={story.build.previewUrl}
                    title={`Polished live build of ${story.build.name}`}
                    interactive
                    fitHeight
                  />
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Step 1: Idea */}
      <section style={{ padding: 20, borderRadius: 16, border: '1px solid var(--line)', background: 'var(--surface)', marginBottom: 14 }}>
        <div style={{ fontSize: 11, fontFamily: 'Geist Mono, monospace', color: 'var(--accent)', fontWeight: 600, marginBottom: 6 }}>01 · THE IDEA</div>
        <p style={{ fontSize: 15, lineHeight: 1.55, margin: 0 }}>{story.run.brief}</p>
      </section>

      {/* Step 2: Picks */}
      <section style={{ padding: 20, borderRadius: 16, border: '1px solid var(--line)', background: 'var(--surface)', marginBottom: 14 }}>
        <div style={{ fontSize: 11, fontFamily: 'Geist Mono, monospace', color: 'var(--accent)', fontWeight: 600, marginBottom: 10 }}>02 · INSPIRATION PICKED ({story.pickedFinds.length})</div>
        {story.pickedFinds.length === 0 ? (
          <p style={{ color: 'var(--muted)', fontSize: 13.5, margin: 0 }}>Built directly without pinned references.</p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 10 }}>
            {story.pickedFinds.map((f) => (
              <div key={f.id} style={{ borderRadius: 10, overflow: 'hidden', border: '1px solid var(--line)', background: 'var(--raised)' }}>
                <img src={f.img} alt={f.title} referrerPolicy="no-referrer" style={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'cover', display: 'block' }} />
                <div style={{ padding: 8, fontSize: 12, fontWeight: 600 }}>{f.title}</div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Step 3: Q&A */}
      {story.run.answers.length > 0 && (
        <section style={{ padding: 20, borderRadius: 16, border: '1px solid var(--line)', background: 'var(--surface)', marginBottom: 14 }}>
          <div style={{ fontSize: 11, fontFamily: 'Geist Mono, monospace', color: 'var(--accent)', fontWeight: 600, marginBottom: 10 }}>03 · QUESTIONS &amp; ANSWERS</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {story.run.answers.map((a) => (
              <div key={a.questionId} style={{ paddingBottom: 8, borderBottom: '1px solid var(--line)' }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{a.question}</div>
                <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 2 }}>{[...a.selected, a.other].filter(Boolean).join(', ')}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Step 4: Brief */}
      {story.run.briefText && (
        <section style={{ padding: 20, borderRadius: 16, border: '1px solid var(--line)', background: 'var(--surface)', marginBottom: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <div style={{ fontSize: 11, fontFamily: 'Geist Mono, monospace', color: 'var(--accent)', fontWeight: 600 }}>04 · CREATIVE BRIEF</div>
            <button type="button" className="btn-ghost" style={{ fontSize: 12, padding: '4px 8px' }} onClick={() => copy(story.run.briefText, 'Brief')}>
              <Copy size={12} /> Copy
            </button>
          </div>
          <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: 13.5, lineHeight: 1.55, margin: 0 }}>{story.run.briefText}</pre>
        </section>
      )}

      {/* Step 5: Review Scores */}
      <section style={{ padding: 20, borderRadius: 16, border: '1px solid var(--line)', background: 'var(--surface)', marginBottom: 14 }}>
        <div style={{ fontSize: 11, fontFamily: 'Geist Mono, monospace', color: 'var(--accent)', fontWeight: 600, marginBottom: 12 }}>05 · QUALITY CHECKS</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {story.reviewScores.map((s) => (
            <div key={s.label}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}>
                <strong>{s.label}</strong>
                <span style={{ fontFamily: 'Geist Mono, monospace', color: s.score >= 85 ? '#1F9D55' : 'var(--accent)' }}>{s.score}/100</span>
              </div>
              <div style={{ height: 6, borderRadius: 99, background: 'var(--line)', overflow: 'hidden', marginBottom: 4 }}>
                <div style={{ width: `${s.score}%`, height: '100%', background: s.score >= 85 ? '#1F9D55' : 'var(--accent)' }} />
              </div>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>{s.note}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Step 6: Brand Kit */}
      {story.brandKit && (
        <section style={{ padding: 20, borderRadius: 16, border: '1px solid var(--line)', background: 'var(--surface)', marginBottom: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
            <div style={{ fontSize: 11, fontFamily: 'Geist Mono, monospace', color: 'var(--accent)', fontWeight: 600 }}>06 · EXTRACTED BRAND KIT</div>
            <button type="button" className="btn-secondary" style={{ fontSize: 12, padding: '5px 11px' }} onClick={() => copy(story.brandKit!.cssVariables, 'CSS variables')}>
              <Copy size={12} /> Copy CSS variables
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 10, marginBottom: 16 }}>
            {story.brandKit.colors.map((c) => (
              <button
                key={`${c.role}-${c.hex}`}
                type="button"
                onClick={() => copy(c.hex, c.hex)}
                title={`Copy ${c.hex}`}
                style={{
                  textAlign: 'left',
                  padding: 0,
                  borderRadius: 12,
                  border: '1px solid var(--line)',
                  background: 'var(--raised)',
                  overflow: 'hidden',
                  cursor: 'pointer',
                  color: 'var(--text)',
                }}
              >
                <div style={{ height: 48, background: c.hex, borderBottom: '1px solid var(--line)' }} />
                <div style={{ padding: '7px 9px' }}>
                  <div style={{ fontSize: 11, color: 'var(--muted)' }}>{c.role}</div>
                  <div style={{ fontSize: 12, fontFamily: 'Geist Mono, monospace', fontWeight: 600 }}>{c.hex}</div>
                </div>
              </button>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
            {story.brandKit.fonts.map((f) => (
              <div key={f.role} style={{ padding: '10px 12px', borderRadius: 12, border: '1px solid var(--line)', background: 'var(--raised)' }}>
                <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 2 }}>{f.role}</div>
                <div style={{ fontSize: 15, fontWeight: 600 }}>{f.family}</div>
              </div>
            ))}
            {story.brandKit.radius && (
              <div style={{ padding: '10px 12px', borderRadius: 12, border: '1px solid var(--line)', background: 'var(--raised)' }}>
                <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 2 }}>Base corner radius</div>
                <div style={{ fontSize: 15, fontFamily: 'Geist Mono, monospace', fontWeight: 600 }}>{story.brandKit.radius}</div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Step 7: Google Flow (gflow-cli) prompts & commands */}
      {story.flowPrompts && story.flowPrompts.length > 0 && (
        <section style={{ padding: 20, borderRadius: 16, border: '1px solid var(--line)', background: 'var(--surface)', marginBottom: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
            <div style={{ fontSize: 11, fontFamily: 'Geist Mono, monospace', color: 'var(--accent)', fontWeight: 600 }}>07 · GOOGLE FLOW (GFLOW-CLI)</div>
            <a
              href="https://github.com/ffroliva/gflow-cli"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary"
              style={{ fontSize: 12, padding: '5px 11px', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 5 }}
            >
              gflow-cli on GitHub <ExternalLink size={12} />
            </a>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {story.flowPrompts.map((fp) => (
              <div key={fp.slot} style={{ padding: 12, borderRadius: 12, border: '1px solid var(--line)', background: 'var(--raised)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, gap: 8, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <strong style={{ fontSize: 13 }}>{fp.slot}</strong>
                    <span style={{ fontSize: 10.5, fontFamily: 'Geist Mono, monospace', color: 'var(--muted)' }}>{fp.ratio}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button type="button" className="btn-ghost" style={{ fontSize: 11.5, padding: '3px 8px' }} onClick={() => copy(fp.prompt, `${fp.slot} prompt`)}>
                      <Copy size={11} /> Prompt
                    </button>
                    {fp.cliCommand && (
                      <button type="button" className="btn-secondary" style={{ fontSize: 11.5, padding: '3px 8px' }} onClick={() => copy(fp.cliCommand!, `${fp.slot} CLI command`)}>
                        <Copy size={11} /> CLI
                      </button>
                    )}
                  </div>
                </div>
                <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.5, color: 'var(--muted)' }}>{fp.prompt}</p>
                {fp.cliCommand && (
                  <pre
                    style={{
                      margin: '8px 0 0',
                      padding: '8px 10px',
                      borderRadius: 8,
                      border: '1px solid var(--line)',
                      background: 'var(--bg)',
                      fontSize: 11,
                      fontFamily: 'Geist Mono, monospace',
                      color: 'var(--text)',
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word',
                    }}
                  >
                    {fp.cliCommand}
                  </pre>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Expandable Prompts Appendix */}
      <section style={{ borderRadius: 16, border: '1px solid var(--line)', background: 'var(--surface)', overflow: 'hidden' }}>
        <button
          type="button"
          onClick={() => setPromptsOpen((v) => !v)}
          style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 20px', background: 'transparent', border: 'none', color: 'var(--text)', fontSize: 13.5, fontWeight: 600, cursor: 'pointer' }}
        >
          <span>Builder directions &amp; prompts appendix</span>
          {promptsOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
        {promptsOpen && (
          <div style={{ padding: '0 20px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
            {story.promptsUsed.map((p) => (
              <div key={p.step} style={{ padding: 12, borderRadius: 10, background: 'var(--raised)', border: '1px solid var(--line)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <strong style={{ fontSize: 12.5 }}>{p.step}</strong>
                  <button type="button" className="btn-ghost" style={{ fontSize: 11, padding: '3px 7px' }} onClick={() => copy(p.prompt, p.step)}>
                    <Copy size={11} /> Copy
                  </button>
                </div>
                <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'Geist Mono, monospace', fontSize: 11.5, lineHeight: 1.5, margin: 0, color: 'var(--muted)' }}>{p.prompt}</pre>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
