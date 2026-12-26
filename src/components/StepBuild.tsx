import React, { useRef, useState } from 'react';
import { Hammer, Upload, X, ChevronDown, ChevronUp, Sparkles, Image as ImageIcon, ExternalLink } from 'lucide-react';
import { readFileAsDataUrl } from '../lib/api';
import type { BuildStyle, ConnectionItem, PhotoMode, Run } from '../types';

interface StepBuildProps {
  run: Run;
  onStartBuild: (payload: {
    style: BuildStyle;
    photos: PhotoMode;
    lang: string;
    extraLangs: string[];
    notes: string;
    c21: boolean;
    ownPhotos: string[];
    source: 'picks' | 'research';
    useStitch?: boolean;
    seoEnabled?: boolean;
    seoKeyword?: string;
    seoLocation?: string;
  }) => Promise<void>;
  onUploadPhoto: (dataUrl: string, name: string) => Promise<string>;
  onNotify: (msg: string, error?: boolean) => void;
  activeModel: string;
  connections?: ConnectionItem[];
}

const LANGUAGES = ['English', 'Arabic', 'French', 'Spanish', 'German', 'Portuguese', 'Italian', 'Dutch', 'Japanese'];

export const StepBuild: React.FC<StepBuildProps> = ({
  run,
  onStartBuild,
  onUploadPhoto,
  onNotify,
  activeModel,
  connections = [],
}) => {
  const defaultProvider =
    connections.find((c) => c.meta?.kind === 'image_provider' && c.meta?.isDefault) ||
    connections.find((c) => c.id === 'google-flow' && c.status === 'connected');
  const isFlowDefault = defaultProvider?.id === 'google-flow' || !defaultProvider;
  const providerName = defaultProvider?.id === 'higgsfield' ? 'Higgsfield' : 'Google Flow';
  const flowUrl = String(connections.find((c) => c.id === 'google-flow')?.meta?.url || 'https://github.com/ffroliva/gflow-cli');

  const stitchConn = connections.find((c) => c.id === 'stitch');
  const stitchConnected = stitchConn?.status === 'connected';
  const [useStitch, setUseStitch] = useState<boolean>(Boolean(stitchConnected && stitchConn?.meta?.isDefault));
  const [style, setStyle] = useState<BuildStyle>(run.buildDefaults?.style || 'match');
  const [photos, setPhotos] = useState<PhotoMode>(run.buildDefaults?.photos || 'ai');
  const [c21, setC21] = useState<boolean>(Boolean(run.buildDefaults?.c21));
  const [lang, setLang] = useState<string>(run.buildDefaults?.lang || 'English');
  const [extraLangs, setExtraLangs] = useState<string[]>(run.buildDefaults?.extraLangs || []);
  const [notes, setNotes] = useState<string>(run.buildDefaults?.notes || '');
  const [ownPhotos, setOwnPhotos] = useState<string[]>([]);
  const [seoEnabled, setSeoEnabled] = useState<boolean>(run.buildDefaults?.seoEnabled !== false);
  const [seoKeyword, setSeoKeyword] = useState<string>(run.buildDefaults?.seoKeyword || '');
  const [seoLocation, setSeoLocation] = useState<string>(run.buildDefaults?.seoLocation || '');
  const [notesOpen, setNotesOpen] = useState(false);
  const [source, setSource] = useState<'picks' | 'research'>('picks');
  const [building, setBuilding] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const toggleExtraLang = (l: string) => {
    if (l === lang) return;
    setExtraLangs((prev) => {
      if (prev.includes(l)) return prev.filter((x) => x !== l);
      if (prev.length >= 3) {
        onNotify('You can add up to 3 extra languages', true);
        return prev;
      }
      return [...prev, l];
    });
  };

  const handleOwnPhotos = async (files: FileList | null) => {
    if (!files || !files.length) return;
    for (const file of Array.from(files).slice(0, 6)) {
      try {
        const dataUrl = await readFileAsDataUrl(file);
        const url = await onUploadPhoto(dataUrl, file.name);
        setOwnPhotos((prev) => [...prev, url]);
        onNotify(`Uploaded ${file.name}`);
      } catch (err) {
        onNotify(err instanceof Error ? err.message : 'Upload failed', true);
      }
    }
  };

  const launch = async () => {
    setBuilding(true);
    try {
      await onStartBuild({
        style,
        photos,
        lang,
        extraLangs,
        notes,
        c21,
        ownPhotos,
        source,
        useStitch: stitchConnected ? useStitch : false,
        seoEnabled,
        seoKeyword: seoKeyword.trim() || undefined,
        seoLocation: seoLocation.trim() || undefined,
      });
    } finally {
      setBuilding(false);
    }
  };

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <h2 style={{ fontSize: 22, fontWeight: 600, margin: 0, letterSpacing: '-0.02em' }}>Build your website</h2>
        <p style={{ fontSize: 13.5, color: 'var(--muted)', margin: '3px 0 0' }}>
          The art director writes a direction sheet, then the builder writes a complete responsive site you can preview live.
        </p>
      </div>

      {/* Style choice */}
      <div style={{ marginBottom: 18 }}>
        <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 10 }}>Design direction</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
          <button
            type="button"
            onClick={() => setStyle('match')}
            style={{
              textAlign: 'left',
              padding: 15,
              borderRadius: 14,
              border: style === 'match' ? '1.5px solid var(--accent)' : '1px solid var(--line)',
              background: style === 'match' ? 'color-mix(in srgb, var(--accent) 9%, var(--surface))' : 'var(--raised)',
              color: 'var(--text)',
              cursor: 'pointer',
            }}
          >
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 3 }}>Follow my picks</div>
            <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>Echo the palette mood, layout rhythm, and typography of your loved designs.</div>
          </button>
          <button
            type="button"
            onClick={() => setStyle('free')}
            style={{
              textAlign: 'left',
              padding: 15,
              borderRadius: 14,
              border: style === 'free' ? '1.5px solid var(--accent)' : '1px solid var(--line)',
              background: style === 'free' ? 'color-mix(in srgb, var(--accent) 9%, var(--surface))' : 'var(--raised)',
              color: 'var(--text)',
              cursor: 'pointer',
            }}
          >
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 3 }}>Fresh direction</div>
            <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>Same goal and brief; the art director invents its own look from scratch.</div>
          </button>
        </div>
      </div>

      {/* Photos */}
      <div style={{ marginBottom: 18 }}>
        <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 10 }}>Photos &amp; visuals</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
          {[
            { id: 'none' as PhotoMode, title: 'Clean editorial', desc: 'Type, grid, and crisp SVG accents' },
            {
              id: 'ai' as PhotoMode,
              title: `${providerName} visuals`,
              desc: isFlowDefault
                ? 'Runs gflow-cli (ffroliva/gflow-cli) or saves runnable CLI commands'
                : `Configured for ${providerName} + bespoke SVG frames`,
            },
            { id: 'own' as PhotoMode, title: 'Your own photos', desc: 'Upload brand images to embed directly' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setPhotos(opt.id)}
              style={{
                textAlign: 'left',
                padding: 14,
                borderRadius: 14,
                border: photos === opt.id ? '1.5px solid var(--accent)' : '1px solid var(--line)',
                background: photos === opt.id ? 'color-mix(in srgb, var(--accent) 9%, var(--surface))' : 'var(--raised)',
                color: 'var(--text)',
                cursor: 'pointer',
              }}
            >
              <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 3, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <ImageIcon size={14} /> {opt.title}
                {opt.id === 'ai' && (
                  <span style={{ fontSize: 9.5, fontFamily: 'Geist Mono, monospace', fontWeight: 700, color: 'var(--accent)', background: 'color-mix(in srgb, var(--accent) 14%, transparent)', padding: '1px 6px', borderRadius: 999 }}>
                    DEFAULT
                  </span>
                )}
              </div>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>{opt.desc}</div>
            </button>
          ))}
        </div>

        {photos === 'ai' && isFlowDefault && (
          <div style={{ marginTop: 10, padding: '10px 14px', borderRadius: 12, border: '1px solid var(--line)', background: 'var(--raised)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>
              Uses <code style={{ fontFamily: 'Geist Mono, monospace', fontSize: 11.5 }}>gflow image t2i</code> when installed &amp; logged in; otherwise saves copy-ready CLI commands in <strong>How it was made</strong>.
            </span>
            <a
              href={flowUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary"
              style={{ fontSize: 12, padding: '5px 10px', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 5 }}
            >
              gflow-cli docs <ExternalLink size={12} />
            </a>
          </div>
        )}

        {photos === 'own' && (
          <div style={{ marginTop: 10, padding: 14, borderRadius: 12, border: '1px solid var(--line)', background: 'var(--raised)' }}>
            <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => handleOwnPhotos(e.target.files)} />
            <button type="button" className="btn-secondary" style={{ fontSize: 12.5, padding: '7px 12px' }} onClick={() => fileRef.current?.click()}>
              <Upload size={14} /> Upload your photos
            </button>
            {ownPhotos.length > 0 && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
                {ownPhotos.map((u) => (
                  <div key={u} style={{ position: 'relative', width: 70, height: 50, borderRadius: 8, overflow: 'hidden', border: '1px solid var(--line)' }}>
                    <img src={u} alt="Uploaded" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    <button
                      type="button"
                      onClick={() => setOwnPhotos((prev) => prev.filter((x) => x !== u))}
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

      {/* Languages */}
      <div style={{ marginBottom: 18, padding: 15, borderRadius: 14, border: '1px solid var(--line)', background: 'var(--raised)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 10 }}>
          <span style={{ fontSize: 12.5, fontWeight: 600 }}>Website language</span>
          <select
            value={lang}
            onChange={(e) => {
              const next = e.target.value;
              setLang(next);
              setExtraLangs((prev) => prev.filter((x) => x !== next));
            }}
            style={{
              padding: '6px 12px',
              borderRadius: 10,
              border: '1px solid var(--line)',
              background: 'var(--surface)',
              color: 'var(--text)',
              fontSize: 13,
            }}
          >
            {LANGUAGES.map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </select>
        </div>
        {(lang === 'Arabic' || extraLangs.includes('Arabic')) && (
          <div style={{ fontSize: 11.5, color: 'var(--accent)', marginBottom: 8 }}>
            Arabic builds automatically use RTL layout (<code>dir=&quot;rtl&quot;</code>) and Arabic Google Fonts{extraLangs.includes('Arabic') ? ', switching direction dynamically when toggled.' : '.'}
          </div>
        )}
        <div style={{ fontSize: 11.5, color: 'var(--muted)', marginBottom: 6 }}>Optional extra languages (adds a switcher in the header, max 3):</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {LANGUAGES.filter((l) => l !== lang).map((l) => {
            const on = extraLangs.includes(l);
            return (
              <button
                key={l}
                type="button"
                onClick={() => toggleExtraLang(l)}
                style={{
                  fontSize: 12,
                  padding: '4px 10px',
                  borderRadius: 999,
                  border: on ? '1px solid var(--accent)' : '1px solid var(--line)',
                  background: on ? 'color-mix(in srgb, var(--accent) 14%, var(--surface))' : 'var(--surface)',
                  color: 'var(--text)',
                  cursor: 'pointer',
                }}
              >
                {on ? '✓ ' : '+ '}{l}
              </button>
            );
          })}
        </div>
      </div>

      {/* SEO & AEO Pack */}
      <div
        style={{
          marginBottom: 16,
          padding: 15,
          borderRadius: 14,
          border: seoEnabled ? '1.5px solid color-mix(in srgb, var(--accent) 45%, var(--line))' : '1px solid var(--line)',
          background: seoEnabled ? 'color-mix(in srgb, var(--accent) 6%, var(--raised))' : 'var(--raised)',
        }}
      >
        <label style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, cursor: 'pointer' }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
              <input type="checkbox" checked={seoEnabled} onChange={(e) => setSeoEnabled(e.target.checked)} />
              SEO &amp; AEO Pack
              <span style={{ fontSize: 9.5, fontFamily: 'Geist Mono, monospace', fontWeight: 700, color: '#1F9D55', background: 'color-mix(in srgb, #1F9D55 15%, transparent)', padding: '1px 6px', borderRadius: 999 }}>
                DEFAULT ON
              </span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 3 }}>
              Adds meta tags, OpenGraph/Twitter cards, Schema.org JSON-LD, FAQ answer blocks, plus <code>robots.txt</code>, <code>sitemap.xml</code>, and <code>llms.txt</code>.
            </div>
          </div>
        </label>
        {seoEnabled && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10, marginTop: 12 }}>
            <div>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--muted)', marginBottom: 4 }}>
                Target keyword (optional)
              </label>
              <input
                type="text"
                value={seoKeyword}
                onChange={(e) => setSeoKeyword(e.target.value)}
                placeholder="e.g. fresh citrus exporter, boutique bakery"
                style={{ width: '100%', padding: '8px 11px', borderRadius: 10, border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--text)', fontSize: 12.5 }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--muted)', marginBottom: 4 }}>
                Location / market (optional)
              </label>
              <input
                type="text"
                value={seoLocation}
                onChange={(e) => setSeoLocation(e.target.value)}
                placeholder="e.g. Cairo, Egypt · London, UK"
                style={{ width: '100%', padding: '8px 11px', borderRadius: 10, border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--text)', fontSize: 12.5 }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Extra options */}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '10px 14px', borderRadius: 12, border: '1px solid var(--line)', background: 'var(--raised)', fontSize: 13, cursor: 'pointer' }}>
          <input type="checkbox" checked={c21} onChange={(e) => setC21(e.target.checked)} />
          <Sparkles size={14} color="var(--accent)" /> Include rich interactive UI components
        </label>
        {stitchConnected && (
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '10px 14px',
              borderRadius: 12,
              border: useStitch ? '1.5px solid var(--accent)' : '1px solid var(--line)',
              background: useStitch ? 'color-mix(in srgb, var(--accent) 9%, var(--surface))' : 'var(--raised)',
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            <input type="checkbox" checked={useStitch} onChange={(e) => setUseStitch(e.target.checked)} />
            <Sparkles size={14} color="var(--accent)" /> Design with Google Stitch
          </label>
        )}
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '6px 12px', borderRadius: 12, border: '1px solid var(--line)', background: 'var(--raised)', fontSize: 12.5 }}>
          <span style={{ color: 'var(--muted)' }}>Source:</span>
          <button
            type="button"
            className={source === 'picks' ? 'btn-primary' : 'btn-ghost'}
            style={{ fontSize: 12, padding: '4px 10px' }}
            onClick={() => setSource('picks')}
          >
            Your picks
          </button>
          <button
            type="button"
            className={source === 'research' ? 'btn-primary' : 'btn-ghost'}
            style={{ fontSize: 12, padding: '4px 10px' }}
            onClick={() => setSource('research')}
          >
            Fresh research
          </button>
        </div>
      </div>

      {/* Expandable extra notes */}
      <div style={{ border: '1px solid var(--line)', borderRadius: 14, background: 'var(--raised)', overflow: 'hidden', marginBottom: 20 }}>
        <button
          type="button"
          onClick={() => setNotesOpen((v) => !v)}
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
          <span>Extra directions for the builder</span>
          {notesOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
        {notesOpen && (
          <div style={{ padding: '0 16px 16px' }}>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              placeholder="e.g. Put the booking form right in the hero, mention free delivery over £30..."
              style={{
                width: '100%',
                padding: 12,
                borderRadius: 10,
                border: '1px solid var(--line)',
                background: 'var(--surface)',
                color: 'var(--text)',
                fontSize: 13,
              }}
            />
          </div>
        )}
      </div>

      {/* Submit */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 12, fontFamily: 'Geist Mono, monospace', color: 'var(--muted)' }}>
          Engine: {activeModel}
        </span>
        <button type="button" className="btn-primary" disabled={building} onClick={launch} style={{ padding: '11px 22px', fontSize: 14 }}>
          {building ? <span className="lv-spin-inline" /> : <Hammer size={16} />}
          Build website
        </button>
      </div>
    </div>
  );
};
