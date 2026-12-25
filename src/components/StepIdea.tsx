import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  Sparkles,
  Upload,
  Plus,
  X,
  Clock,
  ChevronDown,
  ChevronUp,
  Search,
  Globe,
  Smartphone,
} from 'lucide-react';
import { KindSketch } from './Icons';
import { readFileAsDataUrl, relTime, tr } from '../lib/api';
import type { Run, WebsiteKind, SourceKey, ResearchMode, UiLang } from '../types';

interface StepIdeaProps {
  recentRuns: Run[];
  onOpenRun: (run: Run) => void;
  onStartRun: (payload: {
    brief: string;
    type: WebsiteKind;
    sources: SourceKey[];
    words: string;
    researchMode: ResearchMode;
    picker: 'ask' | 'proceed';
    freeRun?: boolean;
    ownUrls?: string[];
    ownShots?: string[];
    rebuild?: boolean;
  }) => Promise<void>;
  onUploadShot: (dataUrl: string, name: string) => Promise<string>;
  mobbinConnected: boolean;
  onNotify: (msg: string, error?: boolean) => void;
  uiLang: UiLang;
}

const KINDS: { id: WebsiteKind; label: string; desc: string }[] = [
  { id: 'business', label: 'Business website', desc: 'Company, studio, clinic, or local service' },
  { id: 'shop', label: 'Online shop', desc: 'Products, collections, and clean checkout' },
  { id: 'app', label: 'App or dashboard', desc: 'SaaS interface, portal, or control panel' },
  { id: 'landing', label: 'Landing page', desc: 'Focused launch or conversion page' },
  { id: 'portfolio', label: 'Portfolio', desc: 'Selected work, case studies, and bio' },
  { id: 'booking', label: 'Booking website', desc: 'Appointments, classes, tables, or stays' },
];

const IDEA_SUGGESTIONS = [
  'A neighbourhood sourdough bakery with morning pre-orders and warm editorial typography',
  'A calm architectural studio showcasing residential timber houses and process notes',
  'A modern SaaS analytics workspace for independent design agencies',
  'A boutique coffee roaster online shop with tasting notes and subscriptions',
  'A dental clinic booking site that feels welcoming, clear, and unhurried',
  'A creative director portfolio highlighting brand systems and film work',
];

export const StepIdea: React.FC<StepIdeaProps> = ({
  recentRuns,
  onOpenRun,
  onStartRun,
  onUploadShot,
  mobbinConnected,
  onNotify,
  uiLang,
}) => {
  const [subStep, setSubStep] = useState(0); // 0..4
  const [brief, setBrief] = useState('');
  const [type, setType] = useState<WebsiteKind>('business');
  const [sources, setSources] = useState<SourceKey[]>(['pinterest', 'research']);
  const [researchMode, setResearchMode] = useState<ResearchMode>('both');
  const [words, setWords] = useState('');
  const [picker, setPicker] = useState<'ask' | 'proceed'>('ask');
  const [ownOpen, setOwnOpen] = useState(false);
  const [ownUrlInput, setOwnUrlInput] = useState('');
  const [ownUrls, setOwnUrls] = useState<string[]>([]);
  const [ownShots, setOwnShots] = useState<string[]>([]);
  const [rebuild, setRebuild] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const suggestion = useMemo(() => {
    const t = brief.trim().toLowerCase();
    if (!t) return IDEA_SUGGESTIONS[0];
    return IDEA_SUGGESTIONS.find((s) => s.toLowerCase().includes(t) && s.toLowerCase() !== t) || '';
  }, [brief]);

  const toggleSource = (key: SourceKey) => {
    setSources((prev) => {
      if (prev.includes(key)) {
        return prev.length > 1 ? prev.filter((k) => k !== key) : prev;
      }
      return [...prev, key];
    });
  };

  const addUrl = () => {
    const v = ownUrlInput.trim();
    if (!v) return;
    const normalized = /^https?:\/\//i.test(v) ? v : `https://${v}`;
    if (!ownUrls.includes(normalized)) setOwnUrls((u) => [...u, normalized]);
    setOwnUrlInput('');
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files || !files.length) return;
    for (const file of Array.from(files).slice(0, 6)) {
      try {
        const dataUrl = await readFileAsDataUrl(file);
        const url = await onUploadShot(dataUrl, file.name);
        setOwnShots((prev) => [...prev, url]);
        onNotify(`Added ${file.name}`);
      } catch (err) {
        onNotify(err instanceof Error ? err.message : 'Upload failed', true);
      }
    }
  };

  const submit = async (freeRun = false) => {
    const cleanBrief = brief.trim() || suggestion || 'Modern editorial business website';
    setSubmitting(true);
    try {
      await onStartRun({
        brief: cleanBrief,
        type,
        sources,
        words,
        researchMode,
        picker,
        freeRun,
        ownUrls,
        ownShots,
        rebuild,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const hasOwn = ownUrls.length > 0 || ownShots.length > 0;
  const labels = ['What are you building?', 'Website kind', 'Where to look', 'Style words', 'Before the build'];

  return (
    <div>
      {/* Guided composer header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span
            style={{
              fontFamily: 'Geist Mono, monospace',
              fontSize: 11,
              textTransform: 'uppercase',
              letterSpacing: '0.12em',
              color: 'var(--accent)',
              fontWeight: 600,
            }}
          >
            {tr('Step', uiLang)} {subStep + 1} / 5
          </span>
          <span style={{ fontSize: 12, color: 'var(--muted)' }}>{labels[subStep]}</span>
        </div>
        <div style={{ display: 'flex', gap: 4 }}>
          {labels.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setSubStep(i)}
              aria-label={`Jump to question ${i + 1}`}
              style={{
                width: i === subStep ? 22 : 8,
                height: 6,
                borderRadius: 999,
                border: 'none',
                background: i <= subStep ? 'var(--accent)' : 'var(--line)',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                padding: 0,
              }}
            />
          ))}
        </div>
      </div>

      {/* Sub-step 0: Idea */}
      {subStep === 0 && (
        <div>
          <h1 style={{ fontSize: 'clamp(26px, 3.2vw, 36px)', fontWeight: 600, letterSpacing: '-0.03em', lineHeight: 1.12, margin: '0 0 10px' }}>
            {tr('What are you building?', uiLang)}
          </h1>
          <p style={{ color: 'var(--muted)', fontSize: 14.5, margin: '0 0 20px', maxWidth: 560 }}>
            Describe the business, audience, and feeling in plain words. Website Builder OS sends 6 scouts to find real visual direction before building.
          </p>

          <div
            style={{
              position: 'relative',
              borderRadius: 16,
              border: '1px solid var(--line)',
              background: 'var(--raised)',
              padding: 16,
            }}
          >
            <textarea
              value={brief}
              onChange={(e) => setBrief(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Tab' && !brief.trim() && suggestion) {
                  e.preventDefault();
                  setBrief(suggestion);
                } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  setSubStep(1);
                }
              }}
              rows={4}
              placeholder={suggestion || 'e.g. A warm neighbourhood bakery with morning pre-orders...'}
              style={{
                width: '100%',
                background: 'transparent',
                border: 'none',
                outline: 'none',
                color: 'var(--text)',
                fontSize: 16,
                lineHeight: 1.5,
                resize: 'vertical',
                fontFamily: 'inherit',
              }}
            />
            {!brief.trim() && suggestion && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, paddingTop: 10, borderTop: '1px solid var(--line)', gap: 10, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                  Press <kbd style={{ fontFamily: 'Geist Mono, monospace', fontSize: 11, padding: '1px 6px', borderRadius: 5, border: '1px solid var(--line)' }}>Tab</kbd> to use this example
                </span>
                <button
                  type="button"
                  className="btn-ghost"
                  style={{ fontSize: 12, padding: '4px 10px' }}
                  onClick={() => setBrief(suggestion)}
                >
                  Use example
                </button>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14 }}>
            {IDEA_SUGGESTIONS.slice(1, 5).map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => setBrief(ex)}
                style={{
                  fontSize: 12,
                  color: 'var(--muted)',
                  background: 'var(--surface)',
                  border: '1px solid var(--line)',
                  borderRadius: 999,
                  padding: '6px 12px',
                  cursor: 'pointer',
                  textAlign: 'left',
                  maxWidth: 280,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {ex}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Sub-step 1: Kind */}
      {subStep === 1 && (
        <div>
          <h1 style={{ fontSize: 'clamp(24px, 3vw, 32px)', fontWeight: 600, letterSpacing: '-0.03em', margin: '0 0 8px' }}>
            What kind of website is it?
          </h1>
          <p style={{ color: 'var(--muted)', fontSize: 14, margin: '0 0 20px' }}>
            This shapes the scouts, the brief structure, and the final page flow.
          </p>
          <div className="lv-kinds" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(185px, 1fr))', gap: 12 }}>
            {KINDS.map((k) => {
              const active = type === k.id;
              return (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => setType(k.id)}
                  style={{
                    textAlign: 'left',
                    padding: 14,
                    borderRadius: 14,
                    border: active ? '1.5px solid var(--accent)' : '1px solid var(--line)',
                    background: active ? 'color-mix(in srgb, var(--accent) 9%, var(--surface))' : 'var(--raised)',
                    color: 'var(--text)',
                    cursor: 'pointer',
                    transition: 'all 0.16s ease',
                  }}
                >
                  <div style={{ marginBottom: 10, color: active ? 'var(--accent)' : 'var(--muted)' }}>
                    <KindSketch kind={k.id} />
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 3 }}>{k.label}</div>
                  <div style={{ fontSize: 12, color: 'var(--muted)', lineHeight: 1.4 }}>{k.desc}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Sub-step 2: Sources */}
      {subStep === 2 && (
        <div>
          <h1 style={{ fontSize: 'clamp(24px, 3vw, 32px)', fontWeight: 600, letterSpacing: '-0.03em', margin: '0 0 8px' }}>
            Where should your team look?
          </h1>
          <p style={{ color: 'var(--muted)', fontSize: 14, margin: '0 0 20px' }}>
            Pick one or more sources. Scouts run in parallel across your selection.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12 }}>
            {[
              { id: 'pinterest' as SourceKey, name: 'Pinterest', desc: 'Moodboards, color direction, editorial layouts', badge: 'Ready', icon: <Sparkles size={18} /> },
              { id: 'research' as SourceKey, name: 'Web Research', desc: 'Real websites, studios, and SaaS benchmarks', badge: 'Ready', icon: <Globe size={18} /> },
              { id: 'mobbin' as SourceKey, name: 'Mobbin', desc: 'Mobile & app interface patterns', badge: mobbinConnected ? 'Connected' : 'Optional', icon: <Smartphone size={18} /> },
            ].map((src) => {
              const active = sources.includes(src.id);
              return (
                <button
                  key={src.id}
                  type="button"
                  onClick={() => toggleSource(src.id)}
                  style={{
                    textAlign: 'left',
                    padding: 16,
                    borderRadius: 14,
                    border: active ? '1.5px solid var(--accent)' : '1px solid var(--line)',
                    background: active ? 'color-mix(in srgb, var(--accent) 8%, var(--surface))' : 'var(--raised)',
                    color: 'var(--text)',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <span style={{ color: active ? 'var(--accent)' : 'var(--muted)' }}>{src.icon}</span>
                    <span style={{ fontSize: 11, fontFamily: 'Geist Mono, monospace', color: active ? 'var(--accent)' : 'var(--muted)' }}>{src.badge}</span>
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 4 }}>{src.name}</div>
                  <div style={{ fontSize: 12.5, color: 'var(--muted)', lineHeight: 1.4 }}>{src.desc}</div>
                </button>
              );
            })}
          </div>

          {sources.includes('research') && (
            <div style={{ marginTop: 18, padding: 14, borderRadius: 12, border: '1px solid var(--line)', background: 'var(--raised)' }}>
              <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 8 }}>Research mode</div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {[
                  { id: 'both' as ResearchMode, label: 'Both web & curated' },
                  { id: 'web' as ResearchMode, label: 'Live websites' },
                  { id: 'ai' as ResearchMode, label: 'Art director picks' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setResearchMode(m.id)}
                    className={researchMode === m.id ? 'btn-primary' : 'btn-secondary'}
                    style={{ fontSize: 12.5, padding: '6px 12px' }}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Sub-step 3: Style words */}
      {subStep === 3 && (
        <div>
          <h1 style={{ fontSize: 'clamp(24px, 3vw, 32px)', fontWeight: 600, letterSpacing: '-0.03em', margin: '0 0 8px' }}>
            Any words for the feel? <span style={{ color: 'var(--muted)', fontWeight: 400, fontSize: 18 }}>(optional)</span>
          </h1>
          <p style={{ color: 'var(--muted)', fontSize: 14, margin: '0 0 18px' }}>
            Add adjectives, pacing, or references you love or want to avoid.
          </p>
          <input
            type="text"
            value={words}
            onChange={(e) => setWords(e.target.value)}
            placeholder="e.g. calm, warm paper, sharp serif, no stock gradients"
            style={{
              width: '100%',
              padding: '14px 16px',
              borderRadius: 12,
              border: '1px solid var(--line)',
              background: 'var(--raised)',
              color: 'var(--text)',
              fontSize: 15,
              outline: 'none',
            }}
          />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
            {['editorial', 'warm & tactile', 'dark minimal', 'Swiss grid', 'bold typography', 'calm luxury', 'playful'].map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => setWords((w) => (w ? (w.includes(chip) ? w : `${w}, ${chip}`) : chip))}
                style={{
                  fontSize: 12,
                  padding: '5px 11px',
                  borderRadius: 999,
                  border: '1px solid var(--line)',
                  background: 'var(--surface)',
                  color: 'var(--text)',
                  cursor: 'pointer',
                }}
              >
                + {chip}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Sub-step 4: Before the build */}
      {subStep === 4 && (
        <div>
          <h1 style={{ fontSize: 'clamp(24px, 3vw, 32px)', fontWeight: 600, letterSpacing: '-0.03em', margin: '0 0 8px' }}>
            Before the build
          </h1>
          <p style={{ color: 'var(--muted)', fontSize: 14, margin: '0 0 20px' }}>
            Choose whether Website Builder OS asks a few quick questions after you pick your favourite references, or goes straight to building.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
            <button
              type="button"
              onClick={() => setPicker('ask')}
              style={{
                textAlign: 'left',
                padding: 18,
                borderRadius: 14,
                border: picker === 'ask' ? '1.5px solid var(--accent)' : '1px solid var(--line)',
                background: picker === 'ask' ? 'color-mix(in srgb, var(--accent) 8%, var(--surface))' : 'var(--raised)',
                color: 'var(--text)',
                cursor: 'pointer',
              }}
            >
              <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 4 }}>Ask me questions</div>
              <div style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.45 }}>
                Short guided Q&amp;A about your picked designs, then a full creative brief before building.
              </div>
            </button>
            <button
              type="button"
              onClick={() => setPicker('proceed')}
              style={{
                textAlign: 'left',
                padding: 18,
                borderRadius: 14,
                border: picker === 'proceed' ? '1.5px solid var(--accent)' : '1px solid var(--line)',
                background: picker === 'proceed' ? 'color-mix(in srgb, var(--accent) 8%, var(--surface))' : 'var(--raised)',
                color: 'var(--text)',
                cursor: 'pointer',
              }}
            >
              <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 4 }}>Just proceed</div>
              <div style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.45 }}>
                Skip questions and move straight from your picked designs to the build screen.
              </div>
            </button>
          </div>
        </div>
      )}

      {/* Expandable own references */}
      <div style={{ marginTop: 20, border: '1px solid var(--line)', borderRadius: 14, overflow: 'hidden', background: 'var(--raised)' }}>
        <button
          type="button"
          onClick={() => setOwnOpen((v) => !v)}
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '12px 16px',
            background: 'transparent',
            border: 'none',
            color: 'var(--text)',
            fontSize: 13,
            fontWeight: 550,
            cursor: 'pointer',
          }}
        >
          <span>Already have something in mind? {hasOwn ? `(${ownUrls.length + ownShots.length} added)` : ''}</span>
          {ownOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>

        {ownOpen && (
          <div style={{ padding: '0 16px 16px', borderTop: '1px solid var(--line)', paddingTop: 14 }}>
            <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
              <input
                type="url"
                value={ownUrlInput}
                onChange={(e) => setOwnUrlInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addUrl())}
                placeholder="Paste a website URL you admire..."
                style={{
                  flex: 1,
                  padding: '9px 12px',
                  borderRadius: 10,
                  border: '1px solid var(--line)',
                  background: 'var(--surface)',
                  color: 'var(--text)',
                  fontSize: 13,
                }}
              />
              <button type="button" className="btn-secondary" onClick={addUrl} style={{ padding: '8px 12px', fontSize: 13 }}>
                <Plus size={15} /> Add
              </button>
            </div>
            {ownUrls.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                {ownUrls.map((u) => (
                  <span key={u} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, padding: '4px 10px', borderRadius: 999, background: 'var(--surface)', border: '1px solid var(--line)' }}>
                    {u.replace(/^https?:\/\//, '').slice(0, 32)}
                    <button type="button" onClick={() => setOwnUrls((l) => l.filter((x) => x !== u))} style={{ background: 'none', border: 'none', color: 'var(--muted)', cursor: 'pointer', padding: 0 }}>
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            )}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => handleFiles(e.target.files)} />
              <button type="button" className="btn-secondary" style={{ fontSize: 12.5, padding: '7px 12px' }} onClick={() => fileRef.current?.click()}>
                <Upload size={14} /> Upload screenshots
              </button>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: 'var(--muted)', cursor: 'pointer' }}>
                <input type="checkbox" checked={rebuild} onChange={(e) => setRebuild(e.target.checked)} />
                This is a rebuild of an existing site
              </label>
            </div>
            {ownShots.length > 0 && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
                {ownShots.map((s) => (
                  <div key={s} style={{ position: 'relative', width: 72, height: 52, borderRadius: 8, overflow: 'hidden', border: '1px solid var(--line)' }}>
                    <img src={s} alt="Uploaded reference" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    <button
                      type="button"
                      onClick={() => setOwnShots((l) => l.filter((x) => x !== s))}
                      style={{ position: 'absolute', top: 2, right: 2, width: 16, height: 16, borderRadius: '50%', background: 'rgba(0,0,0,0.75)', color: '#fff', border: 'none', cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                    >
                      <X size={10} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Navigation / Start Controls */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 22, gap: 12, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: 8 }}>
          {subStep > 0 && (
            <button type="button" className="btn-secondary" onClick={() => setSubStep((s) => s - 1)}>
              <ArrowLeft size={15} /> Back
            </button>
          )}
          <button
            type="button"
            className="btn-ghost"
            disabled={submitting}
            onClick={() => submit(true)}
            style={{ fontSize: 13 }}
          >
            Let the builder design it
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          {subStep < 4 ? (
            <button type="button" className="btn-primary" onClick={() => setSubStep((s) => s + 1)}>
              Continue <ArrowRight size={15} />
            </button>
          ) : (
            <button type="button" className="btn-primary" disabled={submitting} onClick={() => submit(false)}>
              {submitting ? <span className="lv-spin-inline" /> : <Search size={15} />}
              {hasOwn ? 'Continue with my references' : 'Start the search'}
            </button>
          )}
        </div>
      </div>

      {/* Recent searches strip */}
      {recentRuns.length > 0 && (
        <div style={{ marginTop: 28, paddingTop: 20, borderTop: '1px solid var(--line)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              Recent searches
            </span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10 }}>
            {recentRuns.slice(0, 4).map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => onOpenRun(r)}
                style={{
                  textAlign: 'left',
                  padding: '12px 14px',
                  borderRadius: 12,
                  border: '1px solid var(--line)',
                  background: 'var(--raised)',
                  color: 'var(--text)',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div style={{ fontSize: 13.5, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {r.name || r.brief.slice(0, 32)}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11.5, color: 'var(--muted)', fontFamily: 'Geist Mono, monospace' }}>
                  <Clock size={12} />
                  <span>{relTime(r.updatedAt)}</span>
                  <span>· {r.stage}/7</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
