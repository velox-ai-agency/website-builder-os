import React, { useMemo, useState } from 'react';
import { Search, Trash2 } from 'lucide-react';
import { SiteCard } from './SiteCard';
import type { SavedDesignItem, WebsiteBuild } from '../types';

interface WebsitesTabProps {
  websites: WebsiteBuild[];
  savedDesigns: SavedDesignItem[];
  onBulkDelete: (ids: string[]) => Promise<void>;
  onOpenTrash: () => void;
  trashCount: number;
  onWatch: (b: WebsiteBuild) => void;
  onStop: (b: WebsiteBuild) => void;
  onResume?: (b: WebsiteBuild) => void;
  onRebuild: (b: WebsiteBuild) => void;
  onPublish: (b: WebsiteBuild) => void;
  onUnlink: (b: WebsiteBuild) => void;
  onEmail: (b: WebsiteBuild) => void;
  onSuggestions: (b: WebsiteBuild) => void;
  onStory: (b: WebsiteBuild) => void;
  onOwnPhotos: (b: WebsiteBuild) => void;
  onToggleSave: (b: WebsiteBuild) => void;
  onDelete: (b: WebsiteBuild) => void;
  onNotify: (msg: string, error?: boolean) => void;
}

export const WebsitesTab: React.FC<WebsitesTabProps> = ({
  websites,
  savedDesigns,
  onBulkDelete,
  onOpenTrash,
  trashCount,
  ...cardActions
}) => {
  const [subTab, setSubTab] = useState<'all' | 'saved'>('all');
  const [q, setQ] = useState('');
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [activeVerByGroup, setActiveVerByGroup] = useState<Record<string, string>>({});

  const savedSet = useMemo(() => new Set(savedDesigns.map((s) => s.buildId)), [savedDesigns]);

  const groups = useMemo(() => {
    const s = q.trim().toLowerCase();
    const list = websites.filter((w) => {
      if (subTab === 'saved' && !w.saved && !savedSet.has(w.id)) return false;
      if (s && !`${w.name} ${w.label} ${w.clientName || ''} ${w.kind || ''}`.toLowerCase().includes(s)) return false;
      return true;
    });
    const map = new Map<string, WebsiteBuild[]>();
    for (const w of list) {
      const k = w.revisionOf || w.id;
      map.set(k, [...(map.get(k) || []), w]);
    }
    return Array.from(map.entries()).map(([key, items]) => ({
      key,
      versions: items.sort((a, b) => b.ver - a.ver),
    }));
  }, [websites, savedSet, subTab, q]);

  const toggleSelect = (id: string) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  return (
    <div style={{ maxWidth: 1180, margin: '0 auto', padding: '24px 20px 80px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 14, marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: 28, fontWeight: 600, letterSpacing: '-0.03em', margin: 0 }}>Websites</h1>
          <p style={{ color: 'var(--muted)', fontSize: 14, margin: '4px 0 0' }}>
            All built sites grouped by revision, plus designs you bookmarked to reuse.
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

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
        <div style={{ display: 'inline-flex', padding: 3, borderRadius: 999, background: 'var(--surface)', border: '1px solid var(--line)' }}>
          <button
            type="button"
            onClick={() => setSubTab('all')}
            style={{
              padding: '6px 14px',
              borderRadius: 999,
              border: 'none',
              fontSize: 12.5,
              fontWeight: 550,
              cursor: 'pointer',
              background: subTab === 'all' ? 'var(--raised)' : 'transparent',
              color: subTab === 'all' ? 'var(--text)' : 'var(--muted)',
            }}
          >
            All websites ({websites.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('saved')}
            style={{
              padding: '6px 14px',
              borderRadius: 999,
              border: 'none',
              fontSize: 12.5,
              fontWeight: 550,
              cursor: 'pointer',
              background: subTab === 'saved' ? 'var(--raised)' : 'transparent',
              color: subTab === 'saved' ? 'var(--text)' : 'var(--muted)',
            }}
          >
            Saved designs ({savedDesigns.length})
          </button>
        </div>

        <div style={{ position: 'relative', minWidth: 220 }}>
          <Search size={14} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Filter websites..."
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

      {groups.length === 0 ? (
        <div style={{ padding: '56px 20px', textAlign: 'center', borderRadius: 16, border: '1px solid var(--line)', background: 'var(--surface)' }}>
          <p style={{ color: 'var(--muted)', fontSize: 14, margin: 0 }}>
            {subTab === 'saved'
              ? 'No saved designs yet. Bookmark any built website to reuse it for future clients.'
              : 'No websites built yet. Finish a Design search and click Build website to create your first one.'}
          </p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 16 }}>
          {groups.map((g) => {
            const current = g.versions.find((v) => v.id === activeVerByGroup[g.key]) || g.versions[0];
            return (
              <SiteCard
                key={g.key}
                build={current}
                versions={g.versions}
                onSwitchVersion={(v) => setActiveVerByGroup((prev) => ({ ...prev, [g.key]: v.id }))}
                selectMode={selectMode}
                selected={selected.includes(current.id)}
                onToggleSelect={toggleSelect}
                {...cardActions}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};
