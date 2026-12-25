import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  RotateCcw,
  Trash2,
  Copy,
  Upload,
  Sparkles,
  Hammer,
  Check,
  Monitor,
  Tablet,
  Smartphone,
  Columns2,
  Send,
  Mail,
} from 'lucide-react';
import { api, readFileAsDataUrl, relTime } from '../lib/api';
import { LiveSiteFrame } from './LiveSiteFrame';
import type {
  DesignQuestion,
  Find,
  PaletteId,
  SettingsState,
  ThemeMode,
  TrashItem,
  UiLang,
  WebsiteBuild,
} from '../types';

const Backdrop: React.FC<{ onClose: () => void; children: React.ReactNode; wide?: boolean; full?: boolean }> = ({
  onClose,
  children,
  wide,
  full,
}) => (
  <div
    onClick={onClose}
    style={{
      position: 'fixed',
      inset: 0,
      zIndex: 140,
      background: 'rgba(6,8,12,0.72)',
      backdropFilter: 'blur(6px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: full ? 12 : 18,
    }}
  >
    <div
      onClick={(e) => e.stopPropagation()}
      style={{
        width: '100%',
        maxWidth: full ? '96vw' : wide ? 780 : 520,
        height: full ? '92vh' : 'auto',
        maxHeight: full ? '92vh' : '88vh',
        overflowY: full ? 'hidden' : 'auto',
        borderRadius: 20,
        border: '1px solid var(--line)',
        background: 'var(--surface)',
        color: 'var(--text)',
        boxShadow: '0 24px 70px rgba(0,0,0,0.45)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {children}
    </div>
  </div>
);

const PALETTES: { id: PaletteId; name: string; desc: string; swatch: string }[] = [
  { id: 'original', name: 'Charcoal', desc: 'Deep graphite studio', swatch: '#17181B' },
  { id: 'midnight', name: 'Midnight', desc: 'Calm navy ink', swatch: '#151F2C' },
  { id: 'glass', name: 'Aurora Glass', desc: 'Frosted indigo glow', swatch: 'linear-gradient(135deg,#1d2e50,#3d2b63)' },
  { id: 'clear', name: 'Clear Glass', desc: 'Translucent curved slate', swatch: 'linear-gradient(135deg,#24323b,#44323d)' },
  { id: 'nexora', name: 'NEXORA', desc: 'Warm cream & charcoal', swatch: 'linear-gradient(135deg,#f1ebe1 50%,#1f1c19 50%)' },
];

const UI_LANGS: { id: UiLang; label: string }[] = [
  { id: 'en', label: 'English' },
  { id: 'fr', label: 'Français' },
  { id: 'es', label: 'Español' },
  { id: 'de', label: 'Deutsch' },
  { id: 'pt', label: 'Português' },
  { id: 'it', label: 'Italiano' },
];

export const SettingsModal: React.FC<{
  settings: SettingsState;
  onChange: (patch: Partial<SettingsState>) => void;
  onClose: () => void;
}> = ({ settings, onChange, onClose }) => (
  <Backdrop onClose={onClose} wide>
    <div style={{ padding: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
        <h2 style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>Settings &amp; Appearance</h2>
        <button type="button" className="btn-ghost" style={{ padding: 6 }} onClick={onClose}><X size={18} /></button>
      </div>

      <div style={{ marginBottom: 20 }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>Theme</div>
        <div style={{ display: 'flex', gap: 8 }}>
          {(['dark', 'light'] as ThemeMode[]).map((t) => (
            <button
              key={t}
              type="button"
              className={settings.theme === t ? 'btn-primary' : 'btn-secondary'}
              onClick={() => onChange({ theme: t })}
              style={{ textTransform: 'capitalize', flex: 1, justifyContent: 'center' }}
            >
              {t} mode
            </button>
          ))}
        </div>
      </div>

      <div style={{ marginBottom: 20 }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>Mood palette</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(135px, 1fr))', gap: 10 }}>
          {PALETTES.map((p) => {
            const active = settings.palette === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onChange({ palette: p.id, ...(p.id === 'nexora' ? { theme: 'light' } : { theme: 'dark' }) })}
                style={{
                  textAlign: 'left',
                  padding: 10,
                  borderRadius: 12,
                  border: active ? '1.5px solid var(--accent)' : '1px solid var(--line)',
                  background: 'var(--raised)',
                  color: 'var(--text)',
                  cursor: 'pointer',
                }}
              >
                <div style={{ height: 34, borderRadius: 8, background: p.swatch, marginBottom: 8, border: '1px solid rgba(255,255,255,0.12)' }} />
                <div style={{ fontSize: 13, fontWeight: 600, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>{p.name}</span>
                  {active && <Check size={13} color="var(--accent)" />}
                </div>
                <div style={{ fontSize: 11, color: 'var(--muted)' }}>{p.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      <div style={{ marginBottom: 20 }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>Interface language</div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {UI_LANGS.map((l) => (
            <button
              key={l.id}
              type="button"
              className={settings.uiLang === l.id ? 'btn-primary' : 'btn-secondary'}
              style={{ fontSize: 12.5, padding: '6px 12px' }}
              onClick={() => onChange({ uiLang: l.id })}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>

      <div style={{ padding: 14, borderRadius: 12, background: 'var(--raised)', border: '1px solid var(--line)', fontSize: 12.5, color: 'var(--muted)' }}>
        <strong style={{ color: 'var(--text)' }}>Builder AI Engine:</strong> {settings.model || 'gemini-helium'} · Managed server-side.
      </div>
    </div>
  </Backdrop>
);

export const HelpModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <Backdrop onClose={onClose}>
    <div style={{ padding: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <h2 style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>How Website Builder OS works</h2>
        <button type="button" className="btn-ghost" style={{ padding: 6 }} onClick={onClose}><X size={18} /></button>
      </div>
      <ol style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 10, fontSize: 14, lineHeight: 1.5, color: 'var(--text)' }}>
        <li><strong>Your idea:</strong> Describe what you are making, choose the site kind, and select research sources.</li>
        <li><strong>The search:</strong> Six scouts gather varied references and the judge surfaces the strongest five.</li>
        <li><strong>Pick your designs:</strong> Love 1 to 5 designs that capture the structure and feel you want.</li>
        <li><strong>Questions &amp; brief:</strong> Answer quick choices (or skip) to produce an editable creative brief.</li>
        <li><strong>Build &amp; revise:</strong> Generate a complete responsive website, compare it live next to your picks, request revisions, download the zip, or publish a link.</li>
      </ol>
      <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid var(--line)', fontSize: 12.5, color: 'var(--muted)' }}>
        Shortcut: Press <kbd style={{ fontFamily: 'Geist Mono, monospace', padding: '1px 6px', borderRadius: 5, border: '1px solid var(--line)' }}>⌘K</kbd> to start a new search anytime.
      </div>
    </div>
  </Backdrop>
);

export const LightboxModal: React.FC<{
  finds: Find[];
  current: Find;
  onSelect: (f: Find) => void;
  onClose: () => void;
}> = ({ finds, current, onSelect, onClose }) => {
  const idx = finds.findIndex((f) => f.id === current.id);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && idx >= 0 && idx < finds.length - 1) onSelect(finds[idx + 1]);
      if (e.key === 'ArrowLeft' && idx > 0) onSelect(finds[idx - 1]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [idx, finds, onSelect, onClose]);

  return (
    <Backdrop onClose={onClose} wide>
      <div style={{ padding: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 10 }}>
          <div style={{ minWidth: 0 }}>
            <h3 style={{ fontSize: 16, fontWeight: 600, margin: 0 }}>{current.title}</h3>
            <div style={{ fontSize: 12, color: 'var(--muted)', fontFamily: 'Geist Mono, monospace' }}>{current.domain || current.source}</div>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            {current.url && (
              <a href={current.url} target="_blank" rel="noopener noreferrer" className="btn-secondary" style={{ fontSize: 12, padding: '6px 10px', textDecoration: 'none' }}>
                <ExternalLink size={13} /> Source
              </a>
            )}
            <button type="button" className="btn-ghost" style={{ padding: 6 }} onClick={onClose}><X size={18} /></button>
          </div>
        </div>
        <div style={{ position: 'relative', borderRadius: 12, overflow: 'hidden', background: '#0e1014', aspectRatio: '4 / 3' }}>
          <img src={current.img} alt={current.title} referrerPolicy="no-referrer" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
          {idx > 0 && (
            <button
              type="button"
              onClick={() => onSelect(finds[idx - 1])}
              style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', width: 38, height: 38, borderRadius: '50%', border: '1px solid rgba(255,255,255,0.2)', background: 'rgba(0,0,0,0.6)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
            >
              <ChevronLeft size={18} />
            </button>
          )}
          {idx >= 0 && idx < finds.length - 1 && (
            <button
              type="button"
              onClick={() => onSelect(finds[idx + 1])}
              style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', width: 38, height: 38, borderRadius: '50%', border: '1px solid rgba(255,255,255,0.2)', background: 'rgba(0,0,0,0.6)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
            >
              <ChevronRight size={18} />
            </button>
          )}
        </div>
        {(current.take || current.special) && (
          <p style={{ fontSize: 13.5, color: 'var(--muted)', margin: '12px 0 0', lineHeight: 1.5 }}>{current.take || current.special}</p>
        )}
      </div>
    </Backdrop>
  );
};

export const QuestionRefModal: React.FC<{ question: DesignQuestion; onClose: () => void }> = ({ question, onClose }) => (
  <Backdrop onClose={onClose} wide>
    <div style={{ padding: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 12 }}>
        <div>
          <div style={{ fontSize: 11, fontFamily: 'Geist Mono, monospace', color: 'var(--accent)', fontWeight: 600 }}>REFERENCE FOR THIS QUESTION</div>
          <h3 style={{ fontSize: 16, fontWeight: 600, margin: '4px 0 0' }}>{question.refTitle || question.text}</h3>
        </div>
        <button type="button" className="btn-ghost" style={{ padding: 6 }} onClick={onClose}><X size={18} /></button>
      </div>
      {question.refImg && <img src={question.refImg} alt={question.refTitle || 'Reference'} style={{ width: '100%', borderRadius: 12, border: '1px solid var(--line)' }} />}
      <p style={{ fontSize: 13.5, color: 'var(--muted)', margin: '12px 0 0' }}>{question.text}</p>
    </div>
  </Backdrop>
);

export const FindMoreModal: React.FC<{
  onSearch: (note: string) => void;
  onClose: () => void;
}> = ({ onSearch, onClose }) => {
  const [note, setNote] = useState('');
  return (
    <Backdrop onClose={onClose}>
      <div style={{ padding: 24 }}>
        <h2 style={{ fontSize: 19, fontWeight: 600, margin: '0 0 6px' }}>Find more designs</h2>
        <p style={{ fontSize: 13.5, color: 'var(--muted)', margin: '0 0 14px' }}>Optionally steer the next round of scouts with a new angle.</p>
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g. warmer photography, bolder serif headings, minimal grid..."
          style={{ width: '100%', padding: '11px 13px', borderRadius: 11, border: '1px solid var(--line)', background: 'var(--raised)', color: 'var(--text)', fontSize: 13.5 }}
        />
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="btn-primary" onClick={() => { onSearch(note); onClose(); }}>Search again</button>
        </div>
      </div>
    </Backdrop>
  );
};

export const RebuildModal: React.FC<{
  build: WebsiteBuild;
  onSubmit: (mode: 'changes' | 'motion' | 'c21', notes: string) => void;
  onClose: () => void;
}> = ({ build, onSubmit, onClose }) => {
  const [mode, setMode] = useState<'changes' | 'motion' | 'c21'>('changes');
  const [notes, setNotes] = useState('');
  return (
    <Backdrop onClose={onClose}>
      <div style={{ padding: 24 }}>
        <h2 style={{ fontSize: 19, fontWeight: 600, margin: '0 0 6px' }}>Revise {build.name}</h2>
        <p style={{ fontSize: 13, color: 'var(--muted)', margin: '0 0 16px' }}>Creates a new revision next to {build.label} so you can compare anytime.</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
          {[
            { id: 'changes' as const, title: 'Make my changes', desc: 'Describe edits to copy, layout, sections, or tone.' },
            { id: 'motion' as const, title: 'Add motion', desc: 'Introduce tactile scroll reveals and smooth hover transitions.' },
            { id: 'c21' as const, title: 'Upgrade interactive components', desc: 'Sharper tabs, cards, accordions, and pricing/booking controls.' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setMode(opt.id)}
              style={{
                textAlign: 'left',
                padding: 12,
                borderRadius: 12,
                border: mode === opt.id ? '1.5px solid var(--accent)' : '1px solid var(--line)',
                background: mode === opt.id ? 'color-mix(in srgb, var(--accent) 10%, var(--surface))' : 'var(--raised)',
                color: 'var(--text)',
                cursor: 'pointer',
              }}
            >
              <div style={{ fontSize: 13.5, fontWeight: 600 }}>{opt.title}</div>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>{opt.desc}</div>
            </button>
          ))}
        </div>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          placeholder={mode === 'changes' ? 'e.g. Make the headline punchier and add a 3-tier pricing table...' : 'Any extra notes (optional)...'}
          style={{ width: '100%', padding: 11, borderRadius: 11, border: '1px solid var(--line)', background: 'var(--raised)', color: 'var(--text)', fontSize: 13 }}
        />
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="btn-primary" onClick={() => { onSubmit(mode, notes); onClose(); }}>
            <Hammer size={14} /> Build revision
          </button>
        </div>
      </div>
    </Backdrop>
  );
};

export const SuggestionsModal: React.FC<{
  build: WebsiteBuild;
  onRefresh: () => Promise<void>;
  onApply: (text: string) => void;
  onClose: () => void;
}> = ({ build, onRefresh, onApply, onClose }) => {
  const [loading, setLoading] = useState(false);
  return (
    <Backdrop onClose={onClose} wide>
      <div style={{ padding: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div>
            <h2 style={{ fontSize: 19, fontWeight: 600, margin: 0 }}>Design review suggestions</h2>
            <p style={{ fontSize: 12.5, color: 'var(--muted)', margin: '2px 0 0' }}>{build.name} · {build.label}</p>
          </div>
          <button
            type="button"
            className="btn-secondary"
            style={{ fontSize: 12 }}
            disabled={loading}
            onClick={async () => {
              setLoading(true);
              try { await onRefresh(); } finally { setLoading(false); }
            }}
          >
            {loading ? <span className="lv-spin-inline" /> : <RotateCcw size={13} />} Refresh review
          </button>
        </div>
        {(!build.suggestions || build.suggestions.length === 0) ? (
          <p style={{ color: 'var(--muted)', fontSize: 13.5 }}>No suggestions yet. Click Refresh review to run the design director check.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {build.suggestions.map((s) => (
              <div key={s.id} style={{ padding: 14, borderRadius: 12, border: '1px solid var(--line)', background: 'var(--raised)', display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: 11, fontFamily: 'Geist Mono, monospace', color: 'var(--accent)', fontWeight: 600, marginBottom: 3 }}>{s.from}</div>
                  <div style={{ fontSize: 13.5, lineHeight: 1.45 }}>{s.text}</div>
                </div>
                <button type="button" className="btn-primary" style={{ fontSize: 12, padding: '6px 12px', flexShrink: 0 }} onClick={() => { onApply(s.text); onClose(); }}>
                  Apply
                </button>
              </div>
            ))}
          </div>
        )}
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
          <button type="button" className="btn-secondary" onClick={onClose}>Close</button>
        </div>
      </div>
    </Backdrop>
  );
};

export const OwnPhotosModal: React.FC<{
  build: WebsiteBuild;
  onUpload: (dataUrl: string, name: string) => Promise<string>;
  onRebuildWithPhotos: (photos: string[]) => void;
  onClose: () => void;
  onNotify: (msg: string, error?: boolean) => void;
}> = ({ build, onUpload, onRebuildWithPhotos, onClose, onNotify }) => {
  const [photos, setPhotos] = useState<string[]>(build.ownPhotos || []);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFiles = async (files: FileList | null) => {
    if (!files) return;
    for (const file of Array.from(files).slice(0, 6)) {
      try {
        const d = await readFileAsDataUrl(file);
        const u = await onUpload(d, file.name);
        setPhotos((p) => [...p, u]);
      } catch (err) {
        onNotify(err instanceof Error ? err.message : 'Upload failed', true);
      }
    }
  };

  return (
    <Backdrop onClose={onClose}>
      <div style={{ padding: 24 }}>
        <h2 style={{ fontSize: 19, fontWeight: 600, margin: '0 0 6px' }}>Add your photos</h2>
        <p style={{ fontSize: 13, color: 'var(--muted)', margin: '0 0 14px' }}>Upload images and rebuild {build.name} with them placed naturally across the layout.</p>
        <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => handleFiles(e.target.files)} />
        <button type="button" className="btn-secondary" onClick={() => fileRef.current?.click()}><Upload size={14} /> Choose photos</button>
        {photos.length > 0 && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14 }}>
            {photos.map((u) => (
              <div key={u} style={{ position: 'relative', width: 76, height: 56, borderRadius: 8, overflow: 'hidden', border: '1px solid var(--line)' }}>
                <img src={u} alt="Photo" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                <button type="button" onClick={() => setPhotos((l) => l.filter((x) => x !== u))} style={{ position: 'absolute', top: 2, right: 2, width: 16, height: 16, borderRadius: '50%', background: 'rgba(0,0,0,0.75)', color: '#fff', border: 'none', cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><X size={10} /></button>
              </div>
            ))}
          </div>
        )}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 20 }}>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="btn-primary" disabled={photos.length === 0} onClick={() => { onRebuildWithPhotos(photos); onClose(); }}>
            Rebuild with photos
          </button>
        </div>
      </div>
    </Backdrop>
  );
};

export const EmailModal: React.FC<{
  build: WebsiteBuild;
  onSavedClient?: (client: import('../types').ClientRecord) => void;
  onClose: () => void;
  onNotify: (msg: string, error?: boolean) => void;
}> = ({ build, onSavedClient, onClose, onNotify }) => {
  const [recipientName, setRecipientName] = useState(build.clientName || '');
  const [price, setPrice] = useState('');
  const [currency, setCurrency] = useState('£');
  const [cadence, setCadence] = useState('one-off');
  const [note, setNote] = useState('');
  const [draft, setDraft] = useState<{ subject: string; body: string; saved?: boolean } | null>(null);
  const [loading, setLoading] = useState(false);

  const link = build.netlifyUrl || `${window.location.origin}${build.previewUrl}`;

  const generate = async () => {
    setLoading(true);
    try {
      const res = await api.writeEmail({ buildId: build.id, recipientName, price, currency, cadence, note, link, saveToClientId: build.clientId });
      setDraft({ subject: res.subject, body: res.body, saved: Boolean(res.savedClient) });
      if (res.savedClient && onSavedClient) {
        onSavedClient(res.savedClient);
        onNotify(`Draft saved to ${res.savedClient.name}`);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not write email', true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Backdrop onClose={onClose} wide>
      <div style={{ padding: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h2 style={{ fontSize: 19, fontWeight: 600, margin: 0 }}>Send website to client</h2>
          <button type="button" className="btn-ghost" style={{ padding: 6 }} onClick={onClose}><X size={18} /></button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginBottom: 12 }}>
          <input type="text" value={recipientName} onChange={(e) => setRecipientName(e.target.value)} placeholder="Recipient name" style={{ padding: '9px 11px', borderRadius: 10, border: '1px solid var(--line)', background: 'var(--raised)', color: 'var(--text)', fontSize: 13 }} />
          <input type="text" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Price (optional)" style={{ padding: '9px 11px', borderRadius: 10, border: '1px solid var(--line)', background: 'var(--raised)', color: 'var(--text)', fontSize: 13 }} />
          <select value={currency} onChange={(e) => setCurrency(e.target.value)} style={{ padding: '9px 11px', borderRadius: 10, border: '1px solid var(--line)', background: 'var(--raised)', color: 'var(--text)', fontSize: 13 }}>
            <option value="£">GBP (£)</option>
            <option value="$">USD ($)</option>
            <option value="€">EUR (€)</option>
          </select>
          <select value={cadence} onChange={(e) => setCadence(e.target.value)} style={{ padding: '9px 11px', borderRadius: 10, border: '1px solid var(--line)', background: 'var(--raised)', color: 'var(--text)', fontSize: 13 }}>
            <option value="one-off">One-off</option>
            <option value="per month">Monthly</option>
          </select>
        </div>
        <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional personal note..." style={{ width: '100%', padding: '9px 11px', borderRadius: 10, border: '1px solid var(--line)', background: 'var(--raised)', color: 'var(--text)', fontSize: 13, marginBottom: 12 }} />
        <button type="button" className="btn-primary" disabled={loading} onClick={generate}>
          {loading ? <span className="lv-spin-inline" /> : <Sparkles size={14} />} Write friendly email
        </button>

        {draft && (
          <div style={{ marginTop: 16, padding: 14, borderRadius: 12, border: '1px solid var(--line)', background: 'var(--raised)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, gap: 8, flexWrap: 'wrap' }}>
              <div>
                <strong style={{ fontSize: 13.5 }}>Subject: {draft.subject}</strong>
                {draft.saved && <div style={{ fontSize: 11, color: '#1F9D55', marginTop: 2 }}>Saved to client record</div>}
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <a
                  href={`mailto:?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(draft.body)}`}
                  className="btn-secondary"
                  style={{ fontSize: 12, padding: '5px 10px', textDecoration: 'none' }}
                >
                  <Mail size={12} /> Open mail
                </a>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ fontSize: 12, padding: '5px 10px' }}
                  onClick={async () => {
                    await navigator.clipboard.writeText(`Subject: ${draft.subject}\n\n${draft.body}`);
                    onNotify('Email copied');
                  }}
                >
                  <Copy size={12} /> Copy email
                </button>
              </div>
            </div>
            <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: 13.5, lineHeight: 1.55, margin: 0 }}>{draft.body}</pre>
          </div>
        )}
      </div>
    </Backdrop>
  );
};

export const TrashModal: React.FC<{
  onChanged: () => void;
  onClose: () => void;
  onNotify: (msg: string, error?: boolean) => void;
}> = ({ onChanged, onClose, onNotify }) => {
  const [data, setData] = useState<{ runs: TrashItem[]; websites: TrashItem[] }>({ runs: [], websites: [] });
  const load = () => api.listTrash().then(setData).catch(() => {});
  useEffect(() => { load(); }, []);

  const restore = async (kind: 'run' | 'website', id: string) => {
    const res = await api.restoreTrash(kind, id);
    setData(res.trash);
    onChanged();
    onNotify('Restored from trash');
  };

  const destroy = async (kind: 'run' | 'website', id: string) => {
    const res = await api.deleteTrashForever(kind, id);
    setData(res.trash);
    onChanged();
    onNotify('Deleted forever');
  };

  const all = [...data.runs, ...data.websites];

  return (
    <Backdrop onClose={onClose} wide>
      <div style={{ padding: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div>
            <h2 style={{ fontSize: 19, fontWeight: 600, margin: 0 }}>Recently deleted</h2>
            <p style={{ fontSize: 12.5, color: 'var(--muted)', margin: '2px 0 0' }}>Items stay recoverable for 30 days.</p>
          </div>
          <button type="button" className="btn-ghost" style={{ padding: 6 }} onClick={onClose}><X size={18} /></button>
        </div>

        {all.length === 0 ? (
          <p style={{ color: 'var(--muted)', fontSize: 13.5, padding: '24px 0', textAlign: 'center' }}>Trash is empty.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {all.map((item) => (
              <div key={`${item.kind}-${item.id}`} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '10px 14px', borderRadius: 12, border: '1px solid var(--line)', background: 'var(--raised)' }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 600 }}>{item.title}</div>
                  <div style={{ fontSize: 11.5, color: 'var(--muted)', fontFamily: 'Geist Mono, monospace' }}>
                    {item.kind} · deleted {relTime(item.deletedAt)}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                  <button type="button" className="btn-secondary" style={{ fontSize: 12, padding: '5px 10px' }} onClick={() => restore(item.kind, item.id)}>
                    <RotateCcw size={12} /> Restore
                  </button>
                  <button type="button" className="btn-ghost" style={{ fontSize: 12, padding: '5px 9px', color: '#DC2626' }} onClick={() => destroy(item.kind, item.id)}>
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Backdrop>
  );
};

export const WatchSplitModal: React.FC<{
  build: WebsiteBuild;
  allVersions: WebsiteBuild[];
  onQuickEdit: (target: WebsiteBuild, mode: 'changes' | 'motion' | 'c21', notes: string) => Promise<void>;
  onSelectBuild: (b: WebsiteBuild) => void;
  onClose: () => void;
}> = ({ build, allVersions, onQuickEdit, onSelectBuild, onClose }) => {
  const [device, setDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [viewMode, setViewMode] = useState<'picks' | 'diff'>('picks');
  const [editPrompt, setEditPrompt] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const versions = allVersions
    .filter((v) => v.status === 'ready')
    .sort((a, b) => b.ver - a.ver);
  const buildingVersion = allVersions.find((v) => v.status === 'building');

  const [leftId, setLeftId] = useState<string>(() => (versions[1] ? versions[1].id : build.id));
  const [rightId, setRightId] = useState<string>(build.id);

  useEffect(() => {
    setRightId(build.id);
    const other = versions.find((v) => v.id !== build.id);
    if (other && leftId === build.id) setLeftId(other.id);
  }, [build.id, versions.length]);

  const leftBuild = versions.find((v) => v.id === leftId) || build;
  const rightBuild = versions.find((v) => v.id === rightId) || build;

  const submitEdit = async (mode: 'changes' | 'motion' | 'c21', noteText: string) => {
    const clean = noteText.trim();
    if (mode === 'changes' && !clean) return;
    setSubmitting(true);
    try {
      await onQuickEdit(build, mode, clean || mode);
      setEditPrompt('');
    } finally {
      setSubmitting(false);
    }
  };

  const frameWidth = device === 'mobile' ? 390 : device === 'tablet' ? 768 : '100%';

  return (
    <Backdrop onClose={onClose} full>
      {/* Top toolbar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 16px', borderBottom: '1px solid var(--line)', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <strong style={{ fontSize: 15, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{build.name}</strong>
          {versions.length > 1 && viewMode === 'picks' ? (
            <select
              value={build.id}
              onChange={(e) => {
                const next = versions.find((v) => v.id === e.target.value);
                if (next) onSelectBuild(next);
              }}
              style={{ fontSize: 12, fontFamily: 'Geist Mono, monospace', padding: '4px 9px', borderRadius: 999, border: '1px solid var(--line)', background: 'var(--raised)', color: 'var(--text)' }}
            >
              {versions.map((v) => (
                <option key={v.id} value={v.id}>{v.label} (v{v.ver})</option>
              ))}
            </select>
          ) : (
            <span style={{ fontSize: 12, fontFamily: 'Geist Mono, monospace', color: 'var(--muted)' }}>{build.label}</span>
          )}
          {buildingVersion && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: 'var(--accent)', fontFamily: 'Geist Mono, monospace' }}>
              <span className="lv-spin-inline" style={{ width: 12, height: 12 }} />
              Building {buildingVersion.label}...
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          {/* Mode toggle */}
          {versions.length > 1 && (
            <button
              type="button"
              className={viewMode === 'diff' ? 'btn-primary' : 'btn-secondary'}
              style={{ fontSize: 12, padding: '6px 11px' }}
              onClick={() => setViewMode((m) => (m === 'diff' ? 'picks' : 'diff'))}
            >
              <Columns2 size={13} /> {viewMode === 'diff' ? 'Exit compare' : `Compare versions (${versions.length})`}
            </button>
          )}

          {viewMode === 'picks' && (
            <div style={{ display: 'inline-flex', gap: 2, padding: 2, borderRadius: 999, border: '1px solid var(--line)', background: 'var(--raised)' }}>
              <button type="button" className={device === 'desktop' ? 'btn-primary' : 'btn-ghost'} style={{ padding: '5px 8px' }} onClick={() => setDevice('desktop')} aria-label="Desktop view">
                <Monitor size={13} />
              </button>
              <button type="button" className={device === 'tablet' ? 'btn-primary' : 'btn-ghost'} style={{ padding: '5px 8px' }} onClick={() => setDevice('tablet')} aria-label="Tablet view">
                <Tablet size={13} />
              </button>
              <button type="button" className={device === 'mobile' ? 'btn-primary' : 'btn-ghost'} style={{ padding: '5px 8px' }} onClick={() => setDevice('mobile')} aria-label="Mobile view">
                <Smartphone size={13} />
              </button>
            </div>
          )}

          <a href={build.previewUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary" style={{ fontSize: 12, padding: '6px 11px', textDecoration: 'none' }}>
            <ExternalLink size={13} /> Open tab
          </a>
          <button type="button" className="btn-ghost" style={{ padding: 6 }} onClick={onClose}><X size={18} /></button>
        </div>
      </div>

      {/* Main viewport */}
      {viewMode === 'diff' && versions.length > 1 ? (
        <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr', minHeight: 0, gap: 1, background: 'var(--line)' }} className="max-[860px]:grid-cols-1">
          {[
            { label: 'Before', sel: leftId, setSel: setLeftId, item: leftBuild },
            { label: 'After', sel: rightId, setSel: setRightId, item: rightBuild },
          ].map((pane) => (
            <div key={pane.label} style={{ display: 'flex', flexDirection: 'column', minHeight: 0, background: 'var(--bg)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '7px 12px', borderBottom: '1px solid var(--line)', background: 'var(--surface)', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 10.5, fontFamily: 'Geist Mono, monospace', textTransform: 'uppercase', color: pane.label === 'After' ? 'var(--accent)' : 'var(--muted)', fontWeight: 700 }}>
                    {pane.label}
                  </span>
                  <select
                    value={pane.sel}
                    onChange={(e) => pane.setSel(e.target.value)}
                    style={{ fontSize: 12, padding: '3px 8px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--raised)', color: 'var(--text)' }}
                  >
                    {versions.map((v) => (
                      <option key={v.id} value={v.id}>{v.label} (v{v.ver})</option>
                    ))}
                  </select>
                </div>
                <span style={{ fontSize: 11, color: 'var(--muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {pane.item.revisionReason || relTime(pane.item.startedAt)}
                </span>
              </div>
              <div style={{ flex: 1, minHeight: 0, position: 'relative' }}>
                <LiveSiteFrame
                  src={pane.item.previewUrl}
                  title={`${pane.label}: ${pane.item.label}`}
                  interactive
                  fitHeight
                />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div style={{ flex: 1, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 250px', minHeight: 0 }} className="max-[860px]:grid-cols-1">
          <div style={{ background: '#0e1014', display: 'flex', justifyContent: 'center', alignItems: 'stretch', padding: device !== 'desktop' ? 16 : 0, overflow: 'hidden' }}>
            {device === 'desktop' ? (
              <LiveSiteFrame
                src={build.previewUrl}
                title={`Preview of ${build.name}`}
                interactive
                fitHeight
              />
            ) : (
              <iframe
                src={build.previewUrl}
                title={`Preview of ${build.name}`}
                style={{
                  width: frameWidth,
                  maxWidth: '100%',
                  height: '100%',
                  border: '1px solid var(--line)',
                  borderRadius: 16,
                  background: '#fff',
                  transition: 'width 0.2s ease',
                }}
              />
            )}
          </div>
          <aside style={{ borderLeft: '1px solid var(--line)', padding: 14, overflowY: 'auto', background: 'var(--surface)' }} className="max-[860px]:hidden">
            {build.stitchScreenshotUrl && (
              <div style={{ marginBottom: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    Stitch original
                  </span>
                  <a
                    href={build.stitchScreenshotUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ fontSize: 11, color: 'var(--muted)', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                  >
                    Open <ExternalLink size={10} />
                  </a>
                </div>
                <div style={{ borderRadius: 10, overflow: 'hidden', border: '1px solid color-mix(in srgb, var(--accent) 45%, var(--line))', background: '#0e1014' }}>
                  <img
                    src={build.stitchScreenshotUrl}
                    alt={`Google Stitch original screen for ${build.name}`}
                    style={{ width: '100%', height: 'auto', maxHeight: 220, objectFit: 'cover', objectPosition: 'top', display: 'block' }}
                  />
                </div>
              </div>
            )}
            <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>
              Ranked picks ({build.picks.length})
            </div>
            {build.picks.length === 0 ? (
              <p style={{ fontSize: 12.5, color: 'var(--muted)' }}>Built with fresh art direction.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {build.picks.map((p, idx) => (
                  <div key={p.id} style={{ borderRadius: 10, overflow: 'hidden', border: idx === 0 ? '1.5px solid var(--accent)' : '1px solid var(--line)', background: 'var(--raised)' }}>
                    <img src={p.img} alt={p.title} referrerPolicy="no-referrer" style={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'cover', display: 'block' }} />
                    <div style={{ padding: 8 }}>
                      <div style={{ fontSize: 10, fontFamily: 'Geist Mono, monospace', color: idx === 0 ? 'var(--accent)' : 'var(--muted)', fontWeight: 700, marginBottom: 2 }}>
                        {idx === 0 ? '#1 LEAD' : `#${idx + 1}`}
                      </div>
                      <div style={{ fontSize: 12, fontWeight: 600 }}>{p.title}</div>
                      {p.take && <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 2 }}>{p.take}</div>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Docked inline quick-edit bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitEdit('changes', editPrompt);
        }}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '10px 14px',
          borderTop: '1px solid var(--line)',
          background: 'var(--surface)',
          flexWrap: 'wrap',
        }}
      >
        <input
          type="text"
          value={editPrompt}
          onChange={(e) => setEditPrompt(e.target.value)}
          placeholder="Ask for a quick revision (e.g. tighten the hero copy, make the nav darker)..."
          style={{
            flex: '1 1 260px',
            padding: '9px 14px',
            borderRadius: 999,
            border: '1px solid var(--line)',
            background: 'var(--raised)',
            color: 'var(--text)',
            fontSize: 13,
          }}
        />
        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
          {[
            { label: 'Add motion', mode: 'motion' as const, note: 'Add subtle scroll reveal choreography and tactile hover motion' },
            { label: 'Stronger CTA', mode: 'changes' as const, note: 'Sharpen the primary call-to-action headline, contrast, and button placement above the fold' },
            { label: 'Higher contrast', mode: 'changes' as const, note: 'Increase text and button contrast slightly for crisp legibility across all sections' },
          ].map((chip) => (
            <button
              key={chip.label}
              type="button"
              disabled={submitting || Boolean(buildingVersion)}
              className="btn-secondary"
              style={{ fontSize: 11.5, padding: '6px 10px' }}
              onClick={() => submitEdit(chip.mode, chip.note)}
            >
              {chip.label}
            </button>
          ))}
        </div>
        <button type="submit" className="btn-primary" disabled={submitting || !editPrompt.trim() || Boolean(buildingVersion)} style={{ fontSize: 12.5, padding: '8px 14px' }}>
          {submitting || buildingVersion ? <span className="lv-spin-inline" /> : <Send size={13} />}
          Revise live
        </button>
      </form>
    </Backdrop>
  );
};
