import React, { useMemo, useState } from 'react';
import { Hammer, Trash2 } from 'lucide-react';
import { SiteCard } from './SiteCard';
import type { Run, WebsiteBuild } from '../types';

interface StepSitesProps {
  run: Run;
  websites: WebsiteBuild[];
  onGoToBuild: () => void;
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
  onOpenTrash: () => void;
  onNotify: (msg: string, error?: boolean) => void;
}

export const StepSites: React.FC<StepSitesProps> = ({
  run,
  websites,
  onGoToBuild,
  onOpenTrash,
  ...cardActions
}) => {
  const [activeVerByGroup, setActiveVerByGroup] = useState<Record<string, string>>({});

  const groups = useMemo(() => {
    const runSites = websites.filter((w) => w.runId === run.id || run.builds.includes(w.id));
    const map = new Map<string, WebsiteBuild[]>();
    for (const s of runSites) {
      const key = s.revisionOf || s.id;
      const list = map.get(key) || [];
      list.push(s);
      map.set(key, list);
    }
    return Array.from(map.entries()).map(([key, list]) => ({
      key,
      versions: list.sort((a, b) => b.ver - a.ver),
    }));
  }, [run, websites]);

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
        <div>
          <h2 style={{ fontSize: 22, fontWeight: 600, margin: 0, letterSpacing: '-0.02em' }}>Your websites</h2>
          <p style={{ fontSize: 13.5, color: 'var(--muted)', margin: '3px 0 0' }}>
            Preview live next to your picks, ask for revisions, or download the complete HTML package.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn-ghost" style={{ fontSize: 12.5 }} onClick={onOpenTrash}>
            <Trash2 size={14} /> Recently deleted
          </button>
          <button type="button" className="btn-primary" style={{ fontSize: 12.5, padding: '7px 14px' }} onClick={onGoToBuild}>
            <Hammer size={14} /> Build another
          </button>
        </div>
      </div>

      {groups.length === 0 ? (
        <div style={{ padding: '44px 20px', borderRadius: 16, border: '1px solid var(--line)', background: 'var(--raised)', textAlign: 'center' }}>
          <h3 style={{ fontSize: 17, fontWeight: 600, margin: '0 0 8px' }}>No websites built yet</h3>
          <p style={{ fontSize: 13.5, color: 'var(--muted)', maxWidth: 380, margin: '0 auto 18px' }}>
            Head to the Build step to turn your brief into a live, responsive website.
          </p>
          <button type="button" className="btn-primary" onClick={onGoToBuild}>
            Go to Build
          </button>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: 14 }}>
          {groups.map((g) => {
            const selectedId = activeVerByGroup[g.key];
            const current = g.versions.find((v) => v.id === selectedId) || g.versions[0];
            return (
              <SiteCard
                key={g.key}
                build={current}
                versions={g.versions}
                onSwitchVersion={(v) => setActiveVerByGroup((prev) => ({ ...prev, [g.key]: v.id }))}
                {...cardActions}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};
